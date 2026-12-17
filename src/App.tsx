import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/AppShell';
import {
  AuditResultsPage,
  ForensicAuditRunnerPage,
  OverchargeCalculatorPage,
} from './components/AuditAndResultsPages';
import { AuthPages } from './components/AuthPages';
import { DashboardPage } from './components/DashboardPage';
import {
  EditBillingDetailsPage,
  ExtractedDetailsPage,
} from './components/ExtractionAndEditPages';
import { LandingPage } from './components/LandingPage';
import {
  AuditHistoryPage,
  PdfReportCentrePage,
  PrivacySettingsPage,
  UserProfilePage,
} from './components/ReportsHistoryAccountPages';
import {
  BillBusterAiPage,
  BillComparisonPage,
  ComplaintLetterPage,
  MedicinePriceCheckerPage,
} from './components/ToolsPages';
import {
  DocumentPreviewPage,
  UploadBillPage,
} from './components/UploadAndPreviewPages';

const AppRouter: React.FC = () => {
  const { user, page } = useApp();

  if (page === 'landing') {
    return <LandingPage />;
  }

  if (page === 'login' || page === 'register' || page === 'forgot-password') {
    return <AuthPages />;
  }

  if (!user) {
    return <AuthPages />;
  }

  const renderWorkspacePage = () => {
    switch (page) {
      case 'dashboard':
        return <DashboardPage />;
      case 'upload':
        return <UploadBillPage />;
      case 'preview':
        return <DocumentPreviewPage />;
      case 'extracted':
        return <ExtractedDetailsPage />;
      case 'edit':
        return <EditBillingDetailsPage />;
      case 'audit-runner':
        return <ForensicAuditRunnerPage />;
      case 'results':
        return <AuditResultsPage />;
      case 'calculator':
        return <OverchargeCalculatorPage />;
      case 'medicines':
        return <MedicinePriceCheckerPage />;
      case 'compare':
        return <BillComparisonPage />;
      case 'complaint':
        return <ComplaintLetterPage />;
      case 'assistant':
        return <BillBusterAiPage />;
      case 'reports':
        return <PdfReportCentrePage />;
      case 'history':
        return <AuditHistoryPage />;
      case 'profile':
        return <UserProfilePage />;
      case 'settings':
        return <PrivacySettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return <AppShell>{renderWorkspacePage()}</AppShell>;
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
