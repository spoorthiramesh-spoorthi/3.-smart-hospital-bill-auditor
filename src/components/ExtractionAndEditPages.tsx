import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  Plus,
  Save,
  Scale,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BillLineItem,
  ExtractedBillData,
  LineItemCategory,
} from '../types/audit';
import { formatInr } from '../utils/formatters';

const LINE_CATEGORIES: LineItemCategory[] = [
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
];

const VerificationBadge: React.FC<{ value: string }> = ({ value }) => {
  if (value !== 'Needs Manual Verification') return <span>{value || '—'}</span>;
  return (
    <span className="inline-flex items-center gap-1 text-amber-800 font-semibold text-xs">
      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
      <span>Needs Manual Verification</span>
    </span>
  );
};

export const ExtractedDetailsPage: React.FC = () => {
  const { activeAudit, runExtraction, runForensicAudit, setPage } = useApp();

  if (!activeAudit) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="font-display text-lg font-bold text-[#0F2544] mb-2">
          No Active Hospital Bill
        </p>
        <p className="text-sm text-slate-600 mb-5">
          Upload a hospital bill or load a sample scenario to view extracted details.
        </p>
        <button
          type="button"
          onClick={() => setPage('upload')}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
        >
          Upload Hospital Bill
        </button>
      </div>
    );
  }

  const data = activeAudit.extractedData;
  if (!data) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="font-display text-lg font-bold text-[#0F2544] mb-2">
          Document Not Yet Extracted
        </p>
        <p className="text-sm text-slate-600 mb-5">
          Run Gemini AI OCR extraction on your uploaded document(s) to populate patient, billing, and itemised rows.
        </p>
        <button
          type="button"
          onClick={() => runExtraction(activeAudit.id)}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
        >
          Extract Billing Data Now
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            OCR Quality: {data.extractionQuality} · {data.lineItems.length} Line Items Extracted
          </p>
          <h2 className="font-display text-lg font-bold text-[#0F2544]">
            {data.patientInfo.hospitalName} — Bill {data.billingInfo.billNumber}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setPage('edit')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F2544] bg-slate-100 rounded-lg hover:bg-slate-200"
          >
            <Edit3 className="w-4 h-4" />
            <span>Edit OCR Details</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await runForensicAudit(activeAudit.id);
              setPage('results');
            }}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
          >
            <Scale className="w-4 h-4" />
            <span>Start AI Forensic Audit</span>
          </button>
        </div>
      </div>

      {/* Extraction Warnings */}
      {data.extractionWarnings.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-center gap-2 font-semibold text-sm text-amber-900 mb-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-700" />
            <span>OCR Clarity Notices (No Missing Values Were Guessed)</span>
          </div>
          <ul className="list-disc pl-5 text-xs text-amber-900 space-y-1">
            {data.extractionWarnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Patient + Billing Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-bold text-[#0F2544] mb-4 pb-2 border-b border-slate-100">
            Patient &amp; Hospital Information
          </h3>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Patient Name</dt>
              <dd className="font-medium text-slate-900">
                <VerificationBadge value={data.patientInfo.patientName} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Patient ID / UHID</dt>
              <dd className="font-mono text-slate-900">
                <VerificationBadge value={data.patientInfo.patientId} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Admission Date</dt>
              <dd className="font-mono text-slate-900">
                <VerificationBadge value={data.patientInfo.admissionDate} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Discharge Date</dt>
              <dd className="font-mono text-slate-900">
                <VerificationBadge value={data.patientInfo.dischargeDate} />
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Hospital Name</dt>
              <dd className="font-medium text-slate-900">
                <VerificationBadge value={data.patientInfo.hospitalName} />
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Hospital Address</dt>
              <dd className="text-slate-700 text-xs">
                <VerificationBadge value={data.patientInfo.hospitalAddress} />
              </dd>
            </div>
          </dl>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-bold text-[#0F2544] mb-4 pb-2 border-b border-slate-100">
            Billing &amp; Insurance Information
          </h3>
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Bill Number</dt>
              <dd className="font-mono text-slate-900">
                <VerificationBadge value={data.billingInfo.billNumber} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Bill Date</dt>
              <dd className="font-mono text-slate-900">
                <VerificationBadge value={data.billingInfo.billDate} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Room Category</dt>
              <dd className="text-slate-900">
                <VerificationBadge value={data.billingInfo.roomCategory} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Total Bill Amount</dt>
              <dd className="font-mono font-semibold tabular-nums text-[#0F2544]">
                {formatInr(data.billingInfo.totalBillAmount)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Discounts</dt>
              <dd className="font-mono tabular-nums text-slate-900">
                {formatInr(data.billingInfo.discounts)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Insurance Adjustment</dt>
              <dd className="font-mono tabular-nums text-slate-900">
                {formatInr(data.billingInfo.insuranceAdjustments)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Final Payable</dt>
              <dd className="font-mono font-bold tabular-nums text-teal-700">
                {formatInr(data.billingInfo.finalPayableAmount)}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-slate-500">Hospital Package Selected</dt>
              <dd className="text-xs font-medium text-slate-800">
                {data.billingInfo.packageSelected
                  ? `${data.billingInfo.packageName} (${data.billingInfo.packageInclusions.join(', ')})`
                  : 'No package selected'}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Itemised Charges Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[#0F2544]">
            Extracted Itemised Charges ({data.lineItems.length})
          </h3>
          <button
            type="button"
            onClick={() => setPage('edit')}
            className="text-xs font-semibold text-teal-700 hover:underline"
          >
            Correct / Add Items
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Description &amp; Original Text</th>
                <th className="py-3 px-4 text-right">Qty</th>
                <th className="py-3 px-4 text-right">Unit Rate</th>
                <th className="py-3 px-4 text-right">Printed MRP</th>
                <th className="py-3 px-4 text-right">Billed (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {data.lineItems.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {item.date}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                    {item.category}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900">{item.description}</p>
                    <p className="text-xs text-slate-500 font-mono">
                      Raw: {item.originalDescription} · Doc: {item.sourceDocument}
                    </p>
                    {item.needsManualVerification && (
                      <p className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 mt-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        <span>Needs Manual Verification</span>
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                    {item.quantity ?? '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                    {item.unitPrice !== null ? formatInr(item.unitPrice) : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                    {item.printedMrp ? formatInr(item.printedMrp) : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#0F2544]">
                    {formatInr(item.billedAmount)}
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

export const EditBillingDetailsPage: React.FC = () => {
  const { activeAudit, saveEditedBill, runForensicAudit, setPage } = useApp();
  const [draft, setDraft] = useState<ExtractedBillData | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (activeAudit?.extractedData) {
      setDraft(JSON.parse(JSON.stringify(activeAudit.extractedData)));
    } else {
      setDraft(null);
    }
  }, [activeAudit]);

  if (!activeAudit || !draft) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="font-display text-lg font-bold text-[#0F2544] mb-2">
          No Extracted Billing Data to Edit
        </p>
        <p className="text-sm text-slate-600 mb-5">
          Upload and extract a hospital bill first before editing line items.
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

  const updateItem = (idx: number, patch: Partial<BillLineItem>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const nextItems = prev.lineItems.map((li, i) => (i === idx ? { ...li, ...patch } : li));
      return { ...prev, lineItems: nextItems };
    });
  };

  const addLineItem = () => {
    setDraft((prev) => {
      if (!prev) return prev;
      const newItem: BillLineItem = {
        id: `li_manual_${Date.now()}`,
        date: prev.billingInfo.billDate || new Date().toISOString().slice(0, 10),
        category: 'Pharmacy / Medicine',
        description: 'New Billing Entry',
        originalDescription: 'MANUAL ENTRY',
        quantity: 1,
        unitPrice: 0,
        printedMrp: null,
        billedAmount: 0,
        sourceDocument: 'Manual Entry',
        needsManualVerification: false,
      };
      return { ...prev, lineItems: [...prev.lineItems, newItem] };
    });
  };

  const parseNumOrNull = (val: string): number | null => {
    if (val.trim() === '') return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  };

  const handleSave = async (andAudit: boolean) => {
    await saveEditedBill(activeAudit.id, draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
    if (andAudit) {
      await runForensicAudit(activeAudit.id);
      setPage('results');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F2544]">
            Verify &amp; Edit Extracted Billing Data
          </h2>
          <p className="text-xs text-slate-600">
            Correct any unclear OCR values before running the AI Forensic Audit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F2544] bg-slate-100 rounded-lg hover:bg-slate-200"
          >
            <Save className="w-4 h-4" />
            <span>Save Changes</span>
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
          >
            <Scale className="w-4 h-4" />
            <span>Save &amp; Run Forensic Audit</span>
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs font-medium text-teal-900">
          Changes saved to your audit record.
        </div>
      )}

      {/* Patient & Billing Totals Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="font-display text-sm font-bold text-[#0F2544]">Patient Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Patient Name</label>
              <input
                type="text"
                value={draft.patientInfo.patientName}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    patientInfo: { ...draft.patientInfo, patientName: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Patient ID</label>
              <input
                type="text"
                value={draft.patientInfo.patientId}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    patientInfo: { ...draft.patientInfo, patientId: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Admission Date</label>
              <input
                type="text"
                value={draft.patientInfo.admissionDate}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    patientInfo: { ...draft.patientInfo, admissionDate: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Discharge Date</label>
              <input
                type="text"
                value={draft.patientInfo.dischargeDate}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    patientInfo: { ...draft.patientInfo, dischargeDate: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-500 mb-1">Hospital Name</label>
              <input
                type="text"
                value={draft.patientInfo.hospitalName}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    patientInfo: { ...draft.patientInfo, hospitalName: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="font-display text-sm font-bold text-[#0F2544]">
            Bill Totals &amp; Package Terms
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Bill Number</label>
              <input
                type="text"
                value={draft.billingInfo.billNumber}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    billingInfo: { ...draft.billingInfo, billNumber: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Agreed Room Rate (₹)</label>
              <input
                type="number"
                value={draft.billingInfo.agreedDailyRoomTariff ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    billingInfo: {
                      ...draft.billingInfo,
                      agreedDailyRoomTariff: parseNumOrNull(e.target.value),
                    },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Total Bill (₹)</label>
              <input
                type="number"
                value={draft.billingInfo.totalBillAmount ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    billingInfo: {
                      ...draft.billingInfo,
                      totalBillAmount: parseNumOrNull(e.target.value),
                    },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Discounts (₹)</label>
              <input
                type="number"
                value={draft.billingInfo.discounts ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    billingInfo: {
                      ...draft.billingInfo,
                      discounts: parseNumOrNull(e.target.value),
                    },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Insurance Adj. (₹)</label>
              <input
                type="number"
                value={draft.billingInfo.insuranceAdjustments ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    billingInfo: {
                      ...draft.billingInfo,
                      insuranceAdjustments: parseNumOrNull(e.target.value),
                    },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Final Payable (₹)</label>
              <input
                type="number"
                value={draft.billingInfo.finalPayableAmount ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    billingInfo: {
                      ...draft.billingInfo,
                      finalPayableAmount: parseNumOrNull(e.target.value),
                    },
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Editable Line Items Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[#0F2544]">
            Editable Line Items ({draft.lineItems.length})
          </h3>
          <button
            type="button"
            onClick={addLineItem}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2544] rounded-lg hover:bg-[#173663]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Line Item</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 min-w-[220px]">Description</th>
                <th className="py-2.5 px-3 w-20 text-right">Qty</th>
                <th className="py-2.5 px-3 w-28 text-right">Unit Rate (₹)</th>
                <th className="py-2.5 px-3 w-28 text-right">Printed MRP (₹)</th>
                <th className="py-2.5 px-3 w-28 text-right">Billed (₹)</th>
                <th className="py-2.5 px-3 text-center">Verify</th>
                <th className="py-2.5 px-3 text-right">Del</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {draft.lineItems.map((item, idx) => (
                <tr key={item.id}>
                  <td className="p-2">
                    <input
                      type="text"
                      value={item.date}
                      onChange={(e) => updateItem(idx, { date: e.target.value })}
                      className="w-24 px-2 py-1.5 border border-slate-300 rounded font-mono"
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={item.category}
                      onChange={(e) =>
                        updateItem(idx, { category: e.target.value as LineItemCategory })
                      }
                      className="px-2 py-1.5 border border-slate-300 rounded bg-white"
                    >
                      {LINE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => updateItem(idx, { description: e.target.value })}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={item.quantity ?? ''}
                      onChange={(e) => updateItem(idx, { quantity: parseNumOrNull(e.target.value) })}
                      className="w-16 px-2 py-1.5 border border-slate-300 rounded text-right font-mono"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={item.unitPrice ?? ''}
                      onChange={(e) => updateItem(idx, { unitPrice: parseNumOrNull(e.target.value) })}
                      className="w-24 px-2 py-1.5 border border-slate-300 rounded text-right font-mono"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={item.printedMrp ?? ''}
                      onChange={(e) =>
                        updateItem(idx, { printedMrp: parseNumOrNull(e.target.value) })
                      }
                      className="w-24 px-2 py-1.5 border border-slate-300 rounded text-right font-mono"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={item.billedAmount ?? ''}
                      onChange={(e) =>
                        updateItem(idx, { billedAmount: parseNumOrNull(e.target.value) })
                      }
                      className="w-24 px-2 py-1.5 border border-slate-300 rounded text-right font-mono font-semibold"
                    />
                  </td>
                  <td className="p-2 text-center">
                    <input
                      type="checkbox"
                      checked={item.needsManualVerification}
                      onChange={(e) =>
                        updateItem(idx, { needsManualVerification: e.target.checked })
                      }
                      title="Needs Manual Verification"
                    />
                  </td>
                  <td className="p-2 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          lineItems: draft.lineItems.filter((_, i) => i !== idx),
                        })
                      }
                      className="p-1 text-slate-400 hover:text-red-600"
                      aria-label="Delete row"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
