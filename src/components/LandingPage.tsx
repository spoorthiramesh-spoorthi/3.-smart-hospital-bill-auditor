import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileSearch,
  Lock,
  ReceiptIndianRupee,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';

const FAQS = [
  {
    q: 'Does this tool accuse my hospital of fraud?',
    a: 'No. We provide a preliminary forensic billing review highlighting arithmetic mismatches, repeated entries, MRP discrepancies, and package overlaps for clarification. We never label any healthcare provider fraudulent without verified proof.',
  },
  {
    q: 'Which hospital bill documents can I upload?',
    a: 'You can upload multi-page PDFs or JPG/JPEG/PNG photos of Final Hospital Bills, Detailed Itemised Bills, Pharmacy Bills, Laboratory Reports, Insurance Settlement Statements, Package Brochures, and Prescriptions.',
  },
  {
    q: 'How are medicine prices verified in India?',
    a: 'We cross-check extracted medicines and implants (such as coronary stents) against printed MRP and official NPPA (National Pharmaceutical Pricing Authority) DPCO ceiling prices. When a verified ceiling price is unavailable, we state that manual verification is required rather than guessing.',
  },
  {
    q: 'Is my family medical and billing data kept private?',
    a: 'Yes. Documents are stored strictly per authenticated user account, Gemini API calls run exclusively on our secure server with zero-retention stateless mode (store: false), and your bills are never used for AI model training without explicit opt-in.',
  },
  {
    q: 'Can senior citizens and families easily use the audit report?',
    a: 'Yes. Every finding is explained in plain everyday English with exact Indian Rupee (₹) calculations, colour-and-icon severity indicators (Green, Yellow, Orange, Red), and ready-to-print formal clarification letters.',
  },
];

export const LandingPage: React.FC = () => {
  const { setPage, user } = useApp();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [dossierImgFailed, setDossierImgFailed] = useState(false);

  const handleStartAudit = () => {
    setPage(user ? 'upload' : 'register');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => setPage('landing')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600"
          >
            <BrandLogo size={32} />
            <span className="font-display text-lg font-bold tracking-tight text-[#0F2544] whitespace-nowrap shrink-0">
              BillBuster India
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-[#0F2544] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#features" className="hover:text-[#0F2544] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Audit Modules
            </a>
            <a href="#privacy" className="hover:text-[#0F2544] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Privacy
            </a>
            <a href="#faq" className="hover:text-[#0F2544] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setPage(user ? 'dashboard' : 'login')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2544] rounded-lg hover:bg-[#173663] transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Dashboard' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-6 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-teal-700 mb-3">
                Hospital Bill Forensic Auditor & Overcharge Buster
              </p>
              <h1
                className="font-display font-bold tracking-tight text-[#0F2544] leading-[1.12] mb-5"
                style={{ fontSize: 'clamp(2.15rem, 3.8vw, 3.4rem)', textWrap: 'balance' }}
              >
                Are You Paying More Than You Should for Your Hospital Treatment?
              </h1>
              <p className="text-lg text-slate-600 leading-relaxed max-w-xl mb-3">
                Upload your hospital bill. Let AI investigate every charge.
              </p>
              <p className="text-sm font-medium text-slate-500 mb-8">
                Don&apos;t Just Pay Your Hospital Bill. Audit It. — Built for Indian Hospitals &amp; INR (₹) Billing.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleStartAudit}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-base font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0 shadow-sm"
                >
                  <span>START FREE BILL AUDIT</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPage(user ? 'upload' : 'login')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-[#0F2544] bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  Try Sample Bill Audit
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[300px] relative">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_hospital_audit_1797493703202.jpg"
                    alt="Indian family member and healthcare billing advisor reviewing hospital invoice charges"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-gradient-to-br from-[#0F2544] to-teal-800 text-white text-center">
                    <BrandLogo size={56} className="mb-4" />
                    <p className="font-display text-xl font-bold">Hospital Bill Forensic Auditor</p>
                    <p className="text-sm text-teal-100 mt-1">Line-by-Line INR Billing Investigation</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 3 Main Benefits Strip (below hero split) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-14 pt-10 border-t border-slate-200">
            <div className="p-6 rounded-xl border border-slate-200 bg-slate-50">
              <div className="w-10 h-10 rounded-lg bg-[#0F2544] text-white flex items-center justify-center mb-4">
                <FileSearch className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#0F2544] mb-2">
                1. Detect Duplicate Charges
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Spots identical medicines billed across ward and pharmacy slips, same-day repeated blood tests, and double equipment entries.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-slate-200 bg-slate-50">
              <div className="w-10 h-10 rounded-lg bg-teal-600 text-white flex items-center justify-center mb-4">
                <ReceiptIndianRupee className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#0F2544] mb-2">
                2. Identify Potential Overpricing
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Compares medicine rates against printed MRP and official NPPA DPCO ceiling notifications, and checks room rent tariffs against stay nights.
              </p>
            </div>

            <div className="p-6 rounded-xl border border-slate-200 bg-slate-50">
              <div className="w-10 h-10 rounded-lg bg-amber-600 text-white flex items-center justify-center mb-4">
                <Scale className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#0F2544] mb-2">
                3. Discover Billing Errors
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Recalculates quantity × unit price, subtotals, discounts, GST applicability, package inclusions, and insurance TPA deductions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl mb-12">
            <h2 className="font-display text-3xl font-bold text-[#0F2544] mb-3">
              How It Works in Four Clear Steps
            </h2>
            <p className="text-slate-600">
              Designed so any patient or senior citizen can audit an entire inpatient hospital dossier in minutes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                num: '01. Upload Documents',
                desc: 'Drag and drop PDFs or clear photos of your final bill, itemised slip, pharmacy receipts, lab reports, and insurance sheet.',
              },
              {
                num: '02. Verify OCR Details',
                desc: 'Gemini AI reads every entry without guessing unclear fields. Review and edit any line item in a clean table before auditing.',
              },
              {
                num: '03. Run 9-Module Audit',
                desc: 'Automated math checks, duplicate detection, NPPA medicine lookup, package inclusion audit, and non-overlapping ₹ calculation.',
              },
              {
                num: '04. Act With Evidence',
                desc: 'Download your formal Forensic PDF Report or generate a polite, evidence-backed complaint letter for the hospital or insurer.',
              },
            ].map((step) => (
              <div key={step.num} className="bg-white p-6 rounded-xl border border-slate-200">
                <h3 className="font-display text-base font-bold text-[#0F2544] mb-2">{step.num}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features & Why Auditing Matters */}
      <section id="features" className="py-16 lg:py-20 bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3]">
              {!dossierImgFailed ? (
                <img
                  src="/src/assets/images/medical_bill_verification_1797493703575.jpg"
                  alt="Organised Indian medical billing dossier, pharmacy prescription and magnifying glass"
                  referrerPolicy="no-referrer"
                  onError={() => setDossierImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 text-slate-500 text-sm">
                  Forensic Medical Billing Verification
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <h2 className="font-display text-3xl font-bold text-[#0F2544] mb-4">
              Why Hospital Bill Auditing Matters
            </h2>
            <p className="text-slate-600 leading-relaxed mb-6">
              Medical emergencies leave families exhausted and rushed at discharge. Complex itemised bills combine ward transfers, OT consumables, pharmacy strips, and TPA deductions—making arithmetic mistakes, double entries, and above-MRP billing easy to miss.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                'NPPA & CDSCO Medicine Price Verification',
                'Room Rent Days vs Admission Nights Audit',
                'Package Inclusion vs Separate Charge Check',
                'Non-Overlapping Overcharge Calculator (INR)',
                'Hospital-to-Hospital Bill Comparison',
                'BillBuster AI Plain-Language Q&A Assistant',
              ].map((feat) => (
                <div key={feat} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Privacy and Security */}
      <section id="privacy" className="py-16 bg-[#0F2544] text-white">
        <div className="mx-auto max-w-7xl px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 text-teal-300 text-sm font-medium mb-3">
              <Lock className="w-4 h-4" />
              <span>Privacy &amp; Patient Data Safeguards</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mb-3">
              Built for Sensitive Medical &amp; Financial Records
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl">
              Your documents are strictly isolated to your authenticated session. Gemini AI requests execute exclusively server-side with zero-retention stateless mode, API keys never reach the browser, and you can permanently purge any uploaded bill at any time.
            </p>
          </div>
          <div className="lg:col-span-4 flex lg:justify-end">
            <button
              type="button"
              onClick={handleStartAudit}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#0F2544] bg-teal-300 rounded-lg hover:bg-teal-200 transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-5 h-5" />
              <span>Start Secure Audit</span>
            </button>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16 lg:py-20 bg-slate-50">
        <div className="mx-auto max-w-4xl px-6">
          <h2 className="font-display text-3xl font-bold text-[#0F2544] mb-8 text-center">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 px-6 py-4 text-left font-display font-semibold text-[#0F2544] hover:bg-slate-50"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="mx-auto max-w-7xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={24} />
            <span className="font-semibold text-[#0F2544]">
              Hospital Bill Forensic Auditor &amp; Overcharge Buster
            </span>
          </div>
          <p className="text-center font-medium text-slate-600">
            EVERY RUPEE MATTERS. EVERY BILL DESERVES AN AUDIT.
          </p>
        </div>
      </footer>
    </div>
  );
};
