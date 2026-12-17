import { GoogleGenAI } from '@google/genai';
import crypto from 'node:crypto';
import {
  INDIAN_REGULATORY_REFERENCES,
} from '../src/data/indianRegulatoryRefs';
import {
  AuditRecord,
  ChatMessage,
  DiscrepancyFinding,
  ExtractedBillData,
  MedicineVerificationResult,
} from '../src/types/audit';
import { matchNppaMedicine } from './auditEngine';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function extractBillFromDocuments(
  files: Array<{
    originalName: string;
    mimeType: string;
    base64Data: string;
    category: string;
  }>
): Promise<ExtractedBillData> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured in the server environment. Please configure it in Settings > Secrets.'
    );
  }

  const contentBlocks: Array<
    | { type: 'document'; mime_type: string; data: string }
    | { type: 'image'; mime_type: string; data: string }
    | { type: 'text'; text: string }
  > = [];

  for (const f of files) {
    if (f.mimeType === 'application/pdf') {
      contentBlocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: f.base64Data,
      });
    } else if (f.mimeType.startsWith('image/')) {
      contentBlocks.push({
        type: 'image',
        mime_type: f.mimeType,
        data: f.base64Data,
      });
    }
  }

  contentBlocks.push({
    type: 'text',
    text: `You are an expert Indian hospital billing OCR and structured extraction engine.
Carefully inspect all attached hospital bill pages, pharmacy bills, lab reports, package sheets, and insurance settlement documents (${files.map((f) => `${f.originalName} [${f.category}]`).join(', ')}).

CRITICAL EXTRACTION RULES:
1. Extract all visible patient details, billing totals, discounts, insurance adjustments, package inclusions, and EVERY itemised line item.
2. Preserve original descriptions verbatim in "originalDescription", and provide a clean human-readable description in "description".
3. NEVER guess or fabricate missing or illegible values. If a text field is missing or unreadable, set it exactly to "Needs Manual Verification". If a numeric field is missing or illegible, set it to null.
4. For any line item where quantity, unit price, or amount is unclear/blurred, set "needsManualVerification": true.
5. All monetary figures must be in INR (numeric values without ₹ symbols).
6. Use standard ISO dates (YYYY-MM-DD) when clearly legible; otherwise "Needs Manual Verification".
7. Set "extractionQuality" to "HIGH", "MEDIUM", or "LOW" depending on document clarity, and list any illegible areas or missing pages in "extractionWarnings".`,
  });

  const extractionSchema = {
    type: 'object',
    properties: {
      patientInfo: {
        type: 'object',
        properties: {
          patientName: { type: 'string' },
          patientId: { type: 'string' },
          admissionDate: { type: 'string' },
          dischargeDate: { type: 'string' },
          hospitalName: { type: 'string' },
          hospitalAddress: { type: 'string' },
        },
        required: [
          'patientName',
          'patientId',
          'admissionDate',
          'dischargeDate',
          'hospitalName',
          'hospitalAddress',
        ],
      },
      billingInfo: {
        type: 'object',
        properties: {
          billNumber: { type: 'string' },
          billDate: { type: 'string' },
          roomCategory: { type: 'string' },
          agreedDailyRoomTariff: { type: ['number', 'null'] },
          totalBillAmount: { type: ['number', 'null'] },
          statedSubtotal: { type: ['number', 'null'] },
          discounts: { type: ['number', 'null'] },
          taxAmount: { type: ['number', 'null'] },
          insuranceClaimedAmount: { type: ['number', 'null'] },
          insuranceApprovedAmount: { type: ['number', 'null'] },
          insuranceAdjustments: { type: ['number', 'null'] },
          finalPayableAmount: { type: ['number', 'null'] },
          packageSelected: { type: 'boolean' },
          packageName: { type: 'string' },
          packageAmount: { type: ['number', 'null'] },
          packageInclusions: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: [
          'billNumber',
          'billDate',
          'roomCategory',
          'packageSelected',
          'packageName',
          'packageInclusions',
        ],
      },
      lineItems: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            date: { type: 'string' },
            category: {
              type: 'string',
              enum: [
                'Room Rent',
                'Consultation',
                'Doctor Visits',
                'Nursing',
                'Pharmacy / Medicine',
                'Laboratory',
                'Diagnostics / Imaging',
                'Surgery / Procedure',
                'ICU Charges',
                'Medical Equipment',
                'Consumables',
                'Administrative / Misc',
                'Taxes / GST',
                'Package Charge',
              ],
            },
            description: { type: 'string' },
            originalDescription: { type: 'string' },
            manufacturer: { type: 'string' },
            quantity: { type: ['number', 'null'] },
            unitPrice: { type: ['number', 'null'] },
            printedMrp: { type: ['number', 'null'] },
            billedAmount: { type: ['number', 'null'] },
            sourceDocument: { type: 'string' },
            needsManualVerification: { type: 'boolean' },
          },
          required: [
            'date',
            'category',
            'description',
            'originalDescription',
            'sourceDocument',
            'needsManualVerification',
          ],
        },
      },
      extractionQuality: {
        type: 'string',
        enum: ['HIGH', 'MEDIUM', 'LOW'],
      },
      extractionWarnings: {
        type: 'array',
        items: { type: 'string' },
      },
    },
    required: [
      'patientInfo',
      'billingInfo',
      'lineItems',
      'extractionQuality',
      'extractionWarnings',
    ],
  };

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: contentBlocks,
    system_instruction:
      'You are a meticulous Indian medical billing OCR specialist. Never fabricate missing figures or medical details.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: extractionSchema,
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Gemini did not return structured extraction output. Please check document quality.');
  }

  const parsed = JSON.parse(rawText) as ExtractedBillData;
  parsed.lineItems = (parsed.lineItems ?? []).map((item, idx) => ({
    ...item,
    id: item.id || `li_${idx + 1}_${crypto.randomBytes(2).toString('hex')}`,
    quantity: typeof item.quantity === 'number' ? item.quantity : null,
    unitPrice: typeof item.unitPrice === 'number' ? item.unitPrice : null,
    printedMrp: typeof item.printedMrp === 'number' ? item.printedMrp : null,
    billedAmount: typeof item.billedAmount === 'number' ? item.billedAmount : null,
  }));

  return parsed;
}

export async function enhanceAuditWithGemini(
  data: ExtractedBillData,
  deterministicFindings: DiscrepancyFinding[]
): Promise<{
  additionalFindings: DiscrepancyFinding[];
  executiveSummary: string;
  recommendedNextSteps: string[];
}> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      additionalFindings: [],
      executiveSummary: '',
      recommendedNextSteps: [],
    };
  }

  const flaggedIds = new Set(deterministicFindings.map((f) => f.lineItemId).filter(Boolean));
  const prompt = `Review this extracted Indian hospital bill and deterministic findings.
Identify ONLY genuine additional forensic billing observations that were not already flagged in deterministic findings (for example: subtle semantic duplicates appearing under different descriptions like "Complete Hemogram" vs "CBC", unexplained surgical/recovery overlaps, or missing clinical clarifications).

CRITICAL RULES:
1. NEVER accuse a hospital of fraud without evidence.
2. NEVER invent MRP prices or government ceiling rates.
3. NEVER make medical necessity decisions — only flag repeated investigations for medical review.
4. NEVER double-count a line item ID that is already in alreadyFlaggedLineItemIds: ${JSON.stringify(Array.from(flaggedIds))}. For any new finding on an already-flagged item, set nonOverlappingDisputedAmount = 0.
5. Keep executiveSummary concise (2-4 sentences) and actionable in INR.

BILL DATA:
${JSON.stringify(data)}

DETERMINISTIC PRE-FINDINGS:
${JSON.stringify(deterministicFindings.map((f) => ({ module: f.auditModule, severity: f.severity, desc: f.chargeDescription, lineItemId: f.lineItemId, disputed: f.nonOverlappingDisputedAmount })))}`;

  const schema = {
    type: 'object',
    properties: {
      additionalFindings: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            auditModule: {
              type: 'string',
              enum: [
                'Duplicate Charge Detection',
                'Medicine Price Verification',
                'Room Rent Audit',
                'Laboratory & Diagnostic Audit',
                'Surgery & Procedure Audit',
                'Hidden Charge Detection',
                'Package Billing Audit',
                'Tax & Mathematical Verification',
                'Insurance Bill Verification',
              ],
            },
            severity: { type: 'string', enum: ['YELLOW', 'ORANGE', 'RED'] },
            discrepancyType: {
              type: 'string',
              enum: ['POTENTIAL_DUPLICATE', 'CLARIFICATION_NEEDED', 'VERIFIED_PRICING'],
            },
            chargeDescription: { type: 'string' },
            lineItemId: { type: 'string' },
            originalAmount: { type: 'number' },
            referenceAmount: { type: ['number', 'null'] },
            differenceAmount: { type: 'number' },
            nonOverlappingDisputedAmount: { type: 'number' },
            reason: { type: 'string' },
            supportingDocument: { type: 'string' },
            confidenceLevel: { type: 'string', enum: ['HIGH', 'MEDIUM', 'LOW'] },
            recommendedAction: { type: 'string' },
          },
          required: [
            'auditModule',
            'severity',
            'discrepancyType',
            'chargeDescription',
            'originalAmount',
            'differenceAmount',
            'nonOverlappingDisputedAmount',
            'reason',
            'supportingDocument',
            'confidenceLevel',
            'recommendedAction',
          ],
        },
      },
      executiveSummary: { type: 'string' },
      recommendedNextSteps: {
        type: 'array',
        items: { type: 'string' },
      },
    },
    required: ['additionalFindings', 'executiveSummary', 'recommendedNextSteps'],
  };

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      system_instruction:
        'You are an objective Indian hospital billing forensic auditor. Return strictly verified structured JSON without fabricating laws or prices.',
      generation_config: { thinking_level: 'medium' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) return { additionalFindings: [], executiveSummary: '', recommendedNextSteps: [] };
    const parsed = JSON.parse(text) as {
      additionalFindings: Array<Omit<DiscrepancyFinding, 'id'>>;
      executiveSummary: string;
      recommendedNextSteps: string[];
    };

    const additionalFindings: DiscrepancyFinding[] = (parsed.additionalFindings ?? [])
      .filter((af) => !af.lineItemId || !flaggedIds.has(af.lineItemId))
      .map((af) => ({
        ...af,
        id: `f_${crypto.randomUUID().slice(0, 8)}`,
      }));

    return {
      additionalFindings,
      executiveSummary: parsed.executiveSummary || '',
      recommendedNextSteps: parsed.recommendedNextSteps || [],
    };
  } catch (err) {
    console.error('Gemini enhancement warning:', err);
    return {
      additionalFindings: [],
      executiveSummary: '',
      recommendedNextSteps: [],
    };
  }
}

export async function verifyMedicineWithSearch(params: {
  medicineName: string;
  manufacturer?: string;
  billedUnitPrice?: number | null;
}): Promise<MedicineVerificationResult> {
  const localMatch = matchNppaMedicine(params.medicineName);
  if (localMatch) {
    const billed = typeof params.billedUnitPrice === 'number' ? params.billedUnitPrice : null;
    const diff = billed !== null ? Math.round((billed - localMatch.ceilingPriceInr) * 100) / 100 : null;
    const isAbove = diff !== null && billed! > localMatch.ceilingPriceInr * 1.15;
    return {
      query: params.medicineName,
      matchedGeneric: localMatch.genericName,
      manufacturer: params.manufacturer || null,
      verifiedReferencePrice: localMatch.ceilingPriceInr,
      unitLabel: localMatch.unitLabel,
      billedUnitPrice: billed,
      differencePerUnit: diff,
      status: isAbove ? 'ABOVE_CEILING' : 'WITHIN_CEILING',
      message: isAbove
        ? `Billed unit price (₹${billed?.toLocaleString('en-IN')}) exceeds the NPPA DPCO reference ceiling of ₹${localMatch.ceilingPriceInr.toLocaleString('en-IN')} (${localMatch.unitLabel}). Verify printed MRP and GST.`
        : `Matched NPPA reference ceiling ₹${localMatch.ceilingPriceInr.toLocaleString('en-IN')} (${localMatch.unitLabel}). ${localMatch.gstIncludedNote}`,
      sourceName: localMatch.authority,
      sourceUrl: localMatch.sourceUrl,
      lastVerifiedDate: localMatch.lastVerifiedDate,
      applicableConditions: `${localMatch.notificationRef}. ${localMatch.gstIncludedNote}`,
      citations: [{ title: localMatch.notificationRef, url: localMatch.sourceUrl }],
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      query: params.medicineName,
      matchedGeneric: null,
      manufacturer: params.manufacturer || null,
      verifiedReferencePrice: null,
      unitLabel: null,
      billedUnitPrice: params.billedUnitPrice ?? null,
      differencePerUnit: null,
      status: 'UNAVAILABLE',
      message: 'Price verification unavailable – Manual verification required.',
      sourceName: 'NPPA / CDSCO Reference Registry',
      sourceUrl: 'https://www.nppaindia.nic.in/',
      lastVerifiedDate: new Date().toISOString().slice(0, 10),
      applicableConditions:
        'Live search unavailable without configured GEMINI_API_KEY. Inspect physical strip/vial printed MRP.',
      citations: [],
    };
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: `Check official Indian medicine pricing (NPPA DPCO ceiling price, CDSCO formulation details, or verified Indian manufacturer MRP) for: "${params.medicineName}"${params.manufacturer ? ` by ${params.manufacturer}` : ''}.
If you find a verified Indian MRP or NPPA ceiling price per unit/vial/strip from reliable sources, state the exact price in INR, pack size, source authority, and conditions.
If you CANNOT find a verified official price or pack match, explicitly state: "Price verification unavailable – Manual verification required." Never invent an MRP.`,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const citations: Array<{ title?: string; url: string }> = [];
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                citations.push({ url: ann.url, title: ann.title });
              }
            }
          }
        }
      }
    }

    const answer = interaction.output_text?.trim() || 'Price verification unavailable – Manual verification required.';
    const unavailable = answer.toLowerCase().includes('price verification unavailable');

    return {
      query: params.medicineName,
      matchedGeneric: null,
      manufacturer: params.manufacturer || null,
      verifiedReferencePrice: null,
      unitLabel: null,
      billedUnitPrice: params.billedUnitPrice ?? null,
      differencePerUnit: null,
      status: unavailable ? 'UNAVAILABLE' : 'WITHIN_CEILING',
      message: answer,
      sourceName: citations[0]?.title || 'Web-Grounded Indian Regulatory & Pharma Search',
      sourceUrl: citations[0]?.url || 'https://www.nppaindia.nic.in/',
      lastVerifiedDate: new Date().toISOString().slice(0, 10),
      applicableConditions:
        'Cross-verify exact dosage strength, pack size, and batch printed MRP on the physical medicine strip/vial.',
      citations,
    };
  } catch (error) {
    console.error('Medicine verification search error:', error);
    return {
      query: params.medicineName,
      matchedGeneric: null,
      manufacturer: params.manufacturer || null,
      verifiedReferencePrice: null,
      unitLabel: null,
      billedUnitPrice: params.billedUnitPrice ?? null,
      differencePerUnit: null,
      status: 'UNAVAILABLE',
      message: 'Price verification unavailable – Manual verification required.',
      sourceName: 'NPPA / CDSCO',
      sourceUrl: 'https://www.nppaindia.nic.in/',
      lastVerifiedDate: new Date().toISOString().slice(0, 10),
      applicableConditions: 'Inspect physical strip/vial MRP and pharmacy tax invoice.',
      citations: [],
    };
  }
}

export async function generateComplaintLetter(params: {
  audit: AuditRecord;
  recipientType:
    | 'Hospital Billing Department'
    | 'Hospital Administration'
    | 'Hospital Grievance Officer'
    | 'Insurance Provider / TPA'
    | 'Consumer Grievance Authority (NCH / Consumer Commission)';
  senderName: string;
  senderPhone: string;
  senderEmail: string;
  customNotes?: string;
}): Promise<string> {
  const { audit, recipientType, senderName, senderPhone, senderEmail, customNotes } = params;
  const extracted = audit.extractedData;
  const report = audit.report;
  if (!extracted || !report) {
    throw new Error('Audit must be extracted and analysed before generating a complaint letter.');
  }

  const flagged = report.findings.filter((f) => f.severity !== 'GREEN');
  const ai = getGeminiClient();

  if (!ai) {
    const bulletLines = flagged
      .map(
        (f, i) =>
          `${i + 1}. [${f.severity}] ${f.chargeDescription}: Billed ₹${f.originalAmount.toLocaleString('en-IN')}${f.referenceAmount !== null ? ` vs Reference ₹${f.referenceAmount.toLocaleString('en-IN')}` : ''} — ${f.reason}`
      )
      .join('\n');

    return `Date: ${new Date().toLocaleDateString('en-IN')}

To,
The ${recipientType}
${extracted.patientInfo.hospitalName}
${extracted.patientInfo.hospitalAddress}

Subject: Request for Billing Clarification, Itemised Reconciliation & Refund / Adjustment — Bill No. ${extracted.billingInfo.billNumber} (Patient: ${extracted.patientInfo.patientName})

Respected Sir/Madam,

I am writing regarding the inpatient hospital bill bearing Invoice/Bill No. ${extracted.billingInfo.billNumber} dated ${extracted.billingInfo.billDate} for patient ${extracted.patientInfo.patientName} (Patient ID: ${extracted.patientInfo.patientId}), admitted from ${extracted.patientInfo.admissionDate} to ${extracted.patientInfo.dischargeDate}.

Upon reviewing the itemised statements, pharmacy bills, and supporting records, we identified the following billing discrepancies totalling ₹${report.overchargeSummary.totalPotentialDisputedAmount.toLocaleString('en-IN')} that require immediate explanation and rectification:

${bulletLines || 'No specific discrepancy lines listed.'}

${customNotes ? `Additional Context:\n${customNotes}\n` : ''}
In light of the above, I kindly request:
1. A stamped, line-by-line itemised explanation and supporting administration/dispatch logs for each flagged entry.
2. Immediate correction of confirmed arithmetic/quantity errors and price adjustments where billed rates exceed printed MRP or applicable NPPA notifications.
3. Issuance of a revised bill / refund or credit note to the patient/insurer where justified.

Please provide a written response within 7 working days.

Yours sincerely,
${senderName}
Phone: ${senderPhone || 'Provided on file'}
Email: ${senderEmail}
Audit Reference: ${report.auditReferenceNumber}`;
  }

  const prompt = `Draft a formal, firm, respectful Indian healthcare billing grievance / clarification letter addressed to: "${recipientType}".

PATIENT & BILLING DETAILS:
- Hospital: ${extracted.patientInfo.hospitalName}, ${extracted.patientInfo.hospitalAddress}
- Patient Name: ${extracted.patientInfo.patientName} (ID: ${extracted.patientInfo.patientId})
- Admission: ${extracted.patientInfo.admissionDate} | Discharge: ${extracted.patientInfo.dischargeDate}
- Bill Number: ${extracted.billingInfo.billNumber} | Bill Date: ${extracted.billingInfo.billDate}
- Original Total Bill: ₹${report.overchargeSummary.originalHospitalBill.toLocaleString('en-IN')}
- Potential Disputed Amount: ₹${report.overchargeSummary.totalPotentialDisputedAmount.toLocaleString('en-IN')}
- Audit Reference: ${report.auditReferenceNumber}

SENDER DETAILS:
- Name: ${senderName}
- Phone: ${senderPhone}
- Email: ${senderEmail}
${customNotes ? `- Additional User Notes: ${customNotes}` : ''}

DISCREPANCY FINDINGS:
${JSON.stringify(
  flagged.map((f) => ({
    severity: f.severity,
    module: f.auditModule,
    charge: f.chargeDescription,
    billedInr: f.originalAmount,
    referenceInr: f.referenceAmount,
    disputedInr: f.nonOverlappingDisputedAmount,
    reason: f.reason,
    supportingDoc: f.supportingDocument,
  }))
)}

REQUIREMENTS:
- Do NOT make defamatory accusations of criminal fraud; request itemised clarification, supporting evidence (batch/MRP, nursing logs, signed lab timestamps), arithmetic correction, and refund/adjustment where justified.
- Output clean plain-text formal letter formatting ready for PDF download or printing.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are an experienced Indian patient advocacy and consumer-rights drafting specialist. Write clear, courteous, fact-based letters.',
    store: false,
  });

  return interaction.output_text?.trim() || 'Unable to generate letter. Please retry.';
}

export async function chatWithBillBuster(params: {
  audit: AuditRecord | null;
  history: ChatMessage[];
  userMessage: string;
}): Promise<{ reply: string; sources: Array<{ title?: string; url: string }> }> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      reply:
        'BillBuster AI requires a configured server GEMINI_API_KEY to answer interactive questions. Once configured in Settings > Secrets, I can explain every flagged charge, calculation, and Indian healthcare billing rule based on your uploaded bill.',
      sources: [],
    };
  }

  const contextSummary = params.audit
    ? {
        title: params.audit.title,
        extractedData: params.audit.extractedData,
        reportSummary: params.audit.report?.overchargeSummary,
        flaggedFindings: params.audit.report?.findings.filter((f) => f.severity !== 'GREEN'),
      }
    : { note: 'No active hospital bill selected yet.' };

  const priorSteps = params.history.slice(-8).map((m) => ({
    type: 'user_input' as const,
    content: [{ type: 'text' as const, text: `${m.role === 'user' ? 'Patient' : 'BillBuster AI'}: ${m.content}` }],
  }));

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: [
      ...priorSteps,
      {
        type: 'user_input',
        content: [{ type: 'text', text: params.userMessage }],
      },
    ],
    system_instruction: `You are "BillBuster AI", an empathetic, plain-language hospital billing investigator for Indian patients and senior citizens.
Answer ONLY using the uploaded bill data, forensic audit findings, and verified Indian regulatory references provided below.
RULES:
1. If specific information (such as an unprinted MRP or missing clinical note) is unavailable in the bill context, clearly say so instead of guessing.
2. Never provide unsupported legal verdicts or medical opinions (never claim a test was medically unnecessary).
3. Explain INR amounts clearly so ordinary families and senior citizens can follow every calculation step.

ACTIVE BILL CONTEXT:
${JSON.stringify(contextSummary)}

VERIFIED INDIAN REGULATORY REFERENCES:
${JSON.stringify(INDIAN_REGULATORY_REFERENCES)}`,
    store: false,
  });

  return {
    reply:
      interaction.output_text?.trim() ||
      'I could not generate a response from the current bill context. Please try rephrasing your question.',
    sources: INDIAN_REGULATORY_REFERENCES.slice(0, 3).map((r) => ({
      title: r.authority,
      url: r.url,
    })),
  };
}
