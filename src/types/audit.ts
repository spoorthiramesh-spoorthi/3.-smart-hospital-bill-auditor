export type DiscrepancySeverity = 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';

export type DocumentCategory =
  | 'Final Hospital Bill'
  | 'Detailed Itemised Bill'
  | 'Pharmacy Bill'
  | 'Laboratory Reports'
  | 'Insurance Settlement Statement'
  | 'Hospital Package Details'
  | 'Medicine Prescriptions';

export type LineItemCategory =
  | 'Room Rent'
  | 'Consultation'
  | 'Doctor Visits'
  | 'Nursing'
  | 'Pharmacy / Medicine'
  | 'Laboratory'
  | 'Diagnostics / Imaging'
  | 'Surgery / Procedure'
  | 'ICU Charges'
  | 'Medical Equipment'
  | 'Consumables'
  | 'Administrative / Misc'
  | 'Taxes / GST'
  | 'Package Charge';

export interface UploadedDocument {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  category: DocumentCategory;
  uploadedAt: string;
  storageFileName?: string;
  pageCountEstimate?: number;
  isSample?: boolean;
  samplePreviewText?: string;
}

export interface PatientInfo {
  patientName: string;
  patientId: string;
  admissionDate: string;
  dischargeDate: string;
  hospitalName: string;
  hospitalAddress: string;
}

export interface BillingInfo {
  billNumber: string;
  billDate: string;
  roomCategory: string;
  agreedDailyRoomTariff: number | null;
  totalBillAmount: number | null;
  statedSubtotal: number | null;
  discounts: number | null;
  taxAmount: number | null;
  insuranceClaimedAmount: number | null;
  insuranceApprovedAmount: number | null;
  insuranceAdjustments: number | null;
  finalPayableAmount: number | null;
  packageSelected: boolean;
  packageName: string;
  packageAmount: number | null;
  packageInclusions: string[];
}

export interface BillLineItem {
  id: string;
  date: string;
  category: LineItemCategory;
  description: string;
  originalDescription: string;
  manufacturer?: string;
  quantity: number | null;
  unitPrice: number | null;
  printedMrp?: number | null;
  billedAmount: number | null;
  sourceDocument: string;
  needsManualVerification: boolean;
  notes?: string;
}

export interface ExtractedBillData {
  patientInfo: PatientInfo;
  billingInfo: BillingInfo;
  lineItems: BillLineItem[];
  extractionQuality: 'HIGH' | 'MEDIUM' | 'LOW';
  extractionWarnings: string[];
  rawNotes?: string;
}

export interface DiscrepancyFinding {
  id: string;
  auditModule:
    | 'Duplicate Charge Detection'
    | 'Medicine Price Verification'
    | 'Room Rent Audit'
    | 'Laboratory & Diagnostic Audit'
    | 'Surgery & Procedure Audit'
    | 'Hidden Charge Detection'
    | 'Package Billing Audit'
    | 'Tax & Mathematical Verification'
    | 'Insurance Bill Verification';
  severity: DiscrepancySeverity;
  discrepancyType:
    | 'CONFIRMED_ARITHMETIC'
    | 'VERIFIED_PRICING'
    | 'POTENTIAL_DUPLICATE'
    | 'CLARIFICATION_NEEDED'
    | 'COMPLIANT';
  chargeDescription: string;
  lineItemId?: string;
  originalAmount: number;
  referenceAmount: number | null;
  differenceAmount: number;
  nonOverlappingDisputedAmount: number;
  reason: string;
  supportingDocument: string;
  confidenceLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  recommendedAction: string;
  regulatorySourceName?: string;
  regulatorySourceUrl?: string;
}

export interface OverchargeSummary {
  originalHospitalBill: number;
  calculatedCorrectSubtotal: number;
  confirmedArithmeticErrors: number;
  verifiedPricingDiscrepancies: number;
  potentialDuplicateCharges: number;
  chargesRequiringClarification: number;
  totalPotentialDisputedAmount: number;
  greenCount: number;
  yellowCount: number;
  orangeCount: number;
  redCount: number;
}

export interface ForensicAuditReport {
  auditReferenceNumber: string;
  generatedAt: string;
  totalEntriesAnalysed: number;
  findings: DiscrepancyFinding[];
  overchargeSummary: OverchargeSummary;
  executiveSummary: string;
  recommendedNextSteps: string[];
  disclaimer: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sources?: Array<{ title?: string; url: string }>;
}

export interface AuditRecord {
  id: string;
  userId: string;
  title: string;
  status: 'UPLOADED' | 'EXTRACTED' | 'AUDITED';
  createdAt: string;
  updatedAt: string;
  documents: UploadedDocument[];
  extractedData: ExtractedBillData | null;
  report: ForensicAuditReport | null;
  chatHistory: ChatMessage[];
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  city?: string;
  insurerName?: string;
  policyType?: string;
  consentDataProcessing: boolean;
  consentAiTraining: boolean;
  createdAt: string;
}

export interface RegulatoryReference {
  id: string;
  authority: string;
  title: string;
  url: string;
  lastVerifiedDate: string;
  applicableConditions: string;
  category: 'Medicine Pricing' | 'Drug Standards' | 'Govt Schemes' | 'Tax / GST' | 'Consumer Rights';
}

export interface VerifiedMedicineCeiling {
  genericName: string;
  commonBrands: string[];
  dosageForm: string;
  packSize: string;
  ceilingPriceInr: number;
  unitLabel: string;
  gstIncludedNote: string;
  authority: string;
  notificationRef: string;
  sourceUrl: string;
  lastVerifiedDate: string;
}

export interface MedicineVerificationResult {
  query: string;
  matchedGeneric: string | null;
  manufacturer: string | null;
  verifiedReferencePrice: number | null;
  unitLabel: string | null;
  billedUnitPrice: number | null;
  differencePerUnit: number | null;
  status: 'WITHIN_CEILING' | 'ABOVE_CEILING' | 'UNAVAILABLE';
  message: string;
  sourceName: string;
  sourceUrl: string;
  lastVerifiedDate: string;
  applicableConditions: string;
  citations: Array<{ title?: string; url: string }>;
}

export type AppPage =
  | 'landing'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'dashboard'
  | 'upload'
  | 'preview'
  | 'extracted'
  | 'edit'
  | 'audit-runner'
  | 'results'
  | 'calculator'
  | 'medicines'
  | 'compare'
  | 'complaint'
  | 'assistant'
  | 'reports'
  | 'history'
  | 'profile'
  | 'settings';
