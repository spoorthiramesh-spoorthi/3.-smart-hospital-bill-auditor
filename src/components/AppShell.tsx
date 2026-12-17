import React, { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Calculator,
  Edit3,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GitCompare,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Pill,
  Scale,
  Shield,
  UploadCloud,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppPage } from '../types/audit';
import { BrandLogo } from './BrandLogo';

interface NavGroup {
  label: string;
  items: Array<{
    id: AppPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'upload', label: 'Upload Hospital Bill', icon: UploadCloud },
      { id: 'history', label: 'Audit History', icon: History },
    ],
  },
  {
    label: 'Bill Investigation',
    items: [
      { id: 'preview', label: 'Document Preview', icon: Eye },
      { id: 'extracted', label: 'Extracted Details', icon: FileSpreadsheet },
      { id: 'edit', label: 'Edit Billing Details', icon: Edit3 },
      { id: 'audit-runner', label: 'AI Forensic Audit', icon: Scale },
      { id: 'results', label: 'Audit Results', icon: FileCheck2 },
      { id: 'calculator', label: 'Overcharge Calculator', icon: Calculator },
    ],
  },
  {
    label: 'Tools & Advocacy',
    items: [
      { id: 'medicines', label: 'Medicine Price Checker', icon: Pill },
      { id: 'compare', label: 'Hospital Bill Comparison', icon: GitCompare },
      { id: 'complaint', label: 'Complaint Letter', icon: FileText },
      { id: 'assistant', label: 'BillBuster AI', icon: Bot },
      { id: 'reports', label: 'PDF Report Centre', icon: FileCheck2 },
    ],
  },
  {
    label: 'Account',
    items: [
      { id: 'profile', label: 'User Profile', icon: User },
      { id: 'settings', label: 'Privacy & Settings', icon: Shield },
    ],
  },
];

const PAGE_TITLES: Record<AppPage, string> = {
  landing: 'Home',
  login: 'Sign In',
  register: 'Register',
  'forgot-password': 'Forgot Password',
  dashboard: 'User Dashboard',
  upload: 'Upload Hospital Bill',
  preview: 'Document Preview',
  extracted: 'Extracted Billing Information',
  edit: 'Edit Billing Details',
  'audit-runner': 'AI Forensic Audit Engine',
  results: 'Forensic Audit Results',
  calculator: 'Overcharge Calculator',
  medicines: 'Medicine Price Checker (NPPA / CDSCO)',
  compare: 'Hospital Bill Comparison',
  complaint: 'AI Complaint Letter Generator',
  assistant: 'BillBuster AI Assistant',
  reports: 'PDF Report Centre',
  history: 'Audit History',
  profile: 'User Profile',
  settings: 'Privacy, Security & Regulatory Settings',
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    page,
    setPage,
    audits,
    activeAuditId,
    setActiveAuditId,
    logout,
    busyMessage,
    errorBanner,
    clearError,
  } = useApp();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleNav = (id: AppPage) => {
    setPage(id);
    setMobileNavOpen(false);
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0F2544] text-slate-100">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-2.5 text-left"
        >
          <BrandLogo size={32} />
          <div className="min-w-0">
            <span className="block font-display text-sm font-bold text-white truncate">
              BillBuster India
            </span>
            <span className="block text-[11px] text-teal-300 truncate">
              Forensic Bill Auditor
            </span>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 text-slate-300 hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-xs font-medium text-slate-400">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left whitespace-nowrap ${
                      active
                        ? 'bg-teal-600 text-white'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="p-4 border-t border-white/10">
        <div className="mb-3 px-2">
          <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
          <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 bg-white/10 hover:bg-white/15 rounded-lg transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 no-print">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <p className="text-xs text-slate-500 truncate">
                  Audit Workspace <span aria-hidden="true">/</span> {PAGE_TITLES[page]}
                </p>
                <h1 className="font-display text-lg font-bold text-[#0F2544] truncate">
                  {PAGE_TITLES[page]}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {audits.length > 0 && (
                <select
                  aria-label="Select active hospital bill"
                  value={activeAuditId || ''}
                  onChange={(e) => setActiveAuditId(e.target.value)}
                  className="hidden sm:block max-w-[230px] px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {audits.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => setPage('upload')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0"
              >
                <UploadCloud className="w-4 h-4" />
                <span>New Audit</span>
              </button>
            </div>
          </div>
        </header>

        {/* Global Busy & Error Notices */}
        {busyMessage && (
          <div className="bg-[#0F2544] text-white px-6 py-2.5 flex items-center gap-3 text-sm no-print">
            <Loader2 className="w-4 h-4 animate-spin text-teal-300 shrink-0" />
            <span>{busyMessage}</span>
          </div>
        )}

        {errorBanner && (
          <div className="mx-4 sm:mx-8 mt-4 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start justify-between gap-3 text-sm text-red-800 no-print">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={clearError}
              className="text-xs font-semibold text-red-700 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Viewport Container */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
