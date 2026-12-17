import crypto from 'node:crypto';
import {
  INDIAN_REGULATORY_REFERENCES,
  VERIFIED_NPPA_REFERENCE_LIST,
} from '../src/data/indianRegulatoryRefs';
import {
  BillLineItem,
  DiscrepancyFinding,
  ExtractedBillData,
  ForensicAuditReport,
  OverchargeSummary,
  VerifiedMedicineCeiling,
} from '../src/types/audit';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function normalizeText(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchNppaMedicine(description: string): VerifiedMedicineCeiling | null {
  const norm = normalizeText(description);
  for (const entry of VERIFIED_NPPA_REFERENCE_LIST) {
    const genericTokens = normalizeText(entry.genericName)
      .split(' ')
      .filter((t) => t.length >= 4 && !['injection', 'tablet', 'infusion', 'sodium', 'stent'].includes(t));
    if (genericTokens.some((tok) => norm.includes(tok))) {
      // Extra guard for coronary stent
      if (entry.genericName.includes('Stent') && !norm.includes('stent')) continue;
      return entry;
    }
    for (const brand of entry.commonBrands) {
      const brandHead = normalizeText(brand).split(' ')[0];
      if (brandHead.length >= 4 && norm.includes(brandHead)) {
        return entry;
      }
    }
  }
  return null;
}

function parseDaysBetween(startStr: string, endStr: string): number | null {
  if (
    !startStr ||
    !endStr ||
    startStr.includes('Needs Manual Verification') ||
    endStr.includes('Needs Manual Verification')
  ) {
    return null;
  }
  const s = new Date(startStr);
  const e = new Date(endStr);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
  const diffDays = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 ? diffDays : null;
}

export function runDeterministicForensicAudit(data: ExtractedBillData): {
  findings: DiscrepancyFinding[];
  calculatedLineItemsSum: number;
} {
  const findings: DiscrepancyFinding[] = [];
  const itemClaimedAmount = new Map<string, number>();

  const getRemainingItemCap = (item: BillLineItem): number => {
    const billed = item.billedAmount ?? 0;
    const alreadyClaimed = itemClaimedAmount.get(item.id) ?? 0;
    return Math.max(0, round2(billed - alreadyClaimed));
  };

  const reserveItemCap = (itemId: string, amount: number): number => {
    const item = data.lineItems.find((li) => li.id === itemId);
    if (!item) return Math.max(0, round2(amount));
    const cap = getRemainingItemCap(item);
    const allocated = Math.min(cap, Math.max(0, round2(amount)));
    itemClaimedAmount.set(itemId, round2((itemClaimedAmount.get(itemId) ?? 0) + allocated));
    return allocated;
  };

  // 1. Line-Item Mathematical Verification (Qty * Unit Price == Billed Amount)
  let calculatedLineItemsSum = 0;
  for (const item of data.lineItems) {
    const billed = item.billedAmount ?? 0;
    calculatedLineItemsSum += billed;

    if (item.needsManualVerification || item.billedAmount === null) {
      findings.push({
        id: `f_${crypto.randomUUID().slice(0, 8)}`,
        auditModule: 'Tax & Mathematical Verification',
        severity: 'YELLOW',
        discrepancyType: 'CLARIFICATION_NEEDED',
        chargeDescription: item.description,
        lineItemId: item.id,
        originalAmount: billed,
        referenceAmount: null,
        differenceAmount: 0,
        nonOverlappingDisputedAmount: 0,
        reason:
          'Billing details, strength, or numeric breakdown on the uploaded document were unclear and marked as "Needs Manual Verification".',
        supportingDocument: item.sourceDocument,
        confidenceLevel: 'HIGH',
        recommendedAction:
          'Request a clearly printed, itemised copy of this line item from the hospital billing desk before settlement.',
      });
    }

    if (
      item.quantity !== null &&
      item.unitPrice !== null &&
      item.billedAmount !== null &&
      item.quantity > 0
    ) {
      const expectedTotal = round2(item.quantity * item.unitPrice);
      const diff = round2(item.billedAmount - expectedTotal);
      if (Math.abs(diff) > 1) {
        const disputed = diff > 0 ? reserveItemCap(item.id, diff) : 0;
        findings.push({
          id: `f_${crypto.randomUUID().slice(0, 8)}`,
          auditModule: 'Tax & Mathematical Verification',
          severity: 'RED',
          discrepancyType: 'CONFIRMED_ARITHMETIC',
          chargeDescription: item.description,
          lineItemId: item.id,
          originalAmount: item.billedAmount,
          referenceAmount: expectedTotal,
          differenceAmount: diff,
          nonOverlappingDisputedAmount: disputed,
          reason: `Quantity (${item.quantity}) × Unit Price (₹${item.unitPrice.toLocaleString('en-IN')}) equals ₹${expectedTotal.toLocaleString('en-IN')}, but ₹${item.billedAmount.toLocaleString('en-IN')} was billed (arithmetic difference of ₹${diff.toLocaleString('en-IN')}).`,
          supportingDocument: item.sourceDocument,
          confidenceLevel: 'HIGH',
          recommendedAction:
            'Present this line-item multiplication calculation to the hospital billing counter for immediate arithmetic correction.',
        });
      }
    }
  }
  calculatedLineItemsSum = round2(calculatedLineItemsSum);

  // 2. Duplicate Charge Detection (Medicines, Labs, Consultations, Equipment, Procedures)
  const seenByNormalizedDesc = new Map<string, BillLineItem[]>();
  for (const item of data.lineItems) {
    // Skip room rent or legitimately daily recurring visits from exact-text duplicate unless identical date+amount+description
    const key = normalizeText(item.description);
    if (!key) continue;
    const list = seenByNormalizedDesc.get(key) ?? [];
    list.push(item);
    seenByNormalizedDesc.set(key, list);
  }

  const flaggedDuplicateIds = new Set<string>();
  for (const [, items] of seenByNormalizedDesc.entries()) {
    if (items.length <= 1) continue;
    // Group by date
    const byDate = new Map<string, BillLineItem[]>();
    for (const it of items) {
      const dKey = it.date || 'unknown';
      const arr = byDate.get(dKey) ?? [];
      arr.push(it);
      byDate.set(dKey, arr);
    }
    for (const [dateKey, sameDayItems] of byDate.entries()) {
      if (sameDayItems.length <= 1) continue;
      // First entry is baseline, subsequent same-day identical entries are potential duplicates
      for (let i = 1; i < sameDayItems.length; i++) {
        const dup = sameDayItems[i];
        const billed = dup.billedAmount ?? 0;
        const disputed = reserveItemCap(dup.id, billed);
        flaggedDuplicateIds.add(dup.id);
        const isLab = dup.category === 'Laboratory' || dup.category === 'Diagnostics / Imaging';
        findings.push({
          id: `f_${crypto.randomUUID().slice(0, 8)}`,
          auditModule: isLab ? 'Laboratory & Diagnostic Audit' : 'Duplicate Charge Detection',
          severity: 'ORANGE',
          discrepancyType: 'POTENTIAL_DUPLICATE',
          chargeDescription: dup.description,
          lineItemId: dup.id,
          originalAmount: billed,
          referenceAmount: 0,
          differenceAmount: billed,
          nonOverlappingDisputedAmount: disputed,
          reason: isLab
            ? `Same-day repeated diagnostic/laboratory entry ("${dup.originalDescription}") billed ${sameDayItems.length} times on ${dateKey}. Requires clinical verification to confirm whether repeat testing was actually performed.`
            : `Potential duplicate entry ("${dup.originalDescription}") billed again on ${dateKey} with identical description and category.`,
          supportingDocument: dup.sourceDocument,
          confidenceLevel: 'MEDIUM',
          recommendedAction: isLab
            ? 'Request timestamps and signed lab reports for both entries; if only one test was performed, request removal of the duplicate charge.'
            : 'Ask pharmacy/billing department for dispatch logs or nursing administration chart to confirm whether this was billed twice in error.',
        });
      }
    }
  }

  // 3. Medicine Price & Medical Device Verification (NPPA / Printed MRP)
  for (const item of data.lineItems) {
    if (flaggedDuplicateIds.has(item.id)) continue; // avoid double-counting already-disputed duplicate
    if (item.category !== 'Pharmacy / Medicine' && item.category !== 'Medical Equipment') continue;

    const qty = item.quantity && item.quantity > 0 ? item.quantity : 1;
    const unitBilled =
      item.unitPrice !== null
        ? item.unitPrice
        : item.billedAmount !== null
        ? round2(item.billedAmount / qty)
        : null;

    const nppaMatch = matchNppaMedicine(item.description);
    const hasPrintedMrp = typeof item.printedMrp === 'number' && item.printedMrp > 0;

    // Compare against Printed MRP first, then NPPA Ceiling
    if (hasPrintedMrp && unitBilled !== null && unitBilled > (item.printedMrp as number) + 0.5) {
      const mrp = item.printedMrp as number;
      const expectedByMrp = round2(qty * mrp);
      const excessOverUnitPrice = round2((unitBilled - mrp) * qty);
      const disputed = reserveItemCap(item.id, excessOverUnitPrice);

      findings.push({
        id: `f_${crypto.randomUUID().slice(0, 8)}`,
        auditModule: 'Medicine Price Verification',
        severity: 'RED',
        discrepancyType: 'VERIFIED_PRICING',
        chargeDescription: item.description,
        lineItemId: item.id,
        originalAmount: round2(qty * unitBilled),
        referenceAmount: expectedByMrp,
        differenceAmount: excessOverUnitPrice,
        nonOverlappingDisputedAmount: disputed,
        reason: `Billed unit price of ₹${unitBilled.toLocaleString('en-IN')} exceeds the printed/notified MRP of ₹${mrp.toLocaleString('en-IN')} per unit (₹${excessOverUnitPrice.toLocaleString('en-IN')} excess across ${qty} units). Charging above MRP violates Legal Metrology / DPCO rules.`,
        supportingDocument: item.sourceDocument,
        confidenceLevel: 'HIGH',
        recommendedAction:
          'Demand price correction to printed MRP / NPPA ceiling with batch number invoice verification.',
        regulatorySourceName: nppaMatch?.authority || 'NPPA / Legal Metrology (Packaged Commodities) Rules',
        regulatorySourceUrl: nppaMatch?.sourceUrl || 'https://www.nppaindia.nic.in/',
      });
    } else if (
      nppaMatch &&
      unitBilled !== null &&
      unitBilled > nppaMatch.ceilingPriceInr * 1.15 // allow up to 15% GST/pack variance before flagging NPPA exceedance
    ) {
      const refWithTaxEstimate = round2(nppaMatch.ceilingPriceInr * 1.12);
      const expectedTotal = round2(qty * refWithTaxEstimate);
      const excess = round2(qty * unitBilled - expectedTotal);
      const disputed = reserveItemCap(item.id, excess);
      findings.push({
        id: `f_${crypto.randomUUID().slice(0, 8)}`,
        auditModule: 'Medicine Price Verification',
        severity: 'ORANGE',
        discrepancyType: 'VERIFIED_PRICING',
        chargeDescription: item.description,
        lineItemId: item.id,
        originalAmount: round2(qty * unitBilled),
        referenceAmount: expectedTotal,
        differenceAmount: excess,
        nonOverlappingDisputedAmount: disputed,
        reason: `Billed unit rate (₹${unitBilled.toLocaleString('en-IN')}) is significantly above the NPPA NLEM reference ceiling for ${nppaMatch.genericName} (~₹${nppaMatch.ceilingPriceInr.toLocaleString('en-IN')} excl. GST; ~₹${refWithTaxEstimate.toLocaleString('en-IN')} est. incl. 12% GST).`,
        supportingDocument: item.sourceDocument,
        confidenceLevel: 'MEDIUM',
        recommendedAction:
          'Verify exact strip/vial printed MRP and pack size against NPPA DPCO ceiling notification.',
        regulatorySourceName: nppaMatch.authority,
        regulatorySourceUrl: nppaMatch.sourceUrl,
      });
    } else if (!hasPrintedMrp && !nppaMatch) {
      findings.push({
        id: `f_${crypto.randomUUID().slice(0, 8)}`,
        auditModule: 'Medicine Price Verification',
        severity: 'YELLOW',
        discrepancyType: 'CLARIFICATION_NEEDED',
        chargeDescription: item.description,
        lineItemId: item.id,
        originalAmount: item.billedAmount ?? 0,
        referenceAmount: null,
        differenceAmount: 0,
        nonOverlappingDisputedAmount: 0,
        reason:
          'Price verification unavailable – Manual verification required. Neither printed MRP nor an exact local NPPA scheduled ceiling match was available.',
        supportingDocument: item.sourceDocument,
        confidenceLevel: 'LOW',
        recommendedAction:
          'Use the Medicine Price Checker (Live NPPA/CDSCO Search) or inspect the physical medicine strip/vial for printed MRP.',
        regulatorySourceName: 'NPPA / CDSCO',
        regulatorySourceUrl: 'https://www.nppaindia.nic.in/',
      });
    }
  }

  // 4. Room Rent Audit
  const stayNights = parseDaysBetween(data.patientInfo.admissionDate, data.patientInfo.dischargeDate);
  const roomItems = data.lineItems.filter(
    (li) => li.category === 'Room Rent' || li.category === 'ICU Charges'
  );
  if (roomItems.length > 0 && stayNights !== null) {
    const totalBilledRoomDays = roomItems.reduce((sum, r) => sum + (r.quantity ?? 0), 0);
    // Standard Indian hospital billing is per 24-hour day or night; > stayNights + 1 is a strong overcount indicator
    if (totalBilledRoomDays > stayNights + 1) {
      const primaryRoom = roomItems[0];
      const extraDays = totalBilledRoomDays - stayNights;
      const rate = primaryRoom.unitPrice ?? 0;
      const overcharge = round2(extraDays * rate);
      const disputed = reserveItemCap(primaryRoom.id, overcharge);
      findings.push({
        id: `f_${crypto.randomUUID().slice(0, 8)}`,
        auditModule: 'Room Rent Audit',
        severity: 'RED',
        discrepancyType: 'VERIFIED_PRICING',
        chargeDescription: primaryRoom.description,
        lineItemId: primaryRoom.id,
        originalAmount: primaryRoom.billedAmount ?? 0,
        referenceAmount: round2(stayNights * rate),
        differenceAmount: overcharge,
        nonOverlappingDisputedAmount: disputed,
        reason: `Admission (${data.patientInfo.admissionDate}) to Discharge (${data.patientInfo.dischargeDate}) spans ${stayNights} nights, yet ${totalBilledRoomDays} room days were billed (${extraDays} extra days at ₹${rate.toLocaleString('en-IN')}/day).`,
        supportingDocument: primaryRoom.sourceDocument,
        confidenceLevel: 'HIGH',
        recommendedAction:
          'Provide admission/discharge timestamps and request tariff adjustment to match actual bed-days occupied.',
      });
    }
  }

  if (data.billingInfo.agreedDailyRoomTariff && data.billingInfo.agreedDailyRoomTariff > 0) {
    for (const r of roomItems) {
      if (
        r.category === 'Room Rent' &&
        r.unitPrice !== null &&
        r.unitPrice > data.billingInfo.agreedDailyRoomTariff + 1
      ) {
        const qty = r.quantity ?? 1;
        const diff = round2((r.unitPrice - data.billingInfo.agreedDailyRoomTariff) * qty);
        const disputed = reserveItemCap(r.id, diff);
        findings.push({
          id: `f_${crypto.randomUUID().slice(0, 8)}`,
          auditModule: 'Room Rent Audit',
          severity: 'ORANGE',
          discrepancyType: 'VERIFIED_PRICING',
          chargeDescription: r.description,
          lineItemId: r.id,
          originalAmount: r.billedAmount ?? 0,
          referenceAmount: round2(qty * data.billingInfo.agreedDailyRoomTariff),
          differenceAmount: diff,
          nonOverlappingDisputedAmount: disputed,
          reason: `Billed daily room rate (₹${r.unitPrice.toLocaleString('en-IN')}) exceeds the agreed room tariff (₹${data.billingInfo.agreedDailyRoomTariff.toLocaleString('en-IN')}).`,
          supportingDocument: r.sourceDocument,
          confidenceLevel: 'HIGH',
          recommendedAction: 'Cross-check admission consent form room tariff sheet.',
        });
      }
    }
  }

  // 5. Package Billing Audit
  if (data.billingInfo.packageSelected && data.billingInfo.packageInclusions.length > 0) {
    const inclLower = data.billingInfo.packageInclusions.map((i) => normalizeText(i));
    for (const item of data.lineItems) {
      if (item.category === 'Package Charge') continue;
      const descNorm = normalizeText(item.description);
      const matchedIncl = data.billingInfo.packageInclusions.find((inc, idx) => {
        const tokens = inclLower[idx].split(' ').filter((t) => t.length >= 4);
        const overlapCount = tokens.filter((tok) => descNorm.includes(tok)).length;
        return overlapCount >= 1 && (descNorm.includes('ot') || descNorm.includes('anaesthesia') || descNorm.includes('surgeon') || descNorm.includes('recovery') || overlapCount >= 2);
      });
      if (matchedIncl) {
        const billed = item.billedAmount ?? 0;
        const disputed = reserveItemCap(item.id, billed);
        findings.push({
          id: `f_${crypto.randomUUID().slice(0, 8)}`,
          auditModule: 'Package Billing Audit',
          severity: 'RED',
          discrepancyType: 'VERIFIED_PRICING',
          chargeDescription: item.description,
          lineItemId: item.id,
          originalAmount: billed,
          referenceAmount: 0,
          differenceAmount: billed,
          nonOverlappingDisputedAmount: disputed,
          reason: `Charge appears to overlap with documented package inclusion "${matchedIncl}" under "${data.billingInfo.packageName}".`,
          supportingDocument: item.sourceDocument,
          confidenceLevel: 'HIGH',
          recommendedAction:
            'Request the hospital billing team to remove separately billed charges covered within the signed treatment package.',
        });
      }
    }
  }

  // 6. Hidden Charge Detection (Admin, Registration, Misc, Unitemised Lump-sum Consumables)
  for (const item of data.lineItems) {
    if (flaggedDuplicateIds.has(item.id)) continue;
    const billed = item.billedAmount ?? 0;
    const descNorm = normalizeText(item.description);
    if (
      item.category === 'Administrative / Misc' ||
      (item.category === 'Consumables' && billed >= 3000 && !descNorm.includes('implant'))
    ) {
      // Do not inflate disputed total blindly for administrative fees — classify as YELLOW/ORANGE clarification
      const isHighMisc = billed >= 3000;
      const disputed = isHighMisc ? reserveItemCap(item.id, billed) : 0;
      findings.push({
        id: `f_${crypto.randomUUID().slice(0, 8)}`,
        auditModule: 'Hidden Charge Detection',
        severity: isHighMisc ? 'ORANGE' : 'YELLOW',
        discrepancyType: 'CLARIFICATION_NEEDED',
        chargeDescription: item.description,
        lineItemId: item.id,
        originalAmount: billed,
        referenceAmount: null,
        differenceAmount: isHighMisc ? billed : 0,
        nonOverlappingDisputedAmount: disputed,
        reason:
          item.category === 'Administrative / Misc'
            ? `Administrative / registration / biomedical waste / miscellaneous surcharge of ₹${billed.toLocaleString('en-IN')}. Under IRDAI/patient-rights norms, non-medical or bundled administrative fees require explicit itemisation and prior disclosure.`
            : `Lump-sum consumables entry of ₹${billed.toLocaleString('en-IN')} without item-by-item quantity or MRP breakdown.`,
        supportingDocument: item.sourceDocument,
        confidenceLevel: 'MEDIUM',
        recommendedAction:
          'Request a detailed itemised consumables slip and written tariff justification for administrative charges.',
      });
    }
  }

  // 7. Bill-Level Subtotal, Discount, Tax, and Final Payable Verification
  if (data.billingInfo.statedSubtotal !== null) {
    const subtotalDiff = round2(data.billingInfo.statedSubtotal - calculatedLineItemsSum);
    if (Math.abs(subtotalDiff) > 2) {
      findings.push({
        id: `f_${crypto.randomUUID().slice(0, 8)}`,
        auditModule: 'Tax & Mathematical Verification',
        severity: 'RED',
        discrepancyType: 'CONFIRMED_ARITHMETIC',
        chargeDescription: 'Bill Subtotal Reconciliation',
        originalAmount: data.billingInfo.statedSubtotal,
        referenceAmount: calculatedLineItemsSum,
        differenceAmount: subtotalDiff,
        nonOverlappingDisputedAmount: subtotalDiff > 0 ? subtotalDiff : 0,
        reason: `Sum of all extracted line items is ₹${calculatedLineItemsSum.toLocaleString('en-IN')}, whereas the stated bill subtotal is ₹${data.billingInfo.statedSubtotal.toLocaleString('en-IN')} (variance of ₹${subtotalDiff.toLocaleString('en-IN')}).`,
        supportingDocument: 'Final Hospital Bill',
        confidenceLevel: 'HIGH',
        recommendedAction:
          'Ask the billing department to reconcile the printed subtotal against the sum of itemised charges.',
      });
    }
  }

  if (data.billingInfo.totalBillAmount !== null) {
    const baseSub = data.billingInfo.statedSubtotal ?? calculatedLineItemsSum;
    const tax = data.billingInfo.taxAmount ?? 0;
    const disc = data.billingInfo.discounts ?? 0;
    const expectedGrandTotal = round2(baseSub + tax - disc);
    const grandDiff = round2(data.billingInfo.totalBillAmount - expectedGrandTotal);
    if (Math.abs(grandDiff) > 2) {
      findings.push({
        id: `f_${crypto.randomUUID().slice(0, 8)}`,
        auditModule: 'Tax & Mathematical Verification',
        severity: 'RED',
        discrepancyType: 'CONFIRMED_ARITHMETIC',
        chargeDescription: 'Grand Total / Discount / Tax Arithmetic',
        originalAmount: data.billingInfo.totalBillAmount,
        referenceAmount: expectedGrandTotal,
        differenceAmount: grandDiff,
        nonOverlappingDisputedAmount: grandDiff > 0 ? grandDiff : 0,
        reason: `Subtotal (₹${baseSub.toLocaleString('en-IN')}) + Tax (₹${tax.toLocaleString('en-IN')}) − Discounts (₹${disc.toLocaleString('en-IN')}) equals ₹${expectedGrandTotal.toLocaleString('en-IN')}, but Total Bill Amount is listed as ₹${data.billingInfo.totalBillAmount.toLocaleString('en-IN')}.`,
        supportingDocument: 'Final Hospital Bill',
        confidenceLevel: 'HIGH',
        recommendedAction:
          'Verify whether the agreed hospital discount was properly subtracted from the final total.',
      });
    }
  }

  // GST compliance review
  if (data.billingInfo.taxAmount && data.billingInfo.taxAmount > 0) {
    const gstRef = INDIAN_REGULATORY_REFERENCES.find((r) => r.id === 'gst-healthcare');
    findings.push({
      id: `f_${crypto.randomUUID().slice(0, 8)}`,
      auditModule: 'Tax & Mathematical Verification',
      severity: 'YELLOW',
      discrepancyType: 'CLARIFICATION_NEEDED',
      chargeDescription: 'GST / Tax Component Review',
      originalAmount: data.billingInfo.taxAmount,
      referenceAmount: null,
      differenceAmount: 0,
      nonOverlappingDisputedAmount: 0,
      reason: `₹${data.billingInfo.taxAmount.toLocaleString('en-IN')} charged as taxes/GST. Core clinical healthcare services are generally GST-exempt under Notification 12/2017-CT(R), while non-ICU room rent >₹5,000/day or standalone pharmacy items have specific GST treatments.`,
      supportingDocument: 'Final Hospital Bill',
      confidenceLevel: 'MEDIUM',
      recommendedAction:
        'Request GST tax invoice split showing taxable HSN/SAC items vs exempt healthcare services.',
      regulatorySourceName: gstRef?.authority,
      regulatorySourceUrl: gstRef?.url,
    });
  }

  // 8. Insurance Settlement Reconciliation
  if (
    data.billingInfo.totalBillAmount !== null &&
    data.billingInfo.finalPayableAmount !== null
  ) {
    const insAdj = data.billingInfo.insuranceAdjustments ?? 0;
    const expectedPayable = round2(data.billingInfo.totalBillAmount - insAdj);
    const payableDiff = round2(data.billingInfo.finalPayableAmount - expectedPayable);
    if (Math.abs(payableDiff) > 2) {
      findings.push({
        id: `f_${crypto.randomUUID().slice(0, 8)}`,
        auditModule: 'Insurance Bill Verification',
        severity: 'RED',
        discrepancyType: 'CONFIRMED_ARITHMETIC',
        chargeDescription: 'Final Payable After Insurance Adjustment',
        originalAmount: data.billingInfo.finalPayableAmount,
        referenceAmount: expectedPayable,
        differenceAmount: payableDiff,
        nonOverlappingDisputedAmount: payableDiff > 0 ? payableDiff : 0,
        reason: `Total Bill (₹${data.billingInfo.totalBillAmount.toLocaleString('en-IN')}) − Insurance Adjustment (₹${insAdj.toLocaleString('en-IN')}) equals ₹${expectedPayable.toLocaleString('en-IN')}, but Final Payable is ₹${data.billingInfo.finalPayableAmount.toLocaleString('en-IN')}.`,
        supportingDocument: 'Insurance Settlement Statement / Final Bill',
        confidenceLevel: 'HIGH',
        recommendedAction:
          'Verify TPA settlement letter credit note and demand reconciliation of Final Payable balance.',
      });
    }
  }

  if (
    data.billingInfo.insuranceClaimedAmount !== null &&
    data.billingInfo.insuranceApprovedAmount !== null
  ) {
    const deduction = round2(
      data.billingInfo.insuranceClaimedAmount - data.billingInfo.insuranceApprovedAmount
    );
    if (deduction > 0) {
      findings.push({
        id: `f_${crypto.randomUUID().slice(0, 8)}`,
        auditModule: 'Insurance Bill Verification',
        severity: 'YELLOW',
        discrepancyType: 'CLARIFICATION_NEEDED',
        chargeDescription: 'Insurance Claim Deductions / Non-Payables',
        originalAmount: data.billingInfo.insuranceClaimedAmount,
        referenceAmount: data.billingInfo.insuranceApprovedAmount,
        differenceAmount: deduction,
        nonOverlappingDisputedAmount: 0,
        reason: `Insurer/TPA deducted ₹${deduction.toLocaleString('en-IN')} from the ₹${data.billingInfo.insuranceClaimedAmount.toLocaleString('en-IN')} claim (approved ₹${data.billingInfo.insuranceApprovedAmount.toLocaleString('en-IN')}). Check whether deductions stem from hospital overbilling, non-medical consumables, or proportionate room-rent caps.`,
        supportingDocument: 'Insurance Settlement Statement',
        confidenceLevel: 'HIGH',
        recommendedAction:
          'Obtain the line-by-line TPA Deduction Sheet (Approval Letter) to contest disallowed non-medical or duplicate charges.',
      });
    }
  }

  return { findings, calculatedLineItemsSum };
}

export function computeOverchargeSummary(
  data: ExtractedBillData,
  findings: DiscrepancyFinding[],
  calculatedLineItemsSum: number
): OverchargeSummary {
  const originalHospitalBill =
    data.billingInfo.totalBillAmount ?? calculatedLineItemsSum;

  let confirmedArithmeticErrors = 0;
  let verifiedPricingDiscrepancies = 0;
  let potentialDuplicateCharges = 0;
  let chargesRequiringClarification = 0;

  let greenCount = 0;
  let yellowCount = 0;
  let orangeCount = 0;
  let redCount = 0;

  for (const f of findings) {
    if (f.severity === 'GREEN') greenCount++;
    if (f.severity === 'YELLOW') yellowCount++;
    if (f.severity === 'ORANGE') orangeCount++;
    if (f.severity === 'RED') redCount++;

    const amt = Math.max(0, round2(f.nonOverlappingDisputedAmount || 0));
    switch (f.discrepancyType) {
      case 'CONFIRMED_ARITHMETIC':
        confirmedArithmeticErrors = round2(confirmedArithmeticErrors + amt);
        break;
      case 'VERIFIED_PRICING':
        verifiedPricingDiscrepancies = round2(verifiedPricingDiscrepancies + amt);
        break;
      case 'POTENTIAL_DUPLICATE':
        potentialDuplicateCharges = round2(potentialDuplicateCharges + amt);
        break;
      case 'CLARIFICATION_NEEDED':
        chargesRequiringClarification = round2(chargesRequiringClarification + amt);
        break;
      default:
        break;
    }
  }

  const totalPotentialDisputedAmount = round2(
    confirmedArithmeticErrors +
      verifiedPricingDiscrepancies +
      potentialDuplicateCharges +
      chargesRequiringClarification
  );

  return {
    originalHospitalBill: round2(originalHospitalBill),
    calculatedCorrectSubtotal: round2(calculatedLineItemsSum),
    confirmedArithmeticErrors,
    verifiedPricingDiscrepancies,
    potentialDuplicateCharges,
    chargesRequiringClarification,
    totalPotentialDisputedAmount,
    greenCount,
    yellowCount,
    orangeCount,
    redCount,
  };
}

export function buildFinalForensicReport(
  data: ExtractedBillData,
  findings: DiscrepancyFinding[],
  calculatedLineItemsSum: number,
  aiExecutiveSummary?: string,
  aiNextSteps?: string[]
): ForensicAuditReport {
  // Ensure line items with zero findings still get a GREEN audit trace if helpful, or summarize compliant count
  const itemIdsWithFlags = new Set(findings.map((f) => f.lineItemId).filter(Boolean));
  const compliantItems = data.lineItems.filter((li) => !itemIdsWithFlags.has(li.id));

  const allFindings = [...findings];
  for (const item of compliantItems) {
    allFindings.push({
      id: `f_${crypto.randomUUID().slice(0, 8)}`,
      auditModule:
        item.category === 'Pharmacy / Medicine'
          ? 'Medicine Price Verification'
          : item.category === 'Laboratory'
          ? 'Laboratory & Diagnostic Audit'
          : item.category === 'Surgery / Procedure'
          ? 'Surgery & Procedure Audit'
          : 'Tax & Mathematical Verification',
      severity: 'GREEN',
      discrepancyType: 'COMPLIANT',
      chargeDescription: item.description,
      lineItemId: item.id,
      originalAmount: item.billedAmount ?? 0,
      referenceAmount: item.billedAmount ?? 0,
      differenceAmount: 0,
      nonOverlappingDisputedAmount: 0,
      reason:
        'Line-item calculation, rate, and description show no significant discrepancy against uploaded bill data.',
      supportingDocument: item.sourceDocument,
      confidenceLevel: 'HIGH',
      recommendedAction: 'No billing dispute required for this entry.',
    });
  }

  const overchargeSummary = computeOverchargeSummary(
    data,
    allFindings,
    calculatedLineItemsSum
  );

  const defaultSummary = `Analysed ${data.lineItems.length} billing entries totalling ₹${overchargeSummary.originalHospitalBill.toLocaleString('en-IN')}. Identified ${overchargeSummary.redCount} high-priority findings, ${overchargeSummary.orangeCount} potential overcharges/duplicates, and ${overchargeSummary.yellowCount} items requiring clarification, representing ₹${overchargeSummary.totalPotentialDisputedAmount.toLocaleString('en-IN')} in non-overlapping potential disputed charges.`;

  const defaultSteps = [
    'Request a complete, stamped itemised breakdown and pharmacy batch-MRP printout from the hospital billing desk.',
    'Submit high-priority arithmetic and MRP discrepancies before making final settlement or signing full-and-final discharge.',
    'If insured, cross-check TPA deduction reasons against disputed non-medical or duplicate line items.',
    'If unresolved within 7 days, escalate via the hospital Grievance Officer or National Consumer Helpline (1915).',
  ];

  return {
    auditReferenceNumber: `BB-AUD-${new Date().getFullYear()}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`,
    generatedAt: new Date().toISOString(),
    totalEntriesAnalysed: data.lineItems.length,
    findings: allFindings,
    overchargeSummary,
    executiveSummary: aiExecutiveSummary?.trim() || defaultSummary,
    recommendedNextSteps:
      aiNextSteps && aiNextSteps.length > 0 ? aiNextSteps : defaultSteps,
    disclaimer:
      'This is an AI-assisted preliminary billing review, not a legal determination or medical opinion. Findings should be verified against original documents, applicable regulations, hospital agreements, and professional advice.',
  };
}
