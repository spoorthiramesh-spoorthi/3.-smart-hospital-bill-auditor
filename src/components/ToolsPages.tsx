import React, { useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  ExternalLink,
  FileDown,
  GitCompare,
  Pill,
  Printer,
  Search,
  Send,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { VERIFIED_NPPA_REFERENCE_LIST } from '../data/indianRegulatoryRefs';
import { SAMPLE_BILL_PRESETS } from '../data/sampleBills';
import {
  ExtractedBillData,
  MedicineVerificationResult,
} from '../types/audit';
import { downloadComplaintPdf, formatInr } from '../utils/formatters';

export const MedicinePriceCheckerPage: React.FC = () => {
  const { activeAudit, verifyMedicine } = useApp();
  const [medicineName, setMedicineName] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [billedPrice, setBilledPrice] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<MedicineVerificationResult | null>(null);

  const billMedicines = useMemo(() => {
    return (
      activeAudit?.extractedData?.lineItems.filter(
        (li) => li.category === 'Pharmacy / Medicine' || li.category === 'Medical Equipment'
      ) ?? []
    );
  }, [activeAudit]);

  const handleCheck = async (e?: React.FormEvent, overrideName?: string, overrideRate?: number | null) => {
    if (e) e.preventDefault();
    const targetName = (overrideName ?? medicineName).trim();
    if (!targetName) return;
    setChecking(true);
    try {
      const rateNum =
        overrideRate !== undefined
          ? overrideRate
          : billedPrice.trim()
          ? Number(billedPrice)
          : null;
      const res = await verifyMedicine({
        medicineName: targetName,
        manufacturer: manufacturer.trim() || undefined,
        billedUnitPrice: Number.isFinite(rateNum) ? rateNum : null,
      });
      setResult(res);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex items-center gap-2.5 mb-2">
          <Pill className="w-5 h-5 text-teal-600" />
          <h2 className="font-display text-xl font-bold text-[#0F2544]">
            Indian Medicine &amp; Implant Price Checker (NPPA / CDSCO)
          </h2>
        </div>
        <p className="text-sm text-slate-600 mb-6 max-w-3xl">
          Verify billed unit rates against NPPA DPCO scheduled ceiling prices and live search-grounded manufacturer MRP references. We never fabricate ceiling prices—when unavailable, we explicitly advise manual strip/vial verification.
        </p>

        <form onSubmit={(e) => handleCheck(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Medicine / Stent Name &amp; Strength
            </label>
            <input
              type="text"
              required
              value={medicineName}
              onChange={(e) => setMedicineName(e.target.value)}
              placeholder="e.g. Ceftriaxone 1g / Monocef 1g / Xience Stent"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Manufacturer (Optional)
            </label>
            <input
              type="text"
              value={manufacturer}
              onChange={(e) => setManufacturer(e.target.value)}
              placeholder="e.g. Aristo / Abbott"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Billed Rate (₹)
            </label>
            <input
              type="number"
              step="0.01"
              value={billedPrice}
              onChange={(e) => setBilledPrice(e.target.value)}
              placeholder="e.g. 245"
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={checking}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-60"
            >
              <Search className="w-4 h-4" />
              <span>{checking ? 'Checking...' : 'Verify Price'}</span>
            </button>
          </div>
        </form>

        {billMedicines.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-100">
            <p className="text-xs font-medium text-slate-500 mb-2">
              Quick-Check Medicines from Your Active Hospital Bill:
            </p>
            <div className="flex flex-wrap gap-2">
              {billMedicines.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMedicineName(m.description);
                    setManufacturer(m.manufacturer || '');
                    setBilledPrice(m.unitPrice !== null ? String(m.unitPrice) : '');
                    handleCheck(undefined, m.description, m.unitPrice);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-[#0F2544] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  {m.description} ({formatInr(m.unitPrice)})
                </button>
              ))}
            </div>
          </div>
        )}

        {result && (
          <div
            className={`mt-6 p-5 rounded-xl border ${
              result.status === 'ABOVE_CEILING'
                ? 'border-red-200 bg-red-50/40'
                : result.status === 'WITHIN_CEILING'
                ? 'border-teal-200 bg-teal-50/40'
                : 'border-amber-200 bg-amber-50/40'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h3 className="font-display text-base font-bold text-[#0F2544]">
                Verification Result: {result.query}
              </h3>
              <span className="text-xs font-bold text-slate-700">
                Status: {result.status.replace('_', ' ')}
              </span>
            </div>
            <p className="text-sm text-slate-800 leading-relaxed mb-3 whitespace-pre-line">
              {result.message}
            </p>
            <div className="text-xs text-slate-600 space-y-1 border-t border-slate-200/70 pt-3">
              <p>
                <span className="font-semibold">Source:</span>{' '}
                <a
                  href={result.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-teal-700 hover:underline"
                >
                  <span>{result.sourceName}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </p>
              <p>
                <span className="font-semibold">Last Verified Date:</span> {result.lastVerifiedDate}
              </p>
              <p>
                <span className="font-semibold">Applicable Conditions:</span>{' '}
                {result.applicableConditions}
              </p>
              {result.citations.length > 0 && (
                <div className="pt-1 flex flex-wrap gap-3">
                  {result.citations.map((c, idx) => (
                    <a
                      key={idx}
                      href={c.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-teal-700 hover:underline"
                    >
                      <span>{c.title || 'Reference Link'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Verified NPPA Reference Directory */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-bold text-[#0F2544]">
            Verified NPPA NLEM &amp; Medical Device Ceiling Reference Index
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                <th className="py-3 px-4">Generic Formulation / Device</th>
                <th className="py-3 px-4">Common Indian Brands</th>
                <th className="py-3 px-4 text-right">Reference Ceiling</th>
                <th className="py-3 px-4">Authority &amp; Conditions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {VERIFIED_NPPA_REFERENCE_LIST.map((entry) => (
                <tr key={entry.genericName} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#0F2544]">{entry.genericName}</p>
                    <p className="text-slate-500">{entry.dosageForm}</p>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{entry.commonBrands.join(', ')}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-teal-700 whitespace-nowrap">
                    {formatInr(entry.ceilingPriceInr)}
                  </td>
                  <td className="py-3 px-4 text-slate-600 max-w-sm">
                    <p>{entry.gstIncludedNote}</p>
                    <a
                      href={entry.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-teal-700 hover:underline mt-0.5"
                    >
                      <span>{entry.notificationRef} ({entry.lastVerifiedDate})</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

function sumCategoryTotals(data: ExtractedBillData) {
  const sumCat = (cats: string[]) =>
    data.lineItems
      .filter((li) => cats.includes(li.category))
      .reduce((s, li) => s + (li.billedAmount ?? 0), 0);
  return {
    'Room & ICU': sumCat(['Room Rent', 'ICU Charges']),
    Consultations: sumCat(['Consultation', 'Doctor Visits']),
    Medicines: sumCat(['Pharmacy / Medicine']),
    Diagnostics: sumCat(['Laboratory', 'Diagnostics / Imaging']),
    'Surgery / Pkg': sumCat(['Surgery / Procedure', 'Package Charge']),
    Consumables: sumCat(['Consumables', 'Medical Equipment']),
  };
}

export const BillComparisonPage: React.FC = () => {
  const { audits } = useApp();

  const availableOptions = useMemo(() => {
    const userExtracted = audits
      .filter((a) => a.extractedData !== null)
      .map((a) => ({
        id: a.id,
        label: `${a.title} (Your Bill)`,
        data: a.extractedData!,
      }));

    const samples = SAMPLE_BILL_PRESETS.map((s) => ({
      id: s.id,
      label: `${s.name} (Reference)`,
      data: s.data,
    }));

    return [...userExtracted, ...samples];
  }, [audits]);

  const [billAId, setBillAId] = useState(availableOptions[0]?.id || '');
  const [billBId, setBillBId] = useState(
    availableOptions[1]?.id || availableOptions[0]?.id || ''
  );

  const billA = availableOptions.find((o) => o.id === billAId) ?? availableOptions[0];
  const billB = availableOptions.find((o) => o.id === billBId) ?? availableOptions[1] ?? availableOptions[0];

  const comparisonRows = useMemo(() => {
    if (!billA || !billB) return [];
    const mapA = sumCategoryTotals(billA.data);
    const mapB = sumCategoryTotals(billB.data);
    return (Object.keys(mapA) as Array<keyof typeof mapA>).map((cat) => {
      const valA = mapA[cat];
      const valB = mapB[cat];
      const diff = valA - valB;
      const pct = valB > 0 ? Math.round(((valA - valB) / valB) * 100) : valA > 0 ? 100 : 0;
      return {
        category: cat,
        billA: valA,
        billB: valB,
        diff,
        pct,
      };
    });
  }, [billA, billB]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2.5 mb-2">
          <GitCompare className="w-5 h-5 text-teal-600" />
          <h2 className="font-display text-xl font-bold text-[#0F2544]">
            Hospital Bill Comparison
          </h2>
        </div>
        <p className="text-sm text-slate-600 mb-5">
          Compare Room rent, Consultation fees, Medicines, Diagnostics, Surgery, and Consumables across two bills.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Hospital Bill A
            </label>
            <select
              value={billA?.id || ''}
              onChange={(e) => setBillAId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {availableOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Hospital Bill B
            </label>
            <select
              value={billB?.id || ''}
              onChange={(e) => setBillBId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {availableOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Chart & Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-bold text-[#0F2544] mb-4">
            Category Cost Comparison (INR)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatInr(Number(v ?? 0))} />
                <Legend />
                <Bar dataKey="billA" name={billA?.data.patientInfo.hospitalName || 'Bill A'} fill="#0F2544" radius={[4, 4, 0, 0]} />
                <Bar dataKey="billB" name={billB?.data.patientInfo.hospitalName || 'Bill B'} fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="font-display text-base font-bold text-[#0F2544]">
              Price &amp; Percentage Difference Breakdown
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Bill A</th>
                  <th className="py-3 px-4 text-right">Bill B</th>
                  <th className="py-3 px-4 text-right">Difference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparisonRows.map((row) => (
                  <tr key={row.category}>
                    <td className="py-3 px-4 font-semibold text-slate-800">{row.category}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatInr(row.billA)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatInr(row.billB)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {row.diff >= 0 ? '+' : ''}
                      {formatInr(row.diff)} ({row.pct >= 0 ? '+' : ''}
                      {row.pct}%)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="bg-slate-100 border border-slate-200 rounded-xl p-4 text-xs text-slate-600">
        Note: Hospital charges vary significantly by city/tier, hospital accreditation category (NABH/quaternary care vs nursing home), case complexity, comorbidities, and room class. A higher tariff alone is not proof of overcharging.
      </div>
    </div>
  );
};

export const ComplaintLetterPage: React.FC = () => {
  const { activeAudit, user, generateLetter, setPage } = useApp();
  const [recipient, setRecipient] = useState('Hospital Billing Department');
  const [senderName, setSenderName] = useState(user?.name || '');
  const [senderPhone, setSenderPhone] = useState(user?.phone || '');
  const [senderEmail, setSenderEmail] = useState(user?.email || '');
  const [customNotes, setCustomNotes] = useState('');
  const [letterText, setLetterText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!activeAudit || !activeAudit.report) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="font-display text-lg font-bold text-[#0F2544] mb-2">
          Completed Audit Required for Complaint Drafting
        </p>
        <p className="text-sm text-slate-600 mb-5">
          Run the forensic audit first so we can cite your exact bill number, hospital name, and INR discrepancies.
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

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const text = await generateLetter({
        auditId: activeAudit.id,
        recipientType: recipient,
        senderName,
        senderPhone,
        senderEmail,
        customNotes,
      });
      setLetterText(text);
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(letterText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 h-fit no-print">
        <h2 className="font-display text-lg font-bold text-[#0F2544] mb-1">
          AI Complaint Letter Generator
        </h2>
        <p className="text-xs text-slate-600 mb-5">
          Drafts a formal request citing bill {activeAudit.extractedData?.billingInfo.billNumber} and{' '}
          {formatInr(activeAudit.report.overchargeSummary.totalPotentialDisputedAmount)} in disputed items.
        </p>

        <form onSubmit={handleGenerate} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Recipient Authority</label>
            <select
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg bg-white text-sm"
            >
              <option>Hospital Billing Department</option>
              <option>Hospital Administration</option>
              <option>Hospital Grievance Officer</option>
              <option>Insurance Provider / TPA</option>
              <option>Consumer Grievance Authority (NCH / Consumer Commission)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Your Full Name</label>
            <input
              type="text"
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Additional Context (Optional)
            </label>
            <textarea
              rows={3}
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder="e.g. Mention verbal discount promised at admission or cashless TPA claim ID..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-60"
          >
            {generating ? 'Drafting Formal Letter...' : 'Generate Formal Letter'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200 no-print">
          <h3 className="font-display text-base font-bold text-[#0F2544]">
            Editable Formal Letter
          </h3>
          {letterText && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F2544] bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Text'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F2544] bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadComplaintPdf(
                    letterText,
                    `Complaint_Letter_${activeAudit.extractedData?.billingInfo.billNumber || 'Bill'}.pdf`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2544] rounded-lg hover:bg-[#173663]"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </button>
            </div>
          )}
        </div>

        <textarea
          rows={18}
          value={letterText}
          onChange={(e) => setLetterText(e.target.value)}
          placeholder="Select your recipient and click 'Generate Formal Letter' to draft an editable grievance letter backed by your forensic audit evidence."
          className="w-full flex-1 p-4 text-sm font-sans text-slate-800 border border-slate-200 rounded-lg leading-relaxed focus:outline-none focus:ring-2 focus:ring-teal-600"
        />
      </div>
    </div>
  );
};

const QUICK_QUESTIONS = [
  'Why are these charges flagged?',
  'What is a duplicate charge?',
  'How was my disputed total calculated?',
  'Is any medicine billed above its MRP?',
  'How do I request a refund or correction?',
];

export const BillBusterAiPage: React.FC = () => {
  const { activeAudit, sendChat } = useApp();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const messages = activeAudit?.chatHistory ?? [];

  const handleSend = async (textOverride?: string) => {
    const q = (textOverride ?? input).trim();
    if (!q || sending) return;
    if (!textOverride) setInput('');
    setSending(true);
    try {
      await sendChat(activeAudit?.id || 'general', q);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col h-[calc(100vh-11rem)] min-h-[540px]">
      <div className="px-6 py-4 border-b border-slate-200 bg-[#0F2544] text-white flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-teal-600 flex items-center justify-center">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold">BillBuster AI</h2>
            <p className="text-xs text-teal-200">
              {activeAudit
                ? `Grounded on: ${activeAudit.title}`
                : 'General Indian Hospital Billing Guidance (Select a bill for line-by-line answers)'}
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50">
        {messages.length === 0 ? (
          <div className="max-w-xl mx-auto text-center py-10">
            <p className="font-display text-lg font-bold text-[#0F2544] mb-2">
              Ask BillBuster AI About Your Hospital Bill
            </p>
            <p className="text-sm text-slate-600 mb-6">
              I explain every charge, calculation, and Indian healthcare billing rule in plain language using only your uploaded documents and verified references.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSend(q)}
                  className="px-3.5 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-[#0F2544] hover:border-teal-600 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-2xl rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#0F2544] text-white'
                    : 'bg-white border border-slate-200 text-slate-800'
                }`}
              >
                <p>{m.content}</p>
                {m.sources && m.sources.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap gap-3 text-xs">
                    {m.sources.map((s, i) => (
                      <a
                        key={i}
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-teal-700 hover:underline"
                      >
                        <span>{s.title || s.url}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-4 bg-white border-t border-slate-200 flex items-center gap-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about any charge, medicine MRP, room rent calculation, or refund step..."
          className="flex-1 px-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          <span>{sending ? 'Thinking...' : 'Ask'}</span>
        </button>
      </form>
    </div>
  );
};
