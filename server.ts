import crypto from 'crypto';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import {
  authenticateOwner,
  checkDatabaseHealth,
  closeDatabase,
  createOwner,
  createSession,
  CustomerRow,
  deleteOwnerCustomer,
  deleteOwnerRecord,
  deleteSession,
  getOwnerBySessionToken,
  listOwnerCustomers,
  listOwnerRecords,
  OwnerRow,
  seedDemoOwnerIfNeeded,
  settleCustomerUdhaar,
  StoredRecordRow,
  updateOwnerRecordStatus,
  updateOwnerSector,
  upsertOwnerCustomer,
  upsertOwnerRecord,
  upsertOwnerRecordsBulk,
} from './db.ts';
import { generateLocalInsights, parseOrderLocally } from './ruleParser.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'bolsaathi_session';
const SESSION_SECRET = (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

function signSessionToken(rawToken: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(rawToken).digest('hex');
  return `${rawToken}.${sig}`;
}

function verifySignedSessionToken(signedToken: string | undefined): string | undefined {
  if (!signedToken) return undefined;
  const dotIdx = signedToken.indexOf('.');
  if (dotIdx <= 0) return undefined;
  const rawToken = signedToken.slice(0, dotIdx);
  const sig = signedToken.slice(dotIdx + 1);
  if (!rawToken || !sig) return undefined;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(rawToken).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return undefined;
  return crypto.timingSafeEqual(sigBuf, expectedBuf) ? rawToken : undefined;
}

function mapOwner(row: OwnerRow) {
  return {
    id: row.id,
    businessName: row.business_name,
    sector: row.sector || 'kirana',
    email: row.email,
    phone: row.phone,
    merchantUpiId: row.merchant_upi_id,
    createdAt: row.created_at,
    isDemo: row.email === 'demo@bolsaathi.app' || row.email.endsWith('.demo@bolsaathi.app'),
  };
}

function mapCustomer(row: CustomerRow) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    address: row.address,
    notes: row.notes,
    totalOrders: Number(row.total_orders) || 0,
    totalSpent: Number(row.total_spent) || 0,
    totalPaid: Number(row.total_paid) || 0,
    pendingUdhaar: Number(row.pending_udhaar) || 0,
    lastOrderAtIso: row.last_order_at_iso || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapStoredRecord(row: StoredRecordRow) {
  let items = [];
  try {
    const parsed = JSON.parse(row.items_json);
    if (Array.isArray(parsed)) items = parsed;
  } catch {
    items = [];
  }
  return {
    receiptId: row.receipt_id,
    customerId: row.customer_id || undefined,
    createdAtIso: row.created_at_iso,
    istDateTime: row.ist_date_time,
    customerName: row.customer_name,
    phone: row.phone,
    items,
    totalAmount: row.total_amount,
    advancePaid: Number(row.advance_paid) || 0,
    deliveryDate: row.delivery_date || '',
    paymentStatus: row.payment_status,
    detectedLanguage: row.detected_language,
    spokenConfirmation: row.spoken_confirmation,
    uiLanguage: row.ui_language,
    syncStatus: 'Saved in Database',
    source: 'db',
  };
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = decodeURIComponent(part.slice(eq + 1).trim());
    if (key) out[key] = val;
  }
  return out;
}

function isRequestHttps(req: Request): boolean {
  const xfProto = req.headers['x-forwarded-proto'];
  if (typeof xfProto === 'string' && xfProto.split(',')[0].trim() === 'https') {
    return true;
  }
  return Boolean(req.secure);
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'Max-Age=2592000',
  ];
  if (isRequestHttps(req)) {
    attrs.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'Max-Age=0',
  ];
  if (isRequestHttps(req)) {
    attrs.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function extractSessionAuth(req: Request): { token: string | undefined; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const rawHeaderToken = authHeader.slice(7).trim();
    const verified = verifySignedSessionToken(rawHeaderToken);
    if (verified) return { token: verified, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = verifySignedSessionToken(cookies[SESSION_COOKIE_NAME]);
  return { token: cookieToken, viaCookie: Boolean(cookieToken) };
}

function sanitizeFormulaField(value: unknown): string {
  if (typeof value !== 'string') return '';
  let cleaned = value.trim();
  while (/^[=+\-@\t\r]/.test(cleaned)) {
    cleaned = cleaned.slice(1).trimStart();
  }
  return cleaned;
}

function sanitizeDeliveryDateField(value: unknown): string {
  if (typeof value !== 'string') return '';
  const cleaned = sanitizeFormulaField(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(cleaned) ? cleaned : '';
}

function getConfiguredGeminiKey(): string {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const placeholderValues = new Set([
    'MY_GEMINI_API_KEY',
    'your_gemini_api_key_here',
    'YOUR_GEMINI_API_KEY',
    'placeholder',
  ]);
  if (!apiKey || placeholderValues.has(apiKey)) {
    return '';
  }
  return apiKey;
}

function isGeminiConfigured(): boolean {
  return Boolean(getConfiguredGeminiKey());
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getConfiguredGeminiKey();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function runGeminiJsonWithFallback(
  ai: GoogleGenAI,
  parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>,
  config: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let responseText: string | undefined;
  let lastError: unknown;

  for (const modelName of candidateModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: { parts },
          config,
        });
        responseText = response.text;
        break;
      } catch (err: unknown) {
        lastError = err;
        const errStr = err instanceof Error ? err.message : String(err);
        const isTransient =
          errStr.includes('503') ||
          errStr.includes('UNAVAILABLE') ||
          errStr.includes('429') ||
          errStr.includes('RESOURCE_EXHAUSTED');

        if (!isTransient) {
          throw err;
        }

        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 600 + Math.random() * 400));
        }
      }
    }
    if (responseText !== undefined) {
      break;
    }
  }

  if (responseText === undefined) {
    throw lastError || new Error('Gemini model temporarily unavailable.');
  }

  const cleanedJson = responseText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  return JSON.parse(cleanedJson || '{}');
}

async function startServer() {
  seedDemoOwnerIfNeeded();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '25mb' }));

  type AuthedRequest = Request & { owner?: OwnerRow };

  function requireOwner(req: AuthedRequest, res: Response, next: NextFunction) {
    const { token, viaCookie } = extractSessionAuth(req);
    if (!token) {
      return res.status(401).json({ error: 'Owner sign-in required.' });
    }

    if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
      const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
      const origin = req.headers.origin;
      const expectedHost = (req.headers['x-forwarded-host'] || req.headers.host || '').toString();
      let sameOrigin = false;
      if (typeof origin === 'string' && expectedHost) {
        try {
          sameOrigin = new URL(origin).host === expectedHost;
        } catch {
          sameOrigin = false;
        }
      }
      if (!hasCustomHeader && !sameOrigin) {
        return res.status(403).json({ error: 'Cross-site request blocked.' });
      }
    }

    const owner = getOwnerBySessionToken(token);
    if (!owner) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
    req.owner = owner;
    return next();
  }

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    const dbOk = checkDatabaseHealth();
    if (!dbOk) {
      return res.status(503).json({
        ok: false,
        db: 'disconnected',
        aiAvailable: isGeminiConfigured(),
        uptimeSeconds: Math.floor(process.uptime()),
      });
    }
    return res.json({
      ok: true,
      db: 'connected',
      aiAvailable: isGeminiConfigured(),
      uptimeSeconds: Math.floor(process.uptime()),
    });
  });

  // Owner Authentication Endpoints
  app.post('/api/auth/register', (req, res) => {
    try {
      const { businessName, sector, email, phone, merchantUpiId, password } = req.body || {};
      if (typeof businessName !== 'string' || !businessName.trim()) {
        return res.status(400).json({ error: 'Business name is required.' });
      }
      if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return res.status(400).json({ error: 'A valid owner email is required.' });
      }
      if (typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      }

      const owner = createOwner({
        businessName: sanitizeFormulaField(businessName),
        sector: typeof sector === 'string' ? sector : 'kirana',
        email,
        phone: typeof phone === 'string' ? sanitizeFormulaField(phone) : '',
        merchantUpiId:
          typeof merchantUpiId === 'string' && merchantUpiId.trim()
            ? sanitizeFormulaField(merchantUpiId)
            : 'bolsaathi@upi',
        password,
      });

      const rawToken = createSession(owner.id);
      const sessionToken = signSessionToken(rawToken);
      setSessionCookie(req, res, sessionToken);
      return res.status(201).json({ owner: mapOwner(owner), sessionToken });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('UNIQUE constraint failed') || msg.includes('SQLITE_CONSTRAINT_UNIQUE')) {
        return res.status(409).json({
          error: 'An owner account with this email already exists. Please sign in.',
        });
      }
      return res.status(500).json({ error: 'Failed to create owner account.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const owner = authenticateOwner(email, password);
    if (!owner) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const rawToken = createSession(owner.id);
    const sessionToken = signSessionToken(rawToken);
    setSessionCookie(req, res, sessionToken);
    return res.json({ owner: mapOwner(owner), sessionToken });
  });

  app.post('/api/auth/logout', (req, res) => {
    const { token } = extractSessionAuth(req);
    deleteSession(token);
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const { token } = extractSessionAuth(req);
    const owner = getOwnerBySessionToken(token);
    if (!owner) {
      return res.status(401).json({ error: 'Not signed in.' });
    }
    return res.json({ owner: mapOwner(owner) });
  });

  app.patch('/api/auth/sector', requireOwner, (req: AuthedRequest, res) => {
    const sector = typeof req.body?.sector === 'string' ? req.body.sector : 'kirana';
    const updated = updateOwnerSector(req.owner!.id, sector);
    if (!updated) {
      return res.status(404).json({ error: 'Owner account not found.' });
    }
    return res.json({ owner: mapOwner(updated) });
  });

  // Owner-Scoped SQLite Ledger Endpoints
  app.get('/api/records', requireOwner, (req: AuthedRequest, res) => {
    const rows = listOwnerRecords(req.owner!.id);
    return res.json({ records: rows.map(mapStoredRecord) });
  });

  app.post('/api/records', requireOwner, (req: AuthedRequest, res) => {
    const rec = req.body?.record;
    if (!rec || typeof rec.receiptId !== 'string' || !rec.receiptId.trim()) {
      return res.status(400).json({ error: 'Valid record with receiptId is required.' });
    }

    const items = Array.isArray(rec.items)
      ? rec.items.map((item: { name?: unknown; qty?: unknown; price?: unknown }) => ({
          name: sanitizeFormulaField(typeof item.name === 'string' ? item.name : ''),
          qty: sanitizeFormulaField(typeof item.qty === 'string' ? item.qty : '1'),
          price: Number(item.price) || 0,
        }))
      : [];

    const customerId = upsertOwnerRecord(req.owner!.id, {
      receiptId: sanitizeFormulaField(rec.receiptId),
      customerId: typeof rec.customerId === 'string' ? sanitizeFormulaField(rec.customerId) : undefined,
      createdAtIso:
        typeof rec.createdAtIso === 'string' && rec.createdAtIso
          ? rec.createdAtIso
          : new Date().toISOString(),
      istDateTime: sanitizeFormulaField(typeof rec.istDateTime === 'string' ? rec.istDateTime : ''),
      customerName: sanitizeFormulaField(
        typeof rec.customerName === 'string' ? rec.customerName : 'Walk-in Customer'
      ),
      phone: sanitizeFormulaField(typeof rec.phone === 'string' ? rec.phone : ''),
      itemsJson: JSON.stringify(items),
      totalAmount: Number(rec.totalAmount) || 0,
      advancePaid: Math.max(0, Number(rec.advancePaid) || 0),
      deliveryDate: sanitizeDeliveryDateField(rec.deliveryDate),
      paymentStatus:
        rec.paymentStatus === 'Pending (Udhaar)' ? 'Pending (Udhaar)' : 'Paid',
      detectedLanguage: sanitizeFormulaField(
        typeof rec.detectedLanguage === 'string' ? rec.detectedLanguage : 'English'
      ),
      spokenConfirmation: sanitizeFormulaField(
        typeof rec.spokenConfirmation === 'string' ? rec.spokenConfirmation : ''
      ),
      uiLanguage: sanitizeFormulaField(
        typeof rec.uiLanguage === 'string' ? rec.uiLanguage : 'English'
      ),
      syncStatus: 'Saved in Database',
    });

    return res.json({ ok: true, customerId });
  });

  app.post('/api/records/bulk', requireOwner, (req: AuthedRequest, res) => {
    const incoming = req.body?.records;
    if (!Array.isArray(incoming) || incoming.length === 0) {
      return res.status(400).json({ error: 'An array of records is required.' });
    }

    const sanitized = incoming
      .filter((rec) => rec && typeof rec.receiptId === 'string' && rec.receiptId.trim())
      .map((rec) => {
        const items = Array.isArray(rec.items)
          ? rec.items.map((item: { name?: unknown; qty?: unknown; price?: unknown }) => ({
              name: sanitizeFormulaField(typeof item.name === 'string' ? item.name : ''),
              qty: sanitizeFormulaField(typeof item.qty === 'string' ? item.qty : '1'),
              price: Number(item.price) || 0,
            }))
          : [];

        return {
          receiptId: sanitizeFormulaField(rec.receiptId),
          customerId: typeof rec.customerId === 'string' ? sanitizeFormulaField(rec.customerId) : undefined,
          createdAtIso:
            typeof rec.createdAtIso === 'string' && rec.createdAtIso
              ? rec.createdAtIso
              : new Date().toISOString(),
          istDateTime: sanitizeFormulaField(typeof rec.istDateTime === 'string' ? rec.istDateTime : ''),
          customerName: sanitizeFormulaField(
            typeof rec.customerName === 'string' ? rec.customerName : 'Walk-in Customer'
          ),
          phone: sanitizeFormulaField(typeof rec.phone === 'string' ? rec.phone : ''),
          itemsSummary:
            typeof rec.itemsSummary === 'string' ? sanitizeFormulaField(rec.itemsSummary) : undefined,
          itemsJson: JSON.stringify(items),
          totalAmount: Number(rec.totalAmount) || 0,
          advancePaid: Math.max(0, Number(rec.advancePaid) || 0),
          deliveryDate: sanitizeDeliveryDateField(rec.deliveryDate),
          paymentStatus:
            rec.paymentStatus === 'Pending (Udhaar)' ? 'Pending (Udhaar)' : 'Paid',
          detectedLanguage: sanitizeFormulaField(
            typeof rec.detectedLanguage === 'string' ? rec.detectedLanguage : 'English'
          ),
          spokenConfirmation: sanitizeFormulaField(
            typeof rec.spokenConfirmation === 'string' ? rec.spokenConfirmation : ''
          ),
          uiLanguage: sanitizeFormulaField(
            typeof rec.uiLanguage === 'string' ? rec.uiLanguage : 'English'
          ),
          syncStatus: 'Saved in Database',
        };
      });

    if (sanitized.length === 0) {
      return res.status(400).json({ error: 'No valid records found to import.' });
    }

    const count = upsertOwnerRecordsBulk(req.owner!.id, sanitized);
    return res.json({ ok: true, count });
  });

  app.patch('/api/records/:receiptId/status', requireOwner, (req: AuthedRequest, res) => {
    const rawId = req.params.receiptId;
    const receiptId = sanitizeFormulaField(Array.isArray(rawId) ? rawId[0] : rawId);
    const nextStatus =
      req.body?.paymentStatus === 'Pending (Udhaar)' ? 'Pending (Udhaar)' : 'Paid';
    if (!receiptId) {
      return res.status(400).json({ error: 'receiptId is required.' });
    }
    const updated = updateOwnerRecordStatus(req.owner!.id, receiptId, nextStatus);
    if (!updated) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    return res.json({ ok: true, receiptId, paymentStatus: nextStatus });
  });

  app.delete('/api/records/:receiptId', requireOwner, (req: AuthedRequest, res) => {
    const rawId = req.params.receiptId;
    const receiptId = sanitizeFormulaField(Array.isArray(rawId) ? rawId[0] : rawId);
    if (!receiptId) {
      return res.status(400).json({ error: 'receiptId is required.' });
    }
    deleteOwnerRecord(req.owner!.id, receiptId);
    return res.json({ ok: true });
  });

  // Owner-Scoped Customer Database (Khata) Endpoints
  app.get('/api/customers', requireOwner, (req: AuthedRequest, res) => {
    const rows = listOwnerCustomers(req.owner!.id);
    return res.json({ customers: rows.map(mapCustomer) });
  });

  app.post('/api/customers', requireOwner, (req: AuthedRequest, res) => {
    const body = req.body || {};
    if (typeof body.name !== 'string' || !body.name.trim()) {
      return res.status(400).json({ error: 'Customer name is required.' });
    }
    const saved = upsertOwnerCustomer(req.owner!.id, {
      id: typeof body.id === 'string' ? sanitizeFormulaField(body.id) : undefined,
      name: sanitizeFormulaField(body.name),
      phone: typeof body.phone === 'string' ? sanitizeFormulaField(body.phone) : '',
      address: typeof body.address === 'string' ? sanitizeFormulaField(body.address) : '',
      notes: typeof body.notes === 'string' ? sanitizeFormulaField(body.notes) : '',
    });
    return res.json({ customer: mapCustomer(saved) });
  });

  app.patch('/api/customers/:customerId', requireOwner, (req: AuthedRequest, res) => {
    const rawId = req.params.customerId;
    const customerId = sanitizeFormulaField(Array.isArray(rawId) ? rawId[0] : rawId);
    const body = req.body || {};
    if (!customerId || typeof body.name !== 'string' || !body.name.trim()) {
      return res.status(400).json({ error: 'Customer ID and name are required.' });
    }
    const saved = upsertOwnerCustomer(req.owner!.id, {
      id: customerId,
      name: sanitizeFormulaField(body.name),
      phone: typeof body.phone === 'string' ? sanitizeFormulaField(body.phone) : '',
      address: typeof body.address === 'string' ? sanitizeFormulaField(body.address) : '',
      notes: typeof body.notes === 'string' ? sanitizeFormulaField(body.notes) : '',
    });
    return res.json({ customer: mapCustomer(saved) });
  });

  app.post('/api/customers/:customerId/settle', requireOwner, (req: AuthedRequest, res) => {
    const rawId = req.params.customerId;
    const customerId = sanitizeFormulaField(Array.isArray(rawId) ? rawId[0] : rawId);
    if (!customerId) {
      return res.status(400).json({ error: 'customerId is required.' });
    }
    const settledCount = settleCustomerUdhaar(req.owner!.id, customerId);
    return res.json({ ok: true, settledCount });
  });

  app.delete('/api/customers/:customerId', requireOwner, (req: AuthedRequest, res) => {
    const rawId = req.params.customerId;
    const customerId = sanitizeFormulaField(Array.isArray(rawId) ? rawId[0] : rawId);
    if (!customerId) {
      return res.status(400).json({ error: 'customerId is required.' });
    }
    deleteOwnerCustomer(req.owner!.id, customerId);
    return res.json({ ok: true });
  });

  // Multimodal Voice + Text Extraction via Gemini (with automatic No-Key local parser fallback)
  app.post('/api/gemini/extract', requireOwner, async (req, res) => {
    const {
      audioBase64,
      mimeType,
      text,
      existingDraft,
      uiLanguage = 'English',
      todayStats,
    } = req.body || {};

    const cleanText = typeof text === 'string' ? text.trim() : '';
    if (!audioBase64 && !cleanText) {
      return res.status(400).json({ error: 'Please speak or type your order in the box below.' });
    }

    const ai = getGeminiClient();

    // No-key mode: run local rule-based parser on text/Web Speech transcript
    if (!ai) {
      if (!cleanText) {
        return res.status(400).json({
          error:
            'Voice recording could not hear words in offline mode. Please type in the box below or use Chrome/Edge.',
        });
      }
      const localResult = parseOrderLocally({
        text: cleanText,
        existingDraft,
        uiLanguage,
        todayStats,
      });
      return res.json(localResult);
    }

    try {
      const todayIst = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
        new Date()
      );
      const statsContext = todayStats
        ? `Today's date (IST): ${todayIst}. Today's live ledger summary so far: Total Revenue Paid = ₹${todayStats.totalRevenue}, Total Pending Udhaar = ₹${todayStats.totalUdhaar}, Total Records = ${todayStats.recordCount}.`
        : `Today's date (IST): ${todayIst}. No records saved yet today.`;

      const draftContext = existingDraft
        ? `CURRENT OPEN DRAFT ON SCREEN (the user may be modifying, updating, or saying yes/होय to confirm saving this draft):\n${JSON.stringify(existingDraft, null, 2)}`
        : 'NO OPEN DRAFT CURRENTLY ON SCREEN.';

      const languageGuidance =
        uiLanguage === 'मराठी'
          ? 'SELECTED UI LANGUAGE IS MARATHI (मराठी). Write "spokenConfirmation" in natural Marathi (Devanagari script), set "detectedLanguage" to "Marathi", and keep numbers in standard digits. CRITICAL: Do NOT translate, paraphrase, or change the user\'s spoken/typed words — keep "transcript" word-for-word verbatim, and preserve the exact "customerName" and "items[].name" words spoken by the user.'
          : uiLanguage === 'हिंदी'
            ? 'SELECTED UI LANGUAGE IS HINDI (हिंदी). Write "spokenConfirmation" in natural Hindi (Devanagari script), set "detectedLanguage" to "Hindi", and keep numbers in standard digits. CRITICAL: Do NOT translate, paraphrase, or change the user\'s spoken/typed words — keep "transcript" word-for-word verbatim, and preserve the exact "customerName" and "items[].name" words spoken by the user.'
            : 'SELECTED UI LANGUAGE IS ENGLISH. Write "spokenConfirmation" in clear Indian English, set "detectedLanguage" to "English". CRITICAL: Do NOT paraphrase or alter the user\'s words — keep "transcript" word-for-word verbatim, and preserve the exact "customerName" and "items[].name" words spoken by the user.';

      const ownerSector = (req as AuthedRequest).owner?.sector || 'kirana';
      const systemInstruction = `You are Bolsaathi, an ultra-accurate Indian Voice Munshi & Records Companion for small businesses across sectors (currently serving business sector: ${ownerSector} — kirana shops, tailors/boutiques, medical clinics, repair centers, tiffin/catering).
You understand Indian English accents, Hindi, Marathi, and Hinglish code-switching fluently.
Listen carefully and extract the EXACT order spoken or typed.

${draftContext}
${statsContext}
${languageGuidance}

RULES FOR INTENT DETECTION:
1. "DELETE_LAST": When user asks to undo or delete the last saved entry (e.g., "Last entry delete karo", "pichla hisaab hatao", "shevatchi nond kadhun taka", "undo last entry").
2. "DAILY_SUMMARY": When user asks about today's total business / revenue / udhaar (e.g., "Aaj ka total hisaab kitna hua?", "Aaj kitna kamaaya?", "Today's summary"). Answer warmly with exact numbers from the live ledger summary in "spokenConfirmation" in ${uiLanguage}.
3. "UPDATE_DRAFT": ONLY when CURRENT OPEN DRAFT exists AND the user is clearly confirming ("yes", "ho", "hoy", "haan", "save karo", "confirm", "pakka karo", "हो", "होय", "नक्की") OR explicitly modifying THAT same draft (e.g., "change qty to 3", "add 1 pant", "advance 500", "make it pending"). If the user names a new customer or speaks a brand-new order, ALWAYS use "CREATE_RECORD" and NEVER reuse the old draft's items or totalAmount.
4. "CREATE_RECORD": When creating a new bill/record (or when a new customer/order is spoken).

SILENT OR UNCLEAR AUDIO RULE:
- If the audio contains only silence, background noise, or unintelligible speech with no recognizable order, name, or command, do NOT invent fake items or amounts. Return intent "CREATE_RECORD", customerName "", phone "", items [], totalAmount 0, advancePaid 0, deliveryDate "", paymentStatus "Paid", transcript "", and a brief spokenConfirmation in ${uiLanguage} asking the user to speak again clearly.

FIELD RULES:
- "transcript": STRICT word-for-word verbatim transcript of what the user said (or the exact input text if provided). NEVER rewrite, summarize, or change sentences.
- "customerName": Keep the exact customer name spoken/written by the user word-for-word. Default to localized "Walk-in Customer" only if no name was given.
- "phone": Extract 10-digit phone if spoken, else "".
- "items": Array of { "name", "qty", "price" }. Keep each item name word-for-word as spoken/written by the user. "price" is the total INR line price for that item (if user says "2 shirt 500 each", set qty "2" and price 1000).
- "totalAmount": Exact sum of THIS order's item prices (or exact total stated by user). NEVER carry over a fixed/previous order's amount.
- "advancePaid": Numeric advance amount paid upfront (e.g. "advance five hundred" -> 500, "अ‍ॅडव्हान्स ५००" -> 500). Default 0 if not mentioned.
- "deliveryDate": Delivery date in strict YYYY-MM-DD format resolved relative to Today's IST date (${todayIst}) — e.g. "25 December" -> "2026-12-25", "उद्या"/"tomorrow" -> tomorrow's YYYY-MM-DD. Return "" if not mentioned.
- "paymentStatus": Strictly "Paid" or "Pending (Udhaar)". Treat "udhaar", "baaki", "pending", "credit", "udhari", "baki", "not paid", "पैसे दिले नाहीत" OR any order with advancePaid > 0 and advancePaid < totalAmount as "Pending (Udhaar)". Default to "Paid" if paid in full or no pending balance.
- "detectedLanguage": "${uiLanguage === 'मराठी' ? 'Marathi' : uiLanguage === 'हिंदी' ? 'Hindi' : 'English'}".
- "spokenConfirmation": Concise, natural 1-2 sentence read-back in ${uiLanguage} stating customer, exact items, total, advance/pending if any, and delivery date if any, asking the user to say "Yes"/"होय" or tap Save (unless confirmSave is true).
- "confirmSave": Boolean. Set to true ONLY when CURRENT OPEN DRAFT ON SCREEN exists and the user explicitly confirms saving ("yes", "ho", "hoy", "haan", "save karo", "confirm karo", "record it", "pakka karo", "हो", "होय", "सेव्ह करा"). Otherwise false.
- Never prefix any string with =, +, -, or @.`;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (audioBase64 && mimeType) {
        parts.push({
          inlineData: {
            mimeType,
            data: audioBase64,
          },
        });
        parts.push({
          text: cleanText
            ? `Exact speech transcript hint: "${cleanText}". Listen carefully to the full audio, transcribe word-for-word into "transcript", and extract exact customer, items, and exact amounts without changing words.`
            : `Listen carefully to the audio (Marathi/Hindi/Hinglish/Indian English), transcribe word-for-word into "transcript", and extract exact customer, items, and exact amounts without changing words.`,
        });
      } else {
        parts.push({
          text: `Exact user input: "${cleanText}". Keep "transcript" word-for-word identical to this input, preserve exact item/customer names and exact amounts, and write spokenConfirmation in ${uiLanguage}.`,
        });
      }

      const extractionConfig = {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intent: {
              type: Type.STRING,
              description: 'One of CREATE_RECORD, UPDATE_DRAFT, DELETE_LAST, DAILY_SUMMARY',
            },
            customerName: { type: Type.STRING },
            phone: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  qty: { type: Type.STRING },
                  price: { type: Type.NUMBER },
                },
                required: ['name', 'qty', 'price'],
              },
            },
            totalAmount: { type: Type.NUMBER },
            advancePaid: { type: Type.NUMBER },
            deliveryDate: { type: Type.STRING },
            paymentStatus: {
              type: Type.STRING,
              description: 'Strictly Paid or Pending (Udhaar)',
            },
            detectedLanguage: { type: Type.STRING },
            spokenConfirmation: { type: Type.STRING },
            transcript: { type: Type.STRING },
            confirmSave: { type: Type.BOOLEAN },
          },
          required: [
            'intent',
            'customerName',
            'phone',
            'items',
            'totalAmount',
            'advancePaid',
            'deliveryDate',
            'paymentStatus',
            'detectedLanguage',
            'spokenConfirmation',
          ],
        },
      };

      const parsed = await runGeminiJsonWithFallback(ai, parts, extractionConfig);
      return res.json({ ...parsed, parserMode: 'gemini' });
    } catch (err: unknown) {
      console.error('Gemini extraction error, falling back if text available:', err);
      if (cleanText) {
        const fallback = parseOrderLocally({
          text: cleanText,
          existingDraft,
          uiLanguage,
          todayStats,
        });
        return res.json({
          ...fallback,
          notice: 'Cloud voice assistant was busy, so your order was processed locally.',
        });
      }
      return res.status(503).json({
        error: 'Voice assistant could not connect right now. Please type your order in the box below.',
      });
    }
  });

  // Daily Data Analysis & Business Insights via Gemini (with local fallback when no key)
  app.post('/api/gemini/insights', requireOwner, async (req, res) => {
    const { analytics, recordsSummary, uiLanguage = 'English' } = req.body || {};
    if (!analytics) {
      return res.status(400).json({ error: 'Analytics data is required.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.json(generateLocalInsights({ analytics, uiLanguage }));
    }

    try {
      const systemInstruction = `You are Bolsaathi's Senior Business & Operations Analyst for Indian small businesses, clinics, and civic centers.
Analyze the provided real daily ledger statistics and recent records, and produce concise, actionable insights strictly in ${uiLanguage}.
Do NOT invent fake numbers — only reference numbers present in the input data.
- "headline": 1 crisp summary headline in ${uiLanguage}.
- "highlights": 3 concrete bullet insights covering today's revenue, top items, and collection trends in ${uiLanguage}.
- "udhaarAlert": Specific pending Udhaar status & follow-up priority in ${uiLanguage}.
- "recommendation": 1 practical tip for tomorrow in ${uiLanguage}.
- "spokenSummary": A natural 2-3 sentence spoken briefing strictly in ${uiLanguage} suitable for voice read-back.`;

      const config = {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
            udhaarAlert: { type: Type.STRING },
            recommendation: { type: Type.STRING },
            spokenSummary: { type: Type.STRING },
          },
          required: ['headline', 'highlights', 'udhaarAlert', 'recommendation', 'spokenSummary'],
        },
      };

      const parts = [
        {
          text: `Analytics Summary:\n${JSON.stringify(analytics)}\n\nRecent Records:\n${JSON.stringify(
            recordsSummary || []
          )}`,
        },
      ];

      const parsed = await runGeminiJsonWithFallback(ai, parts, config);
      return res.json(parsed);
    } catch (err: unknown) {
      console.error('Gemini insights fallback:', err);
      return res.json(generateLocalInsights({ analytics, uiLanguage }));
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bolsaathi server running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}. Flushing SQLite WAL and shutting down...`);
    server.close(() => {
      closeDatabase();
      process.exit(0);
    });
    setTimeout(() => {
      closeDatabase();
      process.exit(0);
    }, 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer();
