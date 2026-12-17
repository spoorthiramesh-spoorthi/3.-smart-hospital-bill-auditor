import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AppPage,
  AuditRecord,
  ExtractedBillData,
  MedicineVerificationResult,
  UserProfile,
} from '../types/audit';

interface AppContextValue {
  user: UserProfile | null;
  token: string | null;
  page: AppPage;
  setPage: (p: AppPage) => void;
  audits: AuditRecord[];
  activeAuditId: string | null;
  setActiveAuditId: (id: string | null) => void;
  activeAudit: AuditRecord | null;
  busyMessage: string | null;
  errorBanner: string | null;
  clearError: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, consent: boolean) => Promise<void>;
  logout: () => Promise<void>;
  refreshAudits: () => Promise<void>;
  uploadDocuments: (files: File[], categories: string[], title: string) => Promise<AuditRecord>;
  loadSampleBill: (sampleId: string) => Promise<AuditRecord>;
  runExtraction: (auditId: string) => Promise<AuditRecord>;
  saveEditedBill: (auditId: string, data: ExtractedBillData) => Promise<AuditRecord>;
  runForensicAudit: (auditId: string) => Promise<AuditRecord>;
  deleteAudit: (auditId: string) => Promise<void>;
  deleteDocument: (auditId: string, docId: string) => Promise<void>;
  verifyMedicine: (params: {
    medicineName: string;
    manufacturer?: string;
    billedUnitPrice?: number | null;
  }) => Promise<MedicineVerificationResult>;
  generateLetter: (params: {
    auditId: string;
    recipientType: string;
    senderName: string;
    senderPhone: string;
    senderEmail: string;
    customNotes?: string;
  }) => Promise<string>;
  sendChat: (auditId: string, message: string) => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  purgeAllData: () => Promise<void>;
  fetchDocumentBlobUrl: (auditId: string, docId: string) => Promise<string>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [page, setPageState] = useState<AppPage>('landing');
  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [activeAuditId, setActiveAuditId] = useState<string | null>(null);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const clearError = useCallback(() => setErrorBanner(null), []);

  const setPage = useCallback((nextPage: AppPage) => {
    setErrorBanner(null);
    setPageState(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}, overrideToken?: string): Promise<T> => {
      const activeToken = overrideToken ?? token;
      const headers = new Headers(options.headers);
      if (activeToken) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [token]
  );

  const refreshAudits = useCallback(
    async (overrideToken?: string) => {
      const data = await apiFetch<{ audits: AuditRecord[] }>('/api/audits', {}, overrideToken);
      setAudits(data.audits);
      if (data.audits.length > 0 && !activeAuditId) {
        setActiveAuditId(data.audits[0].id);
      }
    },
    [apiFetch, activeAuditId]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      setBusyMessage('Signing in securely...');
      setErrorBanner(null);
      try {
        const res = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setToken(res.token);
        setUser(res.user);
        await refreshAudits(res.token);
        setPage('dashboard');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Login failed.';
        setErrorBanner(msg);
        throw err;
      } finally {
        setBusyMessage(null);
      }
    },
    [apiFetch, refreshAudits, setPage]
  );

  const register = useCallback(
    async (name: string, email: string, password: string, consentDataProcessing: boolean) => {
      setBusyMessage('Creating encrypted account...');
      setErrorBanner(null);
      try {
        const res = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password, consentDataProcessing }),
        });
        setToken(res.token);
        setUser(res.user);
        setAudits([]);
        setActiveAuditId(null);
        setPage('dashboard');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Registration failed.';
        setErrorBanner(msg);
        throw err;
      } finally {
        setBusyMessage(null);
      }
    },
    [apiFetch, setPage]
  );

  const logout = useCallback(async () => {
    try {
      if (token) {
        await apiFetch('/api/auth/logout', { method: 'POST' });
      }
    } catch {
      // ignore
    } finally {
      setToken(null);
      setUser(null);
      setAudits([]);
      setActiveAuditId(null);
      setPage('landing');
    }
  }, [apiFetch, token, setPage]);

  const upsertAudit = useCallback((updated: AuditRecord) => {
    setAudits((prev) => {
      const exists = prev.some((a) => a.id === updated.id);
      if (exists) {
        return prev.map((a) => (a.id === updated.id ? updated : a));
      }
      return [updated, ...prev];
    });
    setActiveAuditId(updated.id);
  }, []);

  const uploadDocuments = useCallback(
    async (files: File[], categories: string[], title: string) => {
      setBusyMessage('Uploading hospital bill documents securely...');
      setErrorBanner(null);
      try {
        const formData = new FormData();
        files.forEach((f) => formData.append('files', f));
        formData.append('categories', JSON.stringify(categories));
        formData.append('title', title);

        const res = await apiFetch<{ audit: AuditRecord }>('/api/audits/upload', {
          method: 'POST',
          body: formData,
        });
        upsertAudit(res.audit);
        return res.audit;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Upload failed.';
        setErrorBanner(msg);
        throw err;
      } finally {
        setBusyMessage(null);
      }
    },
    [apiFetch, upsertAudit]
  );

  const loadSampleBill = useCallback(
    async (sampleId: string) => {
      setBusyMessage('Loading realistic hospital bill test case...');
      setErrorBanner(null);
      try {
        const res = await apiFetch<{ audit: AuditRecord }>('/api/audits/sample', {
          method: 'POST',
          body: JSON.stringify({ sampleId }),
        });
        upsertAudit(res.audit);
        return res.audit;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load sample bill.';
        setErrorBanner(msg);
        throw err;
      } finally {
        setBusyMessage(null);
      }
    },
    [apiFetch, upsertAudit]
  );

  const runExtraction = useCallback(
    async (auditId: string) => {
      setBusyMessage('Gemini AI is reading bill pages & extracting line items...');
      setErrorBanner(null);
      try {
        const res = await apiFetch<{ audit: AuditRecord }>(`/api/audits/${auditId}/extract`, {
          method: 'POST',
        });
        upsertAudit(res.audit);
        return res.audit;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'OCR extraction failed.';
        setErrorBanner(msg);
        throw err;
      } finally {
        setBusyMessage(null);
      }
    },
    [apiFetch, upsertAudit]
  );

  const saveEditedBill = useCallback(
    async (auditId: string, extractedData: ExtractedBillData) => {
      setBusyMessage('Saving verified billing details...');
      setErrorBanner(null);
      try {
        const res = await apiFetch<{ audit: AuditRecord }>(`/api/audits/${auditId}/extracted`, {
          method: 'PUT',
          body: JSON.stringify({ extractedData }),
        });
        upsertAudit(res.audit);
        return res.audit;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Save failed.';
        setErrorBanner(msg);
        throw err;
      } finally {
        setBusyMessage(null);
      }
    },
    [apiFetch, upsertAudit]
  );

  const runForensicAudit = useCallback(
    async (auditId: string) => {
      setBusyMessage('Running 9-module forensic investigation & NPPA price audit...');
      setErrorBanner(null);
      try {
        const res = await apiFetch<{ audit: AuditRecord }>(`/api/audits/${auditId}/run-audit`, {
          method: 'POST',
        });
        upsertAudit(res.audit);
        return res.audit;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Audit analysis failed.';
        setErrorBanner(msg);
        throw err;
      } finally {
        setBusyMessage(null);
      }
    },
    [apiFetch, upsertAudit]
  );

  const deleteAudit = useCallback(
    async (auditId: string) => {
      setBusyMessage('Deleting audit record & attached documents...');
      try {
        await apiFetch(`/api/audits/${auditId}`, { method: 'DELETE' });
        setAudits((prev) => {
          const remaining = prev.filter((a) => a.id !== auditId);
          if (activeAuditId === auditId) {
            setActiveAuditId(remaining[0]?.id ?? null);
          }
          return remaining;
        });
      } finally {
        setBusyMessage(null);
      }
    },
    [apiFetch, activeAuditId]
  );

  const deleteDocument = useCallback(
    async (auditId: string, docId: string) => {
      const res = await apiFetch<{ audit: AuditRecord }>(
        `/api/audits/${auditId}/documents/${docId}`,
        { method: 'DELETE' }
      );
      upsertAudit(res.audit);
    },
    [apiFetch, upsertAudit]
  );

  const verifyMedicine = useCallback(
    async (params: {
      medicineName: string;
      manufacturer?: string;
      billedUnitPrice?: number | null;
    }) => {
      const res = await apiFetch<{ result: MedicineVerificationResult }>('/api/medicines/verify', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      return res.result;
    },
    [apiFetch]
  );

  const generateLetter = useCallback(
    async (params: {
      auditId: string;
      recipientType: string;
      senderName: string;
      senderPhone: string;
      senderEmail: string;
      customNotes?: string;
    }) => {
      const res = await apiFetch<{ letter: string }>(
        `/api/audits/${params.auditId}/complaint-letter`,
        {
          method: 'POST',
          body: JSON.stringify(params),
        }
      );
      return res.letter;
    },
    [apiFetch]
  );

  const sendChat = useCallback(
    async (auditId: string, message: string) => {
      const targetId = auditId || 'general';
      const res = await apiFetch<{ userMsg: AuditRecord['chatHistory'][number]; aiMsg: AuditRecord['chatHistory'][number] }>(
        `/api/audits/${targetId}/chat`,
        {
          method: 'POST',
          body: JSON.stringify({ message }),
        }
      );
      if (targetId !== 'general') {
        setAudits((prev) =>
          prev.map((a) =>
            a.id === targetId
              ? { ...a, chatHistory: [...a.chatHistory, res.userMsg, res.aiMsg] }
              : a
          )
        );
      }
    },
    [apiFetch]
  );

  const updateProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      setUser(res.user);
    },
    [apiFetch]
  );

  const purgeAllData = useCallback(async () => {
    await apiFetch('/api/privacy/purge-data', { method: 'DELETE' });
    setAudits([]);
    setActiveAuditId(null);
  }, [apiFetch]);

  const fetchDocumentBlobUrl = useCallback(
    async (auditId: string, docId: string) => {
      const res = await fetch(`/api/audits/${auditId}/documents/${docId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Failed to load document preview');
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    },
    [token]
  );

  useEffect(() => {
    // Keep activeAuditId valid if audits change
    if (audits.length > 0 && !audits.some((a) => a.id === activeAuditId)) {
      setActiveAuditId(audits[0].id);
    }
  }, [audits, activeAuditId]);

  const activeAudit = audits.find((a) => a.id === activeAuditId) ?? null;

  return (
    <AppContext.Provider
      value={{
        user,
        token,
        page,
        setPage,
        audits,
        activeAuditId,
        setActiveAuditId,
        activeAudit,
        busyMessage,
        errorBanner,
        clearError,
        login,
        register,
        logout,
        refreshAudits,
        uploadDocuments,
        loadSampleBill,
        runExtraction,
        saveEditedBill,
        runForensicAudit,
        deleteAudit,
        deleteDocument,
        verifyMedicine,
        generateLetter,
        sendChat,
        updateProfile,
        purgeAllData,
        fetchDocumentBlobUrl,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
