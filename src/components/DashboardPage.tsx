import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Calculator,
  CopyCheck,
  FileCheck2,
  FileSpreadsheet,
  IndianRupee,
  Scale,
  UploadCloud,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatInr } from '../utils/formatters';

export const DashboardPage: React.FC = () => {
  const { user, audits, setPage, setActiveAuditId, loadSampleBill } = useApp();

  const auditedRecords = audits.filter((a) => a.report !== null);
  const totalBillsAudited = auditedRecords.length;
  const totalExpensesAnalysed = auditedRecords.reduce(
    (sum, a) => sum + (a.report?.overchargeSummary.originalHospitalBill ?? 0),
    0
  );
  const totalDisputedCharges = auditedRecords.reduce(
    (sum, a) => sum + (a.report?.overchargeSummary.totalPotentialDisputedAmount ?? 0),
    0
  );
  const totalArithmeticErrors = auditedRecords.reduce(
    (sum, a) => sum + (a.report?.overchargeSummary.confirmedArithmeticErrors ?? 0),
    0
  );
  const totalDuplicateCount = auditedRecords.reduce(
    (sum, a) =>
      sum +
      (a.report?.findings.filter((f) => f.discrepancyType === 'POTENTIAL_DUPLICATE').length ?? 0),
    0
  );
  const reportsGenerated = auditedRecords.length;

  const chartData = auditedRecords.slice(0, 6).map((a) => ({
    name: a.extractedData?.patientInfo.hospitalName?.slice(0, 18) || a.title.slice(0, 18),
    originalBill: a.report?.overchargeSummary.originalHospitalBill ?? 0,
    disputedAmount: a.report?.overchargeSummary.totalPotentialDisputedAmount ?? 0,
  }));

  const handleQuickSample = async () => {
    await loadSampleBill('sample-metro-multi-error');
    setPage('extracted');
  };

  return (
    <div className="space-y-8">
      {/* Welcome & Primary CTA Banner */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div>
          <p className="text-sm font-medium text-teal-700 mb-1">
            Welcome back, {user?.name}
          </p>
          <h2 className="font-display text-2xl font-bold text-[#0F2544] mb-2">
            Hospital Bill Forensic Audit Command Centre
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            Upload itemised hospital bills, pharmacy slips, and insurance settlement sheets to inspect every rupee for duplicates, MRP violations, and calculation errors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setPage('upload')}
            className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-bold text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <UploadCloud className="w-5 h-5" />
            <span>UPLOAD NEW HOSPITAL BILL</span>
          </button>
          <button
            type="button"
            onClick={handleQuickSample}
            className="inline-flex items-center gap-2 px-4 py-3.5 text-sm font-semibold text-[#0F2544] bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Load Sample Bill</span>
          </button>
        </div>
      </section>

      {/* 6 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">Total Bills Audited</span>
            <FileCheck2 className="w-4 h-4 text-[#0F2544]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#0F2544] tabular-nums">
            {totalBillsAudited}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {audits.length} total bill case(s) uploaded
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">
              Total Hospital Expenses Analysed
            </span>
            <IndianRupee className="w-4 h-4 text-teal-600" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#0F2544] tabular-nums">
            {formatInr(totalExpensesAnalysed)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Across all audited Indian hospitals</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">
              Potential Disputed Charges
            </span>
            <Scale className="w-4 h-4 text-orange-600" />
          </div>
          <p className="font-mono text-2xl font-bold text-orange-700 tabular-nums">
            {formatInr(totalDisputedCharges)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Non-overlapping disputed total</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">
              Confirmed Arithmetic Errors
            </span>
            <Calculator className="w-4 h-4 text-red-600" />
          </div>
          <p className="font-mono text-2xl font-bold text-red-700 tabular-nums">
            {formatInr(totalArithmeticErrors)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Qty × Rate, subtotal &amp; payable errors</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">
              Duplicate Entries Detected
            </span>
            <CopyCheck className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#0F2544] tabular-nums">
            {totalDuplicateCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Repeated medicines, labs &amp; services</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">Reports Generated</span>
            <FileSpreadsheet className="w-4 h-4 text-teal-600" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#0F2544] tabular-nums">
            {reportsGenerated}
          </p>
          <p className="text-xs text-slate-500 mt-1">Ready for PDF export &amp; grievance filing</p>
        </div>
      </section>

      {/* Chart + Recent Audit History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-bold text-[#0F2544] mb-1">
            Bill Total vs Disputed Amount (INR)
          </h3>
          <p className="text-xs text-slate-500 mb-5">
            Comparison across your recent audited bills
          </p>
          {chartData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val) => formatInr(Number(val ?? 0))}
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  />
                  <Bar dataKey="originalBill" name="Original Bill" fill="#0F2544" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="disputedAmount" name="Disputed Amount" fill="#EA580C" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-lg p-6">
              <p className="text-sm font-medium text-slate-700 mb-2">
                No completed audits to chart yet
              </p>
              <p className="text-xs text-slate-500 mb-4">
                Upload a hospital bill or load a sample scenario to view financial breakdowns.
              </p>
              <button
                type="button"
                onClick={handleQuickSample}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
              >
                Try Sample Bill Now
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F2544]">
                Recent Audit History
              </h3>
              <p className="text-xs text-slate-500">
                Reopen any bill to inspect findings, edit OCR fields, or download reports
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPage('history')}
              className="text-xs font-semibold text-teal-700 hover:underline whitespace-nowrap"
            >
              View All
            </button>
          </div>

          {audits.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-lg">
              <p className="text-sm font-medium text-slate-700 mb-2">
                Your audit vault is currently empty
              </p>
              <p className="text-xs text-slate-500 mb-4">
                Start by uploading a hospital bill PDF/image or testing one of our Indian hospital scenarios.
              </p>
              <button
                type="button"
                onClick={() => setPage('upload')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2544] rounded-lg hover:bg-[#173663]"
              >
                <span>Upload First Bill</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-4">Bill / Hospital</th>
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4 text-right">Bill Amount</th>
                    <th className="py-2.5 pr-4 text-right">Disputed</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {audits.slice(0, 6).map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-900 truncate max-w-[220px]">
                          {a.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {a.status} · {a.documents.length} doc(s)
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateShort(a.createdAt)}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-slate-900">
                        {a.report
                          ? formatInr(a.report.overchargeSummary.originalHospitalBill)
                          : a.extractedData?.billingInfo.totalBillAmount
                          ? formatInr(a.extractedData.billingInfo.totalBillAmount)
                          : 'Pending'}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs font-semibold tabular-nums text-orange-700">
                        {a.report
                          ? formatInr(a.report.overchargeSummary.totalPotentialDisputedAmount)
                          : '—'}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAuditId(a.id);
                            if (a.report) setPage('results');
                            else if (a.extractedData) setPage('extracted');
                            else setPage('preview');
                          }}
                          className="text-xs font-semibold text-teal-700 hover:underline whitespace-nowrap"
                        >
                          {a.report ? 'Open Report' : a.extractedData ? 'Inspect OCR' : 'Extract'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
