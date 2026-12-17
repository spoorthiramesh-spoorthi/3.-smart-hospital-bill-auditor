import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { SAMPLE_BILL_PRESETS } from './src/data/sampleBills';
import { AuditRecord, ChatMessage, DocumentCategory, ExtractedBillData, UploadedDocument, UserProfile } from './src/types/audit';
import {
  buildFinalForensicReport,
  runDeterministicForensicAudit,
} from './server/auditEngine';
import {
  chatWithBillBuster,
  enhanceAuditWithGemini,
  extractBillFromDocuments,
  generateComplaintLetter,
  verifyMedicineWithSearch,
} from './server/geminiService';
import {
  completePasswordReset,
  deleteAllUserData,
  deleteUserAudit,
  getUserAudit,
  getUserByToken,
  listUserAudits,
  loginUser,
  logoutSession,
  registerUser,
  requestPasswordReset,
  resolveSafeUserUploadPath,
  saveUserAudit,
  updateUserProfile,
} from './server/storage';

interface AuthenticatedRequest extends Request {
  user?: UserProfile;
  authToken?: string;
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB per document
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file format. Upload PDF, JPG, JPEG, or PNG documents only.'));
    }
  },
});

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  const user = getUserByToken(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
    return;
  }
  req.user = user;
  req.authToken = token;
  next();
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '20mb' }));

  // ==================== AUTH ROUTES ====================
  app.post('/api/auth/register', (req, res) => {
    try {
      const { name, email, password, consentDataProcessing } = req.body ?? {};
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        res.status(400).json({ error: 'Full name (at least 2 characters) is required.' });
        return;
      }
      if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        res.status(400).json({ error: 'A valid email address is required.' });
        return;
      }
      if (!password || typeof password !== 'string' || password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }
      if (!consentDataProcessing) {
        res.status(400).json({ error: 'Privacy & data processing consent is required to register.' });
        return;
      }
      const result = registerUser({ name, email, password, consentDataProcessing });
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      const result = loginUser(email, password);
      res.json(result);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Login failed.' });
    }
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authToken) {
      logoutSession(req.authToken);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const updated = updateUserProfile(req.user!.id, req.body ?? {});
      res.json({ user: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Profile update failed.' });
    }
  });

  app.post('/api/auth/forgot-password/request', (req, res) => {
    const { email } = req.body ?? {};
    if (!email || typeof email !== 'string') {
      res.status(400).json({ error: 'Email address is required.' });
      return;
    }
    const result = requestPasswordReset(email);
    res.json({
      message: result.issued
        ? 'A 6-digit security verification code has been generated for your account.'
        : 'If an account matches this email, a reset code has been prepared.',
      verificationCode: result.verificationCode,
    });
  });

  app.post('/api/auth/forgot-password/reset', (req, res) => {
    try {
      const { email, code, newPassword } = req.body ?? {};
      if (!email || !code || !newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
        res.status(400).json({ error: 'Valid email, 6-digit code, and 8+ character new password are required.' });
        return;
      }
      completePasswordReset(email, String(code), newPassword);
      res.json({ ok: true, message: 'Password updated successfully. Please log in with your new password.' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Reset failed.' });
    }
  });

  // ==================== AUDIT & DOCUMENT ROUTES ====================
  app.get('/api/audits', requireAuth, (req: AuthenticatedRequest, res) => {
    const audits = listUserAudits(req.user!.id);
    res.json({ audits });
  });

  app.post(
    '/api/audits/upload',
    requireAuth,
    upload.array('files', 10),
    (req: AuthenticatedRequest, res) => {
      try {
        const uploadedFiles = (req.files as Express.Multer.File[]) || [];
        if (uploadedFiles.length === 0) {
          res.status(400).json({ error: 'Please select at least one PDF, JPG, JPEG, or PNG hospital document.' });
          return;
        }

        let categories: DocumentCategory[] = [];
        try {
          if (req.body?.categories) {
            categories = JSON.parse(req.body.categories) as DocumentCategory[];
          }
        } catch {
          categories = [];
        }

        const auditId = `aud_${crypto.randomUUID().slice(0, 10)}`;
        const now = new Date().toISOString();

        const documents: UploadedDocument[] = uploadedFiles.map((file, index) => {
          const docId = `doc_${crypto.randomUUID().slice(0, 8)}`;
          const ext = path.extname(file.originalname) || '.bin';
          const storageFileName = `${auditId}_${docId}${ext.replace(/[^a-zA-Z0-9.]/g, '')}`;
          const safePath = resolveSafeUserUploadPath(req.user!.id, storageFileName);
          fs.writeFileSync(safePath, file.buffer);

          return {
            id: docId,
            originalName: file.originalname,
            mimeType: file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype,
            sizeBytes: file.size,
            category: categories[index] || 'Final Hospital Bill',
            uploadedAt: now,
            storageFileName,
          };
        });

        const title =
          (typeof req.body?.title === 'string' && req.body.title.trim()) ||
          uploadedFiles[0].originalname.replace(/\.[^.]+$/, '');

        const audit: AuditRecord = {
          id: auditId,
          userId: req.user!.id,
          title,
          status: 'UPLOADED',
          createdAt: now,
          updatedAt: now,
          documents,
          extractedData: null,
          report: null,
          chatHistory: [],
        };

        saveUserAudit(audit);
        res.status(201).json({ audit });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'File upload failed.' });
      }
    }
  );

  app.post('/api/audits/sample', requireAuth, (req: AuthenticatedRequest, res) => {
    const { sampleId } = req.body ?? {};
    const preset = SAMPLE_BILL_PRESETS.find((p) => p.id === sampleId);
    if (!preset) {
      res.status(404).json({ error: 'Sample hospital bill preset not found.' });
      return;
    }

    const now = new Date().toISOString();
    const auditId = `aud_${crypto.randomUUID().slice(0, 10)}`;
    const clonedData: ExtractedBillData = JSON.parse(JSON.stringify(preset.data));

    const sampleDocs: UploadedDocument[] = [
      {
        id: `doc_${crypto.randomUUID().slice(0, 8)}`,
        originalName: `${preset.id}_itemised_bill.pdf`,
        mimeType: 'application/pdf',
        sizeBytes: 248320,
        category: 'Final Hospital Bill',
        uploadedAt: now,
        isSample: true,
        samplePreviewText: `SAMPLE HOSPITAL BILL DOCUMENT\nHospital: ${clonedData.patientInfo.hospitalName}\nAddress: ${clonedData.patientInfo.hospitalAddress}\nBill No: ${clonedData.billingInfo.billNumber} | Date: ${clonedData.billingInfo.billDate}\nPatient: ${clonedData.patientInfo.patientName} (ID: ${clonedData.patientInfo.patientId})\nAdmission: ${clonedData.patientInfo.admissionDate} | Discharge: ${clonedData.patientInfo.dischargeDate}\n\nITEMISED ENTRIES:\n${clonedData.lineItems
          .map(
            (li, i) =>
              `${i + 1}. [${li.date}] ${li.originalDescription} | Qty: ${li.quantity ?? 'N/A'} | Rate: ₹${li.unitPrice ?? 'N/A'} | Billed: ₹${li.billedAmount ?? 'N/A'}`
          )
          .join('\n')}`,
      },
    ];

    const audit: AuditRecord = {
      id: auditId,
      userId: req.user!.id,
      title: preset.name,
      status: 'EXTRACTED',
      createdAt: now,
      updatedAt: now,
      documents: sampleDocs,
      extractedData: clonedData,
      report: null,
      chatHistory: [],
    };

    saveUserAudit(audit);
    res.status(201).json({ audit });
  });

  app.get('/api/audits/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const audit = getUserAudit(req.user!.id, req.params.id);
    if (!audit) {
      res.status(404).json({ error: 'Audit record not found.' });
      return;
    }
    res.json({ audit });
  });

  app.get('/api/audits/:id/documents/:docId', requireAuth, (req: AuthenticatedRequest, res) => {
    const audit = getUserAudit(req.user!.id, req.params.id);
    if (!audit) {
      res.status(404).json({ error: 'Audit not found.' });
      return;
    }
    const doc = audit.documents.find((d) => d.id === req.params.docId);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (doc.isSample) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.send(doc.samplePreviewText || 'Sample Bill Document');
      return;
    }
    if (!doc.storageFileName) {
      res.status(404).json({ error: 'Document file missing.' });
      return;
    }
    const filePath = resolveSafeUserUploadPath(req.user!.id, doc.storageFileName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Stored file not found.' });
      return;
    }
    res.setHeader('Content-Type', doc.mimeType);
    res.sendFile(filePath);
  });

  app.delete('/api/audits/:id/documents/:docId', requireAuth, (req: AuthenticatedRequest, res) => {
    const audit = getUserAudit(req.user!.id, req.params.id);
    if (!audit) {
      res.status(404).json({ error: 'Audit not found.' });
      return;
    }
    const doc = audit.documents.find((d) => d.id === req.params.docId);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (doc.storageFileName) {
      try {
        const filePath = resolveSafeUserUploadPath(req.user!.id, doc.storageFileName);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch {
        // ignore
      }
    }
    audit.documents = audit.documents.filter((d) => d.id !== doc.id);
    audit.updatedAt = new Date().toISOString();
    saveUserAudit(audit);
    res.json({ audit });
  });

  app.post('/api/audits/:id/extract', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const audit = getUserAudit(req.user!.id, req.params.id);
      if (!audit) {
        res.status(404).json({ error: 'Audit record not found.' });
        return;
      }

      if (audit.documents.length === 0) {
        res.status(400).json({ error: 'No documents attached to extract.' });
        return;
      }

      // If sample doc and already extracted, return immediately
      if (audit.documents.every((d) => d.isSample) && audit.extractedData) {
        res.json({ audit });
        return;
      }

      const filesPayload: Array<{
        originalName: string;
        mimeType: string;
        base64Data: string;
        category: string;
      }> = [];

      for (const doc of audit.documents) {
        if (!doc.storageFileName) continue;
        const safePath = resolveSafeUserUploadPath(req.user!.id, doc.storageFileName);
        if (!fs.existsSync(safePath)) continue;
        const buffer = fs.readFileSync(safePath);
        filesPayload.push({
          originalName: doc.originalName,
          mimeType: doc.mimeType,
          base64Data: buffer.toString('base64'),
          category: doc.category,
        });
      }

      if (filesPayload.length === 0) {
        res.status(400).json({ error: 'No readable files found on disk for extraction.' });
        return;
      }

      const extracted = await extractBillFromDocuments(filesPayload);
      audit.extractedData = extracted;
      audit.status = 'EXTRACTED';
      audit.title =
        extracted.patientInfo.hospitalName &&
        extracted.patientInfo.hospitalName !== 'Needs Manual Verification'
          ? `${extracted.patientInfo.hospitalName} (${extracted.billingInfo.billNumber || 'Bill'})`
          : audit.title;
      audit.updatedAt = new Date().toISOString();
      saveUserAudit(audit);

      res.json({ audit });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'AI OCR extraction failed.',
      });
    }
  });

  app.put('/api/audits/:id/extracted', requireAuth, (req: AuthenticatedRequest, res) => {
    const audit = getUserAudit(req.user!.id, req.params.id);
    if (!audit) {
      res.status(404).json({ error: 'Audit record not found.' });
      return;
    }
    const { extractedData } = req.body ?? {};
    if (!extractedData || typeof extractedData !== 'object') {
      res.status(400).json({ error: 'Invalid extracted billing payload.' });
      return;
    }
    audit.extractedData = extractedData as ExtractedBillData;
    audit.status = audit.status === 'AUDITED' ? 'EXTRACTED' : audit.status;
    audit.updatedAt = new Date().toISOString();
    saveUserAudit(audit);
    res.json({ audit });
  });

  app.post('/api/audits/:id/run-audit', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const audit = getUserAudit(req.user!.id, req.params.id);
      if (!audit || !audit.extractedData) {
        res.status(400).json({ error: 'Extracted billing data is required before running the forensic audit.' });
        return;
      }

      const { findings: detFindings, calculatedLineItemsSum } = runDeterministicForensicAudit(
        audit.extractedData
      );

      const aiEnhancement = await enhanceAuditWithGemini(audit.extractedData, detFindings);
      const combinedFindings = [...detFindings, ...aiEnhancement.additionalFindings];

      const report = buildFinalForensicReport(
        audit.extractedData,
        combinedFindings,
        calculatedLineItemsSum,
        aiEnhancement.executiveSummary,
        aiEnhancement.recommendedNextSteps
      );

      audit.report = report;
      audit.status = 'AUDITED';
      audit.updatedAt = new Date().toISOString();
      saveUserAudit(audit);

      res.json({ audit });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Forensic audit failed.',
      });
    }
  });

  app.post('/api/medicines/verify', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { medicineName, manufacturer, billedUnitPrice } = req.body ?? {};
      if (!medicineName || typeof medicineName !== 'string' || !medicineName.trim()) {
        res.status(400).json({ error: 'Medicine name is required.' });
        return;
      }
      const result = await verifyMedicineWithSearch({
        medicineName: medicineName.trim(),
        manufacturer: typeof manufacturer === 'string' ? manufacturer.trim() : undefined,
        billedUnitPrice:
          typeof billedUnitPrice === 'number' && !Number.isNaN(billedUnitPrice)
            ? billedUnitPrice
            : null,
      });
      res.json({ result });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Medicine verification failed.',
      });
    }
  });

  app.post('/api/audits/:id/complaint-letter', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const audit = getUserAudit(req.user!.id, req.params.id);
      if (!audit) {
        res.status(404).json({ error: 'Audit record not found.' });
        return;
      }
      const { recipientType, senderName, senderPhone, senderEmail, customNotes } = req.body ?? {};
      const letter = await generateComplaintLetter({
        audit,
        recipientType: recipientType || 'Hospital Billing Department',
        senderName: senderName || req.user!.name,
        senderPhone: senderPhone || req.user!.phone || '',
        senderEmail: senderEmail || req.user!.email,
        customNotes,
      });
      res.json({ letter });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to generate complaint letter.',
      });
    }
  });

  app.post('/api/audits/:id/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const audit =
        req.params.id === 'general' ? null : getUserAudit(req.user!.id, req.params.id);
      const { message } = req.body ?? {};
      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }

      const history = audit?.chatHistory ?? [];
      const { reply, sources } = await chatWithBillBuster({
        audit,
        history,
        userMessage: message.trim(),
      });

      const userMsg: ChatMessage = {
        id: `msg_${crypto.randomUUID().slice(0, 8)}`,
        role: 'user',
        content: message.trim(),
        timestamp: new Date().toISOString(),
      };
      const aiMsg: ChatMessage = {
        id: `msg_${crypto.randomUUID().slice(0, 8)}`,
        role: 'assistant',
        content: reply,
        timestamp: new Date().toISOString(),
        sources,
      };

      if (audit) {
        audit.chatHistory = [...audit.chatHistory, userMsg, aiMsg].slice(-40);
        audit.updatedAt = new Date().toISOString();
        saveUserAudit(audit);
      }

      res.json({ userMsg, aiMsg });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'BillBuster AI error.',
      });
    }
  });

  app.delete('/api/audits/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const deleted = deleteUserAudit(req.user!.id, req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Audit record not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.delete('/api/privacy/purge-data', requireAuth, (req: AuthenticatedRequest, res) => {
    deleteAllUserData(req.user!.id);
    res.json({ ok: true });
  });

  // Multer error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: `Upload error: ${err.message}` });
      return;
    }
    if (err instanceof Error && err.message.includes('Unsupported file format')) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  });

  // Vite dev middleware vs static production build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hospital Bill Forensic Auditor server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
