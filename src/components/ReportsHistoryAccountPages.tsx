import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileDown,
  FolderOpen,
  Printer,
  Shield,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { INDIAN_REGULATORY_REFERENCES } from '../data/indianRegulatoryRefs';
import {
  downloadForensicPdfReport,
  formatDateShort,
  formatInr,
} from '../utils/formatters';
import { SeverityBadge } from './AuditAndResultsPages';

export const PdfReportCentrePage: React.FC = () => {
  const { activeAudit, setPage } = useApp();

  if (!activeAudit || !activeAudit.report || !activeAudit.extractedData) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="font-display text-lg font-bold text-[#0F2544] mb-2">
          No Generated Forensic Report Selected
        </p>
        <p className="text-sm text-slate-600 mb-5">
          Complete an AI Forensic Audit to preview and download the 16-section official PDF report.
        </p>
        <button
          type="button"
          onClick={() => setPage('audit-runner')}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
        >
          Run Forensic Audit
        </button>
      </div>
    );
  }

  const { extractedData: ex, report } = activeAudit;
  const ov = report.overchargeSummary;
  const flagged = report.findings.filter((f) => f.severity !== 'GREEN');

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F2544]">
            Detailed Forensic Audit Report Preview
          </h2>
          <p className="text-xs text-slate-500 font-mono">
            {report.auditReferenceNumber} · Generated {formatDateShort(report.generatedAt)}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F2544] bg-slate-100 rounded-lg hover:bg-slate-200"
          >
            <Printer className="w-4 h-4" />
            <span>Print View</span>
          </button>
          <button
            type="button"
            onClick={() => downloadForensicPdfReport(activeAudit)}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
          >
            <FileDown className="w-4 h-4" />
            <span>Download Official PDF Report</span>
          </button>
        </div>
      </div>

      {/* Printable Report Sheet */}
      <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-8">
        <div className="border-b border-slate-200 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-teal-700">
              HOSPITAL BILL FORENSIC AUDITOR &amp; OVERCHARGE BUSTER
            </p>
            <h3 className="font-display text-2xl font-bold text-[#0F2544] mt-1">
              Preliminary Forensic Audit Dossier
            </h3>
          </div>
          <div className="text-xs font-mono text-slate-600 sm:text-right">
            <p>Ref: {report.auditReferenceNumber}</p>
            <p>Date: {formatDateShort(report.generatedAt)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
            <h4 className="font-display font-bold text-[#0F2544] mb-2">
              Hospital &amp; Patient Details
            </h4>
            <p><span className="text-slate-500">Hospital:</span> {ex.patientInfo.hospitalName}</p>
            <p><span className="text-slate-500">Address:</span> {ex.patientInfo.hospitalAddress}</p>
            <p><span className="text-slate-500">Patient:</span> {ex.patientInfo.patientName} ({ex.patientInfo.patientId})</p>
            <p><span className="text-slate-500">Stay:</span> {ex.patientInfo.admissionDate} to {ex.patientInfo.dischargeDate}</p>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
            <h4 className="font-display font-bold text-[#0F2544] mb-2">
              Bill Totals &amp; Scope
            </h4>
            <p><span className="text-slate-500">Bill No:</span> {ex.billingInfo.billNumber}</p>
            <p><span className="text-slate-500">Entries Analysed:</span> {report.totalEntriesAnalysed}</p>
            <p><span className="text-slate-500">Total Bill Amount:</span> <span className="font-mono font-semibold">{formatInr(ov.originalHospitalBill)}</span></p>
            <p><span className="text-slate-500">Total Potential Disputed:</span> <span className="font-mono font-bold text-red-700">{formatInr(ov.totalPotentialDisputedAmount)}</span></p>
          </div>
        </div>

        <div>
          <h4 className="font-display text-base font-bold text-[#0F2544] mb-2">
            Executive Investigation Summary
          </h4>
          <p className="text-sm text-slate-700 leading-relaxed">{report.executiveSummary}</p>
        </div>

        <div>
          <h4 className="font-display text-base font-bold text-[#0F2544] mb-3">
            Flagged Discrepancies ({flagged.length})
          </h4>
          <div className="space-y-3">
            {flagged.map((f) => (
              <div key={f.id} className="p-4 border border-slate-200 rounded-lg text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <SeverityBadge severity={f.severity} />
                  <span className="font-mono text-xs font-bold text-red-700">
                    Disputed: {formatInr(f.nonOverlappingDisputedAmount)}
                  </span>
                </div>
                <p className="font-semibold text-[#0F2544]">{f.chargeDescription}</p>
                <p className="text-xs text-slate-600 mt-1">{f.reason}</p>
                <p className="text-xs text-slate-700 mt-1">
                  <span className="font-semibold">Next Step:</span> {f.recommendedAction}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="font-display text-base font-bold text-[#0F2544] mb-2">
            Recommended Next Steps
          </h4>
          <ol className="list-decimal pl-5 text-sm text-slate-700 space-y-1.5">
            {report.recommendedNextSteps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>

        <div className="p-4 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-600">
          <span className="font-bold">Disclaimer: </span>
          {report.disclaimer}
        </div>
      </div>
    </div>
  );
};

export const AuditHistoryPage: React.FC = () => {
  const { audits, setActiveAuditId, setPage, deleteAudit } = useApp();

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F2544]">
            Audit &amp; Document History ({audits.length})
          </h2>
          <p className="text-xs text-slate-500">
            Reopen previous reports, download forensic PDFs, or permanently remove documents.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPage('upload')}
          className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
        >
          New Audit
        </button>
      </div>

      {audits.length === 0 ? (
        <div className="p-12 text-center text-sm text-slate-500">
          No uploaded bills or completed audits in your account yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Bill Case</th>
                <th className="py-3 px-4">Audit Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Total Bill</th>
                <th className="py-3 px-4 text-right">Disputed</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {audits.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-[#0F2544]">{a.title}</p>
                    <p className="text-xs text-slate-500">{a.documents.length} document(s)</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs font-mono text-slate-600">
                    {formatDateShort(a.createdAt)}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-semibold text-slate-700">{a.status}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                    {a.report
                      ? formatInr(a.report.overchargeSummary.originalHospitalBill)
                      : formatInr(a.extractedData?.billingInfo.totalBillAmount)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs font-bold tabular-nums text-orange-700">
                    {a.report
                      ? formatInr(a.report.overchargeSummary.totalPotentialDisputedAmount)
                      : '—'}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveAuditId(a.id);
                          setPage(a.report ? 'results' : a.extractedData ? 'extracted' : 'preview');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0F2544] bg-slate-100 rounded hover:bg-slate-200"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </button>
                      {a.report && (
                        <button
                          type="button"
                          onClick={() => downloadForensicPdfReport(a)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded hover:bg-teal-700"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteAudit(a.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600"
                        title="Delete bill and audit"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const UserProfilePage: React.FC = () => {
  const { user, updateProfile } = useApp();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || '');
  const [insurerName, setInsurerName] = useState(user?.insurerName || '');
  const [policyType, setPolicyType] = useState(user?.policyType || '');
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({ name, phone, city, insurerName, policyType });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
      <h2 className="font-display text-xl font-bold text-[#0F2544] mb-1">
        Patient &amp; Policyholder Profile
      </h2>
      <p className="text-xs text-slate-500 mb-6">
        Pre-fills your formal hospital complaint letters and insurance audit context.
      </p>

      {saved && (
        <div className="mb-4 p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs font-medium text-teal-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-teal-600" />
          <span>Profile updated successfully.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4 text-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
          <input
            type="email"
            disabled
            value={user?.email || ''}
            className="w-full px-3.5 py-2.5 border border-slate-200 bg-slate-50 text-slate-500 rounded-lg"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">City / State</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Bengaluru, Karnataka"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Health Insurer / TPA
            </label>
            <input
              type="text"
              value={insurerName}
              onChange={(e) => setInsurerName(e.target.value)}
              placeholder="e.g. Star Health / HDFC Ergo"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Policy Type</label>
            <input
              type="text"
              value={policyType}
              onChange={(e) => setPolicyType(e.target.value)}
              placeholder="e.g. Family Floater / Senior Citizen"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <button
          type="submit"
          className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0F2544] rounded-lg hover:bg-[#173663]"
        >
          Save Profile
        </button>
      </form>
    </div>
  );
};

export const PrivacySettingsPage: React.FC = () => {
  const { user, updateProfile, purgeAllData } = useApp();
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [purgedNotice, setPurgedNotice] = useState(false);

  const handlePurge = async () => {
    await purgeAllData();
    setConfirmPurge(false);
    setPurgedNotice(true);
  };

  return (
    <div className="space-y-6">
      {/* Privacy & Consent Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5">
          <Shield className="w-5 h-5 text-teal-600" />
          <h2 className="font-display text-xl font-bold text-[#0F2544]">
            Privacy, Consent &amp; Data Deletion Controls
          </h2>
        </div>

        <div className="space-y-4 text-sm">
          <label className="flex items-start gap-3 p-4 rounded-lg border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(user?.consentDataProcessing)}
              onChange={(e) =>
                updateProfile({ consentDataProcessing: e.target.checked })
              }
              className="mt-1 rounded border-slate-300 text-teal-600"
            />
            <div>
              <p className="font-semibold text-[#0F2544]">
                Private Document Processing Consent
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Authorises server-side OCR and forensic auditing strictly for your own audit reports using stateless zero-retention AI calls.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 p-4 rounded-lg border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(user?.consentAiTraining)}
              onChange={(e) => updateProfile({ consentAiTraining: e.target.checked })}
              className="mt-1 rounded border-slate-300 text-teal-600"
            />
            <div>
              <p className="font-semibold text-[#0F2544]">
                Optional Anonymised Benchmark Research (Default: Off)
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Uploaded patient documents are never used for AI model training without explicit opt-in.
              </p>
            </div>
          </label>
        </div>

        <div className="pt-4 border-t border-slate-200">
          <h3 className="font-display text-sm font-bold text-red-700 mb-2">
            Data Minimisation &amp; Complete Document Deletion
          </h3>
          {purgedNotice && (
            <p className="mb-3 text-xs font-medium text-teal-700">
              All uploaded hospital bills, documents, and audit reports have been permanently deleted.
            </p>
          )}
          {!confirmPurge ? (
            <button
              type="button"
              onClick={() => setConfirmPurge(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete All Uploaded Bills &amp; Audit History</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-red-700">
                Permanently erase all bills and PDFs?
              </span>
              <button
                type="button"
                onClick={handlePurge}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700"
              >
                Confirm Permanent Deletion
              </button>
              <button
                type="button"
                onClick={() => setConfirmPurge(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* India-Specific Regulatory Reference Directory */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-bold text-[#0F2544]">
            India-Specific Healthcare Billing Regulatory References
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {INDIAN_REGULATORY_REFERENCES.map((ref) => (
            <div key={ref.id} className="p-5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <span className="text-xs font-semibold text-teal-700">{ref.category}</span>
                <span className="text-xs font-mono text-slate-500">
                  Last verified: {ref.lastVerifiedDate}
                </span>
              </div>
              <h4 className="font-display font-bold text-[#0F2544]">{ref.title}</h4>
              <p className="text-xs font-medium text-slate-600 mb-1.5">{ref.authority}</p>
              <p className="text-xs text-slate-600 leading-relaxed mb-2">
                {ref.applicableConditions}
              </p>
              <a
                href={ref.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
              >
                <span>{ref.url}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
