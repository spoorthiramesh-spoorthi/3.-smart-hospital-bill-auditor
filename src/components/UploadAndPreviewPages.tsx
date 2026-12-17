import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  RotateCw,
  ScanText,
  Trash2,
  UploadCloud,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SAMPLE_BILL_PRESETS } from '../data/sampleBills';
import { DocumentCategory } from '../types/audit';
import { formatBytes, formatDateShort } from '../utils/formatters';

const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'Final Hospital Bill',
  'Detailed Itemised Bill',
  'Pharmacy Bill',
  'Laboratory Reports',
  'Insurance Settlement Statement',
  'Hospital Package Details',
  'Medicine Prescriptions',
];

const ACCEPTED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']);
const MAX_FILE_BYTES = 15 * 1024 * 1024;

interface QueuedFile {
  file: File;
  category: DocumentCategory;
}

export const UploadBillPage: React.FC = () => {
  const { uploadDocuments, runExtraction, loadSampleBill, setPage } = useApp();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [queued, setQueued] = useState<QueuedFile[]>([]);
  const [auditTitle, setAuditTitle] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);

  const addFiles = (filesList: FileList | null) => {
    if (!filesList) return;
    setValidationError(null);
    const additions: QueuedFile[] = [];
    for (const file of Array.from(filesList)) {
      if (!ACCEPTED_TYPES.has(file.type.toLowerCase())) {
        setValidationError(
          `Skipped "${file.name}": Only PDF, JPG, JPEG, and PNG documents are supported.`
        );
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setValidationError(
          `Skipped "${file.name}": Exceeds maximum 15 MB per-file limit.`
        );
        continue;
      }
      const lower = file.name.toLowerCase();
      let defaultCat: DocumentCategory = 'Final Hospital Bill';
      if (lower.includes('pharm') || lower.includes('med')) defaultCat = 'Pharmacy Bill';
      else if (lower.includes('lab') || lower.includes('test')) defaultCat = 'Laboratory Reports';
      else if (lower.includes('insur') || lower.includes('tpa')) defaultCat = 'Insurance Settlement Statement';
      else if (lower.includes('pack')) defaultCat = 'Hospital Package Details';
      else if (lower.includes('item')) defaultCat = 'Detailed Itemised Bill';
      additions.push({ file, category: defaultCat });
    }
    setQueued((prev) => [...prev, ...additions].slice(0, 10));
  };

  const handleUploadAndExtract = async (autoExtract: boolean) => {
    if (queued.length === 0) {
      setValidationError('Please add at least one hospital bill PDF or image.');
      return;
    }
    setUploading(true);
    setProgress(25);
    try {
      const timer = setInterval(() => {
        setProgress((p) => (p < 85 ? p + 12 : p));
      }, 250);

      const created = await uploadDocuments(
        queued.map((q) => q.file),
        queued.map((q) => q.category),
        auditTitle.trim() || queued[0].file.name.replace(/\.[^.]+$/, '')
      );
      clearInterval(timer);
      setProgress(100);

      if (autoExtract) {
        await runExtraction(created.id);
        setPage('extracted');
      } else {
        setPage('preview');
      }
    } catch {
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const handleSamplePreset = async (sampleId: string) => {
    await loadSampleBill(sampleId);
    setPage('extracted');
  };

  return (
    <div className="space-y-8">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="max-w-2xl mb-6">
          <h2 className="font-display text-xl font-bold text-[#0F2544] mb-1.5">
            Upload Hospital Billing Dossier
          </h2>
          <p className="text-sm text-slate-600">
            Combine multiple documents into one forensic audit: final bill, itemised breakup, pharmacy receipts, lab reports, package sheet, and TPA settlement statement (PDF, JPG, JPEG, PNG — max 15 MB each).
          </p>
        </div>

        <div className="mb-5">
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Audit Case Title (Optional)
          </label>
          <input
            type="text"
            value={auditTitle}
            onChange={(e) => setAuditTitle(e.target.value)}
            placeholder="e.g. Father's Cardiology Admission — Nov 2026"
            className="w-full max-w-lg px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        {/* Drag & Drop Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
          }}
          className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
            dragOver
              ? 'border-teal-600 bg-teal-50/50'
              : 'border-slate-300 bg-slate-50 hover:border-teal-500'
          }`}
        >
          <UploadCloud className="w-10 h-10 text-teal-600 mx-auto mb-3" />
          <p className="font-display text-base font-bold text-[#0F2544] mb-1">
            Drag &amp; drop hospital bills here, or click to browse
          </p>
          <p className="text-xs text-slate-500">
            Supports multi-page PDFs and high-resolution JPG / JPEG / PNG scans (up to 10 documents)
          </p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={(e) => addFiles(e.target.files)}
            className="hidden"
          />
        </div>

        {validationError && (
          <p className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
            {validationError}
          </p>
        )}

        {queued.length > 0 && (
          <div className="mt-6 space-y-3">
            <h3 className="text-sm font-semibold text-[#0F2544]">
              Queued Documents ({queued.length})
            </h3>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {queued.map((item, idx) => (
                <div
                  key={`${item.file.name}-${idx}`}
                  className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.file.type === 'application/pdf' ? (
                      <FileText className="w-5 h-5 text-red-600 shrink-0" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-teal-600 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {item.file.name}
                      </p>
                      <p className="text-xs text-slate-500 font-mono">
                        {formatBytes(item.file.size)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <select
                      value={item.category}
                      onChange={(e) => {
                        const val = e.target.value as DocumentCategory;
                        setQueued((prev) =>
                          prev.map((q, i) => (i === idx ? { ...q, category: val } : q))
                        );
                      }}
                      className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg text-slate-700"
                    >
                      {DOCUMENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setQueued((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                      aria-label="Remove file"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {uploading && (
              <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-teal-600 h-2 transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => handleUploadAndExtract(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 disabled:opacity-60"
              >
                <ScanText className="w-4 h-4" />
                <span>Upload &amp; Extract with Gemini AI</span>
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => handleUploadAndExtract(false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0F2544] bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-60"
              >
                <Eye className="w-4 h-4" />
                <span>Upload &amp; Preview First</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Test Scenarios Section */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex items-center gap-2.5 mb-2">
          <FlaskConical className="w-5 h-5 text-teal-600" />
          <h3 className="font-display text-lg font-bold text-[#0F2544]">
            Test Scenarios: Sample Indian Hospital Bills
          </h3>
        </div>
        <p className="text-sm text-slate-600 mb-6">
          Validate every forensic module immediately using realistic multi-error Indian hospital bills (duplicate medicines, room rent day mismatch, MRP exceedance, subtotal errors, package overlaps, and low-quality scans).
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {SAMPLE_BILL_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="border border-slate-200 rounded-xl p-5 flex flex-col justify-between bg-slate-50"
            >
              <div>
                <p className="text-xs font-medium text-teal-700 mb-1">
                  {preset.hospitalLocation}
                </p>
                <h4 className="font-display text-base font-bold text-[#0F2544] mb-2">
                  {preset.name}
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed mb-3">
                  {preset.scenarioSummary}
                </p>
                <p className="text-xs text-slate-500 mb-4">
                  Tests: {preset.tags.join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSamplePreset(preset.id)}
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#0F2544] rounded-lg hover:bg-[#173663] transition-colors"
              >
                Load &amp; Inspect This Sample Bill
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const DocumentPreviewPage: React.FC = () => {
  const { activeAudit, runExtraction, deleteDocument, fetchDocumentBlobUrl, setPage } = useApp();
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [sampleText, setSampleText] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(100);
  const [rotation, setRotation] = useState<number>(0);

  const docs = activeAudit?.documents ?? [];
  const activeDoc = docs.find((d) => d.id === selectedDocId) ?? docs[0] ?? null;

  useEffect(() => {
    let cancelled = false;
    let currentUrl: string | null = null;

    async function loadPreview() {
      if (!activeAudit || !activeDoc) {
        setBlobUrl(null);
        setSampleText(null);
        return;
      }
      if (activeDoc.isSample) {
        setBlobUrl(null);
        setSampleText(activeDoc.samplePreviewText || 'Sample Hospital Bill Text');
        return;
      }
      try {
        const url = await fetchDocumentBlobUrl(activeAudit.id, activeDoc.id);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        currentUrl = url;
        setSampleText(null);
        setBlobUrl(url);
      } catch {
        setBlobUrl(null);
      }
    }

    loadPreview();
    return () => {
      cancelled = true;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [activeAudit, activeDoc, fetchDocumentBlobUrl]);

  if (!activeAudit || docs.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="font-display text-lg font-bold text-[#0F2544] mb-2">
          No Document Selected for Preview
        </p>
        <p className="text-sm text-slate-600 mb-5">
          Upload a hospital bill or load a sample bill first to inspect documents.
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

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F2544]">{activeAudit.title}</h2>
          <p className="text-xs text-slate-500">
            {docs.length} document(s) attached · Uploaded {formatDateShort(activeAudit.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={async () => {
              await runExtraction(activeAudit.id);
              setPage('extracted');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700"
          >
            <ScanText className="w-4 h-4" />
            <span>
              {activeAudit.extractedData ? 'Re-Run Gemini OCR Extraction' : 'Extract Billing Data with AI'}
            </span>
          </button>
          {activeAudit.extractedData && (
            <button
              type="button"
              onClick={() => setPage('extracted')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F2544] bg-slate-100 rounded-lg hover:bg-slate-200"
            >
              <CheckCircle2 className="w-4 h-4 text-teal-600" />
              <span>View Extracted Data</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Document List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-2 h-fit">
          <h3 className="text-xs font-semibold text-slate-500 px-2 pb-1">
            Attached Documents
          </h3>
          {docs.map((doc) => {
            const isActive = activeDoc?.id === doc.id;
            return (
              <div
                key={doc.id}
                className={`p-3 rounded-lg border transition-colors flex items-start justify-between gap-2 ${
                  isActive
                    ? 'border-teal-600 bg-teal-50/40'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedDocId(doc.id)}
                  className="text-left min-w-0 flex-1"
                >
                  <p className="text-sm font-medium text-[#0F2544] truncate">
                    {doc.originalName}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {doc.category} · {formatBytes(doc.sizeBytes)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => deleteDocument(activeAudit.id, doc.id)}
                  className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                  title="Remove document"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Viewer */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-slate-700 truncate">
              {activeDoc?.originalName}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(50, z - 20))}
                className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono w-11 text-center">{zoom}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(200, z + 20))}
                className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50"
                title="Rotate 90°"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-6 min-h-[520px] max-h-[700px] overflow-auto bg-slate-100 flex items-center justify-center">
            {sampleText ? (
              <pre className="w-full bg-white border border-slate-200 rounded-lg p-6 font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                {sampleText}
              </pre>
            ) : blobUrl && activeDoc?.mimeType === 'application/pdf' ? (
              <iframe
                src={blobUrl}
                title={activeDoc.originalName}
                className="w-full h-[580px] rounded border border-slate-300 bg-white"
              />
            ) : blobUrl ? (
              <img
                src={blobUrl}
                alt={activeDoc?.originalName || 'Hospital document preview'}
                style={{
                  transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
                  transformOrigin: 'center center',
                }}
                className="max-w-full rounded shadow-sm transition-transform"
              />
            ) : (
              <p className="text-sm text-slate-500">Loading document preview...</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
