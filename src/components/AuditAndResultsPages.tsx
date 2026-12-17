import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ExternalLink,
  FileDown,
  FileText,
  Play,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { DiscrepancySeverity } from '../types/audit';
import { downloadForensicPdfReport, formatInr } from '../utils/formatters';

const AUDIT_MODULES = [
  { code: 'A', name: 'Duplicate Charge Detection', desc: 'Identical medicines, repeated labs, double consults & equipment across slips' },
  { code: 'B', name: 'Medicine Price Verification', desc: 'Printed MRP & NPPA DPCO ceiling verification without fabricating MRPs' },
  { code: 'C', name: 'Room Rent Audit', desc: 'Admission-to-discharge nights vs billed room days & agreed tariff' },
  { code: 'D', name: 'Laboratory & Diagnostic Audit', desc: 'Same-day repeated tests, quantity anomalies & unexpected rate changes' },
  { code: 'E', name: 'Surgery & Procedure Audit', desc: 'OT, Surgeon, Anaesthesia, consumables & recovery room cross-checks' },
  { code: 'F', name: 'Hidden Charge Detection', desc: 'Admin, registration, biomedical waste & unitemised lump-sum consumables' },
  { code: 'G', name: 'Package Billing Audit', desc: 'Compares documented package inclusions against separate bill items' },
  { code: 'H', name: 'Tax & Mathematical Verification', desc: 'Qty × Unit Price, subtotals, discounts, GST applicability & payable sum' },
  { code: 'I', name: 'Insurance Bill Verification', desc: 'Claimed vs approved amounts, deductions & settlement credit reflection' },
];

export const SeverityBadge: React.FC<{ severity: DiscrepancySeverity }> = ({ severity }) => {
  switch (severity) {
    case 'RED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700">
          <AlertOctagon className="w-4 h-4 shrink-0" />
          <span>RED — High-Priority Discrepancy</span>
        </span>
      );
    case 'ORANGE':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-700">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>ORANGE — Potential Overcharge</span>
        </span>
      );
    case 'YELLOW':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>YELLOW — Clarification Needed</span>
        </span>
      );
    case 'GREEN':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>GREEN — No Significant Discrepancy</span>
        </span>
      );
  }
};

export const ForensicAuditRunnerPage: React.FC = () => {
  const { activeAudit, runForensicAudit, setPage } = useApp();
  const [running, setRunning] = useState(false);

  if (!activeAudit || !activeAudit.extractedData) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="font-display text-lg font-bold text-[#0F2544] mb-2">
          Extracted Bill Data Required
        </p>
        <p className="text-sm text-slate-600 mb-5">
          Upload a hospital bill (or load a sample bill) and verify OCR details before running the 9-module forensic audit.
        </p>
        <button
          type="button"
          onClick={() => setPage('upload')}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
        >
          Go to Upload Bill
        </button>
      </div>
    );
  }

  const handleRun = async () => {
    setRunning(true);
    try {
      await runForensicAudit(activeAudit.id);
      setPage('results');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-teal-700 mb-1">
            Active Case: {activeAudit.extractedData.patientInfo.hospitalName}
          </p>
          <h2 className="font-display text-2xl font-bold text-[#0F2544] mb-2">
            9-Module AI Forensic Auditing Engine
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            Ready to audit {activeAudit.extractedData.lineItems.length} extracted entries totalling{' '}
            <span className="font-mono font-semibold text-[#0F2544]">
              {formatInr(activeAudit.extractedData.billingInfo.totalBillAmount)}
            </span>{' '}
            across mathematical, regulatory, duplicate, room rent, and package checks.
          </p>
        </div>

        <button
          type="button"
          disabled={running}
          onClick={handleRun}
          className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-bold text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <Play className="w-4 h-4" />
          <span>{running ? 'Investigating Bill...' : 'Run Complete Forensic Audit'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {AUDIT_MODULES.map((m) => (
          <div key={m.code} className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-mono font-semibold text-teal-700 mb-1">
              Module {m.code}
            </p>
            <h3 className="font-display text-sm font-bold text-[#0F2544] mb-1.5">{m.name}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{m.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AuditResultsPage: React.FC = () => {
  const { activeAudit, runForensicAudit, setPage } = useApp();
  const [severityFilter, setSeverityFilter] = useState<'ALL' | DiscrepancySeverity>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const report = activeAudit?.report ?? null;

  const filteredFindings = useMemo(() => {
    if (!report) return [];
    return report.findings.filter((f) => {
      if (severityFilter !== 'ALL' && f.severity !== severityFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          f.chargeDescription.toLowerCase().includes(q) ||
          f.auditModule.toLowerCase().includes(q) ||
          f.reason.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [report, severityFilter, searchTerm]);

  if (!activeAudit || !report) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="font-display text-lg font-bold text-[#0F2544] mb-2">
          No Forensic Audit Report Available Yet
        </p>
        <p className="text-sm text-slate-600 mb-5">
          {activeAudit?.extractedData
            ? 'Run the AI Forensic Audit on your extracted bill to generate findings.'
            : 'Upload a hospital bill or load a sample scenario first.'}
        </p>
        <button
          type="button"
          onClick={() =>
            activeAudit?.extractedData ? runForensicAudit(activeAudit.id) : setPage('upload')
          }
          className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
        >
          {activeAudit?.extractedData ? 'Run Forensic Audit Now' : 'Upload Hospital Bill'}
        </button>
      </div>
    );
  }

  const ov = report.overchargeSummary;

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <p className="text-xs font-mono text-slate-500 mb-1">
            Ref: {report.auditReferenceNumber} · {report.totalEntriesAnalysed} entries analysed
          </p>
          <h2 className="font-display text-xl font-bold text-[#0F2544] mb-2">
            {activeAudit.extractedData?.patientInfo.hospitalName} — Forensic Findings
          </h2>
          <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
            {report.executiveSummary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setPage('calculator')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F2544] bg-slate-100 rounded-lg hover:bg-slate-200"
          >
            <Calculator className="w-4 h-4" />
            <span>Overcharge Calculator</span>
          </button>
          <button
            type="button"
            onClick={() => setPage('complaint')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2544] rounded-lg hover:bg-[#173663]"
          >
            <FileText className="w-4 h-4" />
            <span>Draft Complaint Letter</span>
          </button>
          <button
            type="button"
            onClick={() => downloadForensicPdfReport(activeAudit)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
          >
            <FileDown className="w-4 h-4" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'ALL', label: `All (${report.findings.length})` },
              { id: 'RED', label: `RED (${ov.redCount})` },
              { id: 'ORANGE', label: `ORANGE (${ov.orangeCount})` },
              { id: 'YELLOW', label: `YELLOW (${ov.yellowCount})` },
              { id: 'GREEN', label: `GREEN (${ov.greenCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSeverityFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                severityFilter === tab.id
                  ? 'bg-white text-[#0F2544] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F2544]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search charges or modules..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
      </div>

      {/* Findings List */}
      <div className="space-y-3">
        {filteredFindings.map((f) => {
          const borderStyle =
            f.severity === 'RED'
              ? 'border-red-200 bg-red-50/30'
              : f.severity === 'ORANGE'
              ? 'border-orange-200 bg-orange-50/30'
              : f.severity === 'YELLOW'
              ? 'border-amber-200 bg-amber-50/30'
              : 'border-slate-200 bg-white';

          return (
            <div key={f.id} className={`border rounded-xl p-5 ${borderStyle}`}>
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <SeverityBadge severity={f.severity} />
                    <span className="text-xs text-slate-500">
                      · {f.auditModule} · Confidence: {f.confidenceLevel}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-bold text-[#0F2544]">
                    {f.chargeDescription}
                  </h3>

                  <p className="text-sm text-slate-700 leading-relaxed">{f.reason}</p>

                  <div className="text-xs text-slate-600 space-y-1 pt-1">
                    <p>
                      <span className="font-semibold text-slate-800">Supporting Document:</span>{' '}
                      {f.supportingDocument}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-800">Recommended Action:</span>{' '}
                      {f.recommendedAction}
                    </p>
                    {f.regulatorySourceName && (
                      <p className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-800">Reference:</span>
                        {f.regulatorySourceUrl ? (
                          <a
                            href={f.regulatorySourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-teal-700 hover:underline"
                          >
                            <span>{f.regulatorySourceName}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span>{f.regulatorySourceName}</span>
                        )}
                      </p>
                    )}
                  </div>
                </div>

                {/* Numeric Comparison Box */}
                <div className="lg:w-64 shrink-0 bg-white border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Original Billed</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {formatInr(f.originalAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Reference Amount</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-700">
                      {f.referenceAmount !== null ? formatInr(f.referenceAmount) : 'Unverified'}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-slate-100">
                    <span className="font-semibold text-slate-700">Disputed Amount</span>
                    <span className="font-mono font-bold tabular-nums text-red-700">
                      {formatInr(f.nonOverlappingDisputedAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mandatory Disclaimer */}
      <div className="bg-slate-100 border border-slate-200 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-600">
        <ShieldAlert className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <p>{report.disclaimer}</p>
      </div>
    </div>
  );
};

export const OverchargeCalculatorPage: React.FC = () => {
  const { activeAudit, setPage } = useApp();
  const report = activeAudit?.report ?? null;

  if (!activeAudit || !report) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="font-display text-lg font-bold text-[#0F2544] mb-2">
          No Audited Bill for Overcharge Calculation
        </p>
        <p className="text-sm text-slate-600 mb-5">
          Run the forensic audit on an extracted bill to compute non-overlapping disputed amounts.
        </p>
        <button
          type="button"
          onClick={() => setPage('audit-runner')}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
        >
          Go to Forensic Audit
        </button>
      </div>
    );
  }

  const ov = report.overchargeSummary;
  const nonDisputedPortion = Math.max(
    0,
    ov.originalHospitalBill - ov.totalPotentialDisputedAmount
  );

  const pieData = [
    { name: 'Undisputed / Verified Charges', value: nonDisputedPortion, color: '#0F2544' },
    { name: 'Confirmed Arithmetic Errors', value: ov.confirmedArithmeticErrors, color: '#DC2626' },
    { name: 'Verified Pricing Discrepancies', value: ov.verifiedPricingDiscrepancies, color: '#EA580C' },
    { name: 'Potential Duplicate Charges', value: ov.potentialDuplicateCharges, color: '#D97706' },
    { name: 'Clarification Needed', value: ov.chargesRequiringClarification, color: '#0D9488' },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Hero Result Card */}
      <div className="bg-[#0F2544] text-white rounded-xl p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-semibold text-teal-300 tracking-wide mb-2">
            YOUR POTENTIAL BILLING DISCREPANCIES
          </p>
          <p className="font-mono text-4xl sm:text-5xl font-bold tabular-nums text-white mb-2">
            {formatInr(ov.totalPotentialDisputedAmount)}
          </p>
          <p className="text-sm text-slate-300 max-w-2xl">
            Computed as the sum of individually identified, strictly non-overlapping disputed charges across {activeAudit.extractedData?.patientInfo.hospitalName}. Zero double-counting applied.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setPage('complaint')}
            className="px-5 py-3 text-sm font-semibold text-[#0F2544] bg-teal-300 rounded-lg hover:bg-teal-200 whitespace-nowrap"
          >
            Generate Dispute Letter
          </button>
          <button
            type="button"
            onClick={() => downloadForensicPdfReport(activeAudit)}
            className="px-5 py-3 text-sm font-semibold text-white bg-white/10 rounded-lg hover:bg-white/20 whitespace-nowrap"
          >
            Download PDF Report
          </button>
        </div>
      </div>

      {/* 6-Item Breakdown + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-bold text-[#0F2544] mb-4">
            Non-Overlapping Overcharge Breakdown
          </h3>
          <div className="divide-y divide-slate-100 text-sm">
            <div className="py-3.5 flex items-center justify-between">
              <span className="font-medium text-slate-700">1. Original Hospital Bill</span>
              <span className="font-mono font-bold tabular-nums text-[#0F2544]">
                {formatInr(ov.originalHospitalBill)}
              </span>
            </div>
            <div className="py-3.5 flex items-center justify-between">
              <div>
                <span className="font-medium text-red-700">2. Confirmed Arithmetic Errors</span>
                <p className="text-xs text-slate-500">
                  Qty × Rate, subtotal, discount, and final payable mismatches
                </p>
              </div>
              <span className="font-mono font-bold tabular-nums text-red-700">
                {formatInr(ov.confirmedArithmeticErrors)}
              </span>
            </div>
            <div className="py-3.5 flex items-center justify-between">
              <div>
                <span className="font-medium text-orange-700">
                  3. Verified Pricing Discrepancies
                </span>
                <p className="text-xs text-slate-500">
                  Printed MRP exceedances, NPPA ceiling gaps, room tariff &amp; package overlaps
                </p>
              </div>
              <span className="font-mono font-bold tabular-nums text-orange-700">
                {formatInr(ov.verifiedPricingDiscrepancies)}
              </span>
            </div>
            <div className="py-3.5 flex items-center justify-between">
              <div>
                <span className="font-medium text-amber-700">
                  4. Potential Duplicate Charges
                </span>
                <p className="text-xs text-slate-500">
                  Repeated medicines, same-day labs &amp; duplicate equipment entries
                </p>
              </div>
              <span className="font-mono font-bold tabular-nums text-amber-700">
                {formatInr(ov.potentialDuplicateCharges)}
              </span>
            </div>
            <div className="py-3.5 flex items-center justify-between">
              <div>
                <span className="font-medium text-slate-700">
                  5. Charges Requiring Clarification
                </span>
                <p className="text-xs text-slate-500">
                  Unitemised lump-sum consumables &amp; administrative surcharges
                </p>
              </div>
              <span className="font-mono font-bold tabular-nums text-slate-800">
                {formatInr(ov.chargesRequiringClarification)}
              </span>
            </div>
            <div className="py-4 flex items-center justify-between bg-slate-50 px-3 rounded-lg mt-2">
              <span className="font-display font-bold text-[#0F2544]">
                6. Total Potential Disputed Amount
              </span>
              <span className="font-mono text-lg font-bold tabular-nums text-red-700">
                {formatInr(ov.totalPotentialDisputedAmount)}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-bold text-[#0F2544] mb-1">
            Bill Composition Visualisation
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Proportion of disputed vs verified hospital charges
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={88}
                  paddingAngle={2}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatInr(Number(v ?? 0))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 mt-2">
            {pieData.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-slate-700">{item.name}</span>
                </div>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatInr(item.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
