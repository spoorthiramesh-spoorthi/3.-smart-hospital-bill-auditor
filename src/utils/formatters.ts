import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { INDIAN_REGULATORY_REFERENCES } from '../data/indianRegulatoryRefs';
import { AuditRecord } from '../types/audit';

export function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return 'Needs Verification';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateShort(iso: string): string {
  if (!iso || iso === 'Needs Manual Verification') return iso || 'Needs Verification';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function downloadForensicPdfReport(audit: AuditRecord): void {
  if (!audit.extractedData || !audit.report) return;
  const { extractedData: ex, report } = audit;
  const ov = report.overchargeSummary;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header Banner
  doc.setFillColor(15, 37, 68); // Dark Navy
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text('HOSPITAL BILL FORENSIC AUDIT REPORT', 14, 14);
  doc.setFontSize(9);
  doc.setTextColor(153, 246, 228);
  doc.text(`Audit Ref: ${report.auditReferenceNumber}   |   Generated: ${formatDateShort(report.generatedAt)}`, 14, 21);
  doc.text("BillBuster India — Don't Just Pay Your Hospital Bill. Audit It.", 14, 27);

  let y = 40;

  // Hospital & Patient Summary Table
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text('1. Hospital & Patient Billing Summary', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    headStyles: { fillColor: [15, 37, 68], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    head: [['Patient & Admission Details', 'Billing & Insurance Details']],
    body: [
      [
        `Patient Name: ${ex.patientInfo.patientName}\nPatient ID: ${ex.patientInfo.patientId}\nHospital: ${ex.patientInfo.hospitalName}\nAddress: ${ex.patientInfo.hospitalAddress}\nAdmission: ${ex.patientInfo.admissionDate} | Discharge: ${ex.patientInfo.dischargeDate}`,
        `Bill No: ${ex.billingInfo.billNumber}\nBill Date: ${ex.billingInfo.billDate}\nRoom Category: ${ex.billingInfo.roomCategory}\nEntries Analysed: ${report.totalEntriesAnalysed}\nOriginal Total Bill: Rs. ${ov.originalHospitalBill.toLocaleString('en-IN')}\nFinal Payable Stated: Rs. ${(ex.billingInfo.finalPayableAmount ?? 0).toLocaleString('en-IN')}`,
      ],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Overcharge Summary Table
  doc.setFontSize(11);
  doc.text('2. Non-Overlapping Overcharge Breakdown (INR)', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    theme: 'striped',
    headStyles: { fillColor: [13, 148, 136], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    head: [['Discrepancy Category', 'Amount (INR)', 'Severity Summary']],
    body: [
      ['Original Hospital Bill', `Rs. ${ov.originalHospitalBill.toLocaleString('en-IN')}`, `Total Entries: ${report.totalEntriesAnalysed}`],
      ['Confirmed Arithmetic Errors', `Rs. ${ov.confirmedArithmeticErrors.toLocaleString('en-IN')}`, `RED High-Priority: ${ov.redCount}`],
      ['Verified Pricing Discrepancies (MRP / Room / Pkg)', `Rs. ${ov.verifiedPricingDiscrepancies.toLocaleString('en-IN')}`, `ORANGE Potential Overcharge: ${ov.orangeCount}`],
      ['Potential Duplicate Charges', `Rs. ${ov.potentialDuplicateCharges.toLocaleString('en-IN')}`, `YELLOW Clarification Needed: ${ov.yellowCount}`],
      ['Charges Requiring Clarification', `Rs. ${ov.chargesRequiringClarification.toLocaleString('en-IN')}`, `GREEN Compliant: ${ov.greenCount}`],
      ['TOTAL POTENTIAL DISPUTED AMOUNT', `Rs. ${ov.totalPotentialDisputedAmount.toLocaleString('en-IN')}`, 'Non-overlapping sum'],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Executive Summary
  doc.setFontSize(11);
  doc.text('3. Forensic Investigator Summary', 14, y);
  y += 5;
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(report.executiveSummary, 180);
  doc.text(summaryLines, 14, y);
  y += summaryLines.length * 4.2 + 6;

  // Detailed Findings Table
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text('4. Audit Findings & Evidence', 14, y);
  y += 3;

  const flaggedRows = report.findings
    .filter((f) => f.severity !== 'GREEN')
    .map((f) => [
      f.severity,
      f.auditModule,
      f.chargeDescription,
      `Rs. ${f.originalAmount.toLocaleString('en-IN')}`,
      f.referenceAmount !== null ? `Rs. ${f.referenceAmount.toLocaleString('en-IN')}` : 'N/A',
      `Rs. ${f.nonOverlappingDisputedAmount.toLocaleString('en-IN')}`,
      `${f.reason}\nAction: ${f.recommendedAction}`,
    ]);

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    headStyles: { fillColor: [15, 37, 68], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.5, valign: 'top' },
    columnStyles: {
      0: { cellWidth: 16, fontStyle: 'bold' },
      1: { cellWidth: 26 },
      2: { cellWidth: 28 },
      3: { cellWidth: 18, halign: 'right' },
      4: { cellWidth: 18, halign: 'right' },
      5: { cellWidth: 18, halign: 'right' },
      6: { cellWidth: 58 },
    },
    head: [['Level', 'Module', 'Charge', 'Billed', 'Ref', 'Disputed', 'Reason & Next Step']],
    body: flaggedRows.length > 0 ? flaggedRows : [['GREEN', 'All Modules', 'All Entries', '-', '-', 'Rs. 0', 'No significant discrepancies identified.']],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  if (y > 245) {
    doc.addPage();
    y = 18;
  }

  // Next Steps & Regulatory References
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('5. Recommended Next Steps & Regulatory Sources', 14, y);
  y += 5;
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  report.recommendedNextSteps.forEach((step, idx) => {
    const lines = doc.splitTextToSize(`${idx + 1}. ${step}`, 180);
    doc.text(lines, 14, y);
    y += lines.length * 4 + 1.5;
  });

  y += 3;
  INDIAN_REGULATORY_REFERENCES.slice(0, 4).forEach((ref) => {
    if (y > 270) {
      doc.addPage();
      y = 18;
    }
    const refText = doc.splitTextToSize(`• ${ref.authority}: ${ref.title} (${ref.url})`, 180);
    doc.text(refText, 14, y);
    y += refText.length * 3.8 + 1;
  });

  if (y > 265) {
    doc.addPage();
    y = 20;
  }

  // Mandatory Disclaimer Box
  y += 4;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, 182, 18, 'F');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  const discLines = doc.splitTextToSize(`DISCLAIMER: ${report.disclaimer}`, 174);
  doc.text(discLines, 18, y + 5.5);

  doc.save(`${report.auditReferenceNumber}_Forensic_Audit_Report.pdf`);
}

export function downloadComplaintPdf(letterText: string, fileName: string): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  const lines = doc.splitTextToSize(letterText, 180);
  let y = 20;
  for (const line of lines) {
    if (y > 278) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, 15, y);
    y += 5.2;
  }
  doc.save(fileName);
}
