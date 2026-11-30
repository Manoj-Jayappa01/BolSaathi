import crypto from 'crypto';
import fs from 'fs';
// @ts-ignore Node 22 built-in SQLite module
import { DatabaseSync } from 'node:sqlite';
import path from 'path';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(DATA_DIR, 'bolsaathi.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS owners (
    id TEXT PRIMARY KEY,
    business_name TEXT NOT NULL,
    sector TEXT NOT NULL DEFAULT 'kirana',
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    merchant_upi_id TEXT NOT NULL DEFAULT 'bolsaathi@upi',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    name TEXT NOT NULL,
    normalized_name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS ledger_records (
    receipt_id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    customer_id TEXT,
    created_at_iso TEXT NOT NULL,
    ist_date_time TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    items_summary TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL,
    total_amount REAL NOT NULL,
    advance_paid REAL NOT NULL DEFAULT 0,
    delivery_date TEXT NOT NULL DEFAULT '',
    payment_status TEXT NOT NULL,
    detected_language TEXT NOT NULL,
    spoken_confirmation TEXT NOT NULL DEFAULT '',
    ui_language TEXT NOT NULL DEFAULT 'English',
    sync_status TEXT NOT NULL DEFAULT 'Saved in Database',
    FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS idx_ledger_owner_created
    ON ledger_records(owner_id, created_at_iso DESC);

  CREATE INDEX IF NOT EXISTS idx_customers_owner_name
    ON customers(owner_id, normalized_name);
`);

// Safe migrations if ledger_records existed prior to newer columns
const ledgerColumns = db.prepare(`PRAGMA table_info(ledger_records)`).all() as Array<{ name: string }>;
if (!ledgerColumns.some((col) => col.name === 'customer_id')) {
  db.exec(
    `ALTER TABLE ledger_records ADD COLUMN customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL`
  );
}
if (!ledgerColumns.some((col) => col.name === 'items_summary')) {
  db.exec(`ALTER TABLE ledger_records ADD COLUMN items_summary TEXT NOT NULL DEFAULT ''`);
}
if (!ledgerColumns.some((col) => col.name === 'advance_paid')) {
  db.exec(`ALTER TABLE ledger_records ADD COLUMN advance_paid REAL NOT NULL DEFAULT 0`);
}
if (!ledgerColumns.some((col) => col.name === 'delivery_date')) {
  db.exec(`ALTER TABLE ledger_records ADD COLUMN delivery_date TEXT NOT NULL DEFAULT ''`);
}
db.exec(`CREATE INDEX IF NOT EXISTS idx_ledger_customer ON ledger_records(customer_id);`);

// Safe migration for owners.sector on existing databases
const ownerColumns = db.prepare(`PRAGMA table_info(owners)`).all() as Array<{ name: string }>;
if (!ownerColumns.some((col) => col.name === 'sector')) {
  db.exec(`ALTER TABLE owners ADD COLUMN sector TEXT NOT NULL DEFAULT 'kirana'`);
}

export interface OwnerRow {
  id: string;
  business_name: string;
  sector: string;
  email: string;
  phone: string;
  merchant_upi_id: string;
  created_at: string;
}

export interface CustomerRow {
  id: string;
  owner_id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  total_orders: number;
  total_spent: number;
  total_paid: number;
  pending_udhaar: number;
  last_order_at_iso: string;
  created_at: string;
  updated_at: string;
}

export interface StoredRecordRow {
  receipt_id: string;
  owner_id: string;
  customer_id: string | null;
  created_at_iso: string;
  ist_date_time: string;
  customer_name: string;
  phone: string;
  items_json: string;
  total_amount: number;
  advance_paid: number;
  delivery_date: string;
  payment_status: string;
  detected_language: string;
  spoken_confirmation: string;
  ui_language: string;
  sync_status: string;
}

function normalizeCustomerName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const expectedBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, derivedBuf);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

const ALLOWED_SECTORS = new Set(['kirana', 'tailor', 'clinic', 'repair', 'tiffin']);

export function normalizeDbSector(raw?: string): string {
  const s = (raw || '').trim().toLowerCase();
  return ALLOWED_SECTORS.has(s) ? s : 'kirana';
}

export function createOwner(input: {
  businessName: string;
  sector?: string;
  email: string;
  phone?: string;
  merchantUpiId?: string;
  password: string;
}): OwnerRow {
  const id = `own_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const sector = normalizeDbSector(input.sector);
  const passwordHash = hashPassword(input.password);

  db.prepare(
    `INSERT INTO owners (id, business_name, sector, email, phone, merchant_upi_id, password_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.businessName.trim(),
    sector,
    normalizedEmail,
    (input.phone || '').trim(),
    (input.merchantUpiId || 'bolsaathi@upi').trim(),
    passwordHash,
    now
  );

  return {
    id,
    business_name: input.businessName.trim(),
    sector,
    email: normalizedEmail,
    phone: (input.phone || '').trim(),
    merchant_upi_id: (input.merchantUpiId || 'bolsaathi@upi').trim(),
    created_at: now,
  };
}

export function authenticateOwner(email: string, password: string): OwnerRow | null {
  const normalizedEmail = email.trim().toLowerCase();
  const row = db
    .prepare(
      `SELECT id, business_name, COALESCE(sector, 'kirana') AS sector, email, phone, merchant_upi_id, password_hash, created_at
       FROM owners WHERE email = ?`
    )
    .get(normalizedEmail) as (OwnerRow & { password_hash: string }) | undefined;

  if (!row) return null;
  if (!verifyPassword(password, row.password_hash)) return null;

  return {
    id: row.id,
    business_name: row.business_name,
    sector: normalizeDbSector(row.sector),
    email: row.email,
    phone: row.phone,
    merchant_upi_id: row.merchant_upi_id,
    created_at: row.created_at,
  };
}

export function updateOwnerSector(ownerId: string, sector: string): OwnerRow | null {
  const cleanSector = normalizeDbSector(sector);
  db.prepare(`UPDATE owners SET sector = ? WHERE id = ?`).run(cleanSector, ownerId);
  const row = db
    .prepare(
      `SELECT id, business_name, COALESCE(sector, 'kirana') AS sector, email, phone, merchant_upi_id, created_at
       FROM owners WHERE id = ?`
    )
    .get(ownerId) as OwnerRow | undefined;
  return row ? { ...row, sector: normalizeDbSector(row.sector) } : null;
}

export function createSession(ownerId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
  db.prepare(
    `INSERT INTO sessions (token_hash, owner_id, expires_at, created_at) VALUES (?, ?, ?, ?)`
  ).run(tokenHash, ownerId, expiresAt, new Date().toISOString());
  return rawToken;
}

export function getOwnerBySessionToken(rawToken: string | undefined): OwnerRow | null {
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);
  const row = db
    .prepare(
      `SELECT o.id, o.business_name, COALESCE(o.sector, 'kirana') AS sector, o.email, o.phone, o.merchant_upi_id, o.created_at, s.expires_at
       FROM sessions s
       JOIN owners o ON o.id = s.owner_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as (OwnerRow & { expires_at: number }) | undefined;

  if (!row) return null;
  if (Date.now() > row.expires_at) {
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
    return null;
  }

  return {
    id: row.id,
    business_name: row.business_name,
    sector: normalizeDbSector(row.sector),
    email: row.email,
    phone: row.phone,
    merchant_upi_id: row.merchant_upi_id,
    created_at: row.created_at,
  };
}

export function deleteSession(rawToken: string | undefined): void {
  if (!rawToken) return;
  db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(hashSessionToken(rawToken));
}

export function ensureCustomerForOwner(
  ownerId: string,
  input: { name: string; phone?: string; address?: string; notes?: string }
): string {
  const cleanName = (input.name || '').trim() || 'Walk-in Customer';
  const normalizedName = normalizeCustomerName(cleanName);
  const cleanPhone = (input.phone || '').trim();
  const now = new Date().toISOString();

  let existing: { id: string; phone: string } | undefined;

  if (cleanPhone) {
    existing = db
      .prepare(`SELECT id, phone FROM customers WHERE owner_id = ? AND phone = ? LIMIT 1`)
      .get(ownerId, cleanPhone) as { id: string; phone: string } | undefined;
  }

  if (!existing) {
    existing = db
      .prepare(`SELECT id, phone FROM customers WHERE owner_id = ? AND normalized_name = ? LIMIT 1`)
      .get(ownerId, normalizedName) as { id: string; phone: string } | undefined;
  }

  if (existing) {
    if (cleanPhone && cleanPhone !== existing.phone) {
      db.prepare(`UPDATE customers SET phone = ?, updated_at = ? WHERE id = ? AND owner_id = ?`).run(
        cleanPhone,
        now,
        existing.id,
        ownerId
      );
    } else {
      db.prepare(`UPDATE customers SET updated_at = ? WHERE id = ? AND owner_id = ?`).run(
        now,
        existing.id,
        ownerId
      );
    }
    return existing.id;
  }

  const id = `cust_${crypto.randomUUID()}`;
  db.prepare(
    `INSERT INTO customers (id, owner_id, name, normalized_name, phone, address, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    ownerId,
    cleanName,
    normalizedName,
    cleanPhone,
    (input.address || '').trim(),
    (input.notes || '').trim(),
    now,
    now
  );
  return id;
}

export function backfillMissingCustomers(ownerId: string): void {
  const unlinked = db
    .prepare(
      `SELECT receipt_id, customer_name, phone
       FROM ledger_records
       WHERE owner_id = ? AND customer_id IS NULL`
    )
    .all(ownerId) as Array<{ receipt_id: string; customer_name: string; phone: string }>;

  for (const row of unlinked) {
    const customerId = ensureCustomerForOwner(ownerId, {
      name: row.customer_name,
      phone: row.phone,
    });
    db.prepare(`UPDATE ledger_records SET customer_id = ? WHERE receipt_id = ? AND owner_id = ?`).run(
      customerId,
      row.receipt_id,
      ownerId
    );
  }
}

export function listOwnerCustomers(ownerId: string): CustomerRow[] {
  backfillMissingCustomers(ownerId);
  return db
    .prepare(
      `SELECT
         c.id,
         c.owner_id,
         c.name,
         c.phone,
         c.address,
         c.notes,
         COUNT(l.receipt_id) AS total_orders,
         COALESCE(SUM(l.total_amount), 0) AS total_spent,
         COALESCE(SUM(CASE WHEN l.payment_status = 'Paid' THEN l.total_amount ELSE COALESCE(l.advance_paid, 0) END), 0) AS total_paid,
         COALESCE(SUM(CASE WHEN l.payment_status = 'Pending (Udhaar)' THEN MAX(0, l.total_amount - COALESCE(l.advance_paid, 0)) ELSE 0 END), 0) AS pending_udhaar,
         COALESCE(MAX(l.created_at_iso), '') AS last_order_at_iso,
         c.created_at,
         c.updated_at
       FROM customers c
       LEFT JOIN ledger_records l
         ON l.customer_id = c.id AND l.owner_id = c.owner_id
       WHERE c.owner_id = ?
       GROUP BY c.id
       ORDER BY pending_udhaar DESC, c.updated_at DESC`
    )
    .all(ownerId) as unknown as CustomerRow[];
}

export function upsertOwnerCustomer(
  ownerId: string,
  input: {
    id?: string;
    name: string;
    phone?: string;
    address?: string;
    notes?: string;
  }
): CustomerRow {
  const cleanName = input.name.trim() || 'Walk-in Customer';
  const normalizedName = normalizeCustomerName(cleanName);
  const cleanPhone = (input.phone || '').trim();
  const cleanAddress = (input.address || '').trim();
  const cleanNotes = (input.notes || '').trim();
  const now = new Date().toISOString();

  if (input.id) {
    const existing = db
      .prepare(`SELECT id FROM customers WHERE id = ? AND owner_id = ?`)
      .get(input.id, ownerId) as { id: string } | undefined;

    if (existing) {
      db.prepare(
        `UPDATE customers
         SET name = ?, normalized_name = ?, phone = ?, address = ?, notes = ?, updated_at = ?
         WHERE id = ? AND owner_id = ?`
      ).run(cleanName, normalizedName, cleanPhone, cleanAddress, cleanNotes, now, existing.id, ownerId);

      db.prepare(
        `UPDATE ledger_records
         SET customer_name = ?, phone = CASE WHEN ? != '' THEN ? ELSE phone END
         WHERE customer_id = ? AND owner_id = ?`
      ).run(cleanName, cleanPhone, cleanPhone, existing.id, ownerId);

      const all = listOwnerCustomers(ownerId);
      const found = all.find((c) => c.id === existing.id);
      if (found) return found;
    }
  }

  const matchedId = ensureCustomerForOwner(ownerId, {
    name: cleanName,
    phone: cleanPhone,
    address: cleanAddress,
    notes: cleanNotes,
  });

  db.prepare(
    `UPDATE customers
     SET name = ?, normalized_name = ?, phone = ?, address = ?, notes = ?, updated_at = ?
     WHERE id = ? AND owner_id = ?`
  ).run(cleanName, normalizedName, cleanPhone, cleanAddress, cleanNotes, now, matchedId, ownerId);

  const all = listOwnerCustomers(ownerId);
  const found = all.find((c) => c.id === matchedId);
  if (!found) {
    throw new Error('Failed to load saved customer.');
  }
  return found;
}

export function settleCustomerUdhaar(ownerId: string, customerId: string): number {
  const result = db
    .prepare(
      `UPDATE ledger_records
       SET payment_status = 'Paid'
       WHERE owner_id = ? AND customer_id = ? AND payment_status = 'Pending (Udhaar)'`
    )
    .run(ownerId, customerId);
  db.prepare(`UPDATE customers SET updated_at = ? WHERE id = ? AND owner_id = ?`).run(
    new Date().toISOString(),
    customerId,
    ownerId
  );
  return Number(result.changes || 0);
}

export function deleteOwnerCustomer(ownerId: string, customerId: string): boolean {
  const result = db
    .prepare(`DELETE FROM customers WHERE id = ? AND owner_id = ?`)
    .run(customerId, ownerId);
  return result.changes > 0;
}

export function listOwnerRecords(ownerId: string): StoredRecordRow[] {
  backfillMissingCustomers(ownerId);
  return db
    .prepare(
      `SELECT receipt_id, owner_id, customer_id, created_at_iso, ist_date_time, customer_name, phone,
              items_json, total_amount, COALESCE(advance_paid, 0) AS advance_paid,
              COALESCE(delivery_date, '') AS delivery_date, payment_status, detected_language,
              spoken_confirmation, ui_language, sync_status
       FROM ledger_records
       WHERE owner_id = ?
       ORDER BY created_at_iso DESC`
    )
    .all(ownerId) as unknown as StoredRecordRow[];
}

export function upsertOwnerRecord(
  ownerId: string,
  rec: {
    receiptId: string;
    customerId?: string;
    createdAtIso: string;
    istDateTime: string;
    customerName: string;
    phone: string;
    itemsSummary?: string;
    itemsJson: string;
    totalAmount: number;
    advancePaid?: number;
    deliveryDate?: string;
    paymentStatus: string;
    detectedLanguage: string;
    spokenConfirmation: string;
    uiLanguage: string;
    syncStatus: string;
  }
): string {
  let resolvedCustomerId = rec.customerId;
  if (resolvedCustomerId) {
    const owned = db
      .prepare(`SELECT id FROM customers WHERE id = ? AND owner_id = ?`)
      .get(resolvedCustomerId, ownerId) as { id: string } | undefined;
    if (!owned) {
      resolvedCustomerId = undefined;
    }
  }
  if (!resolvedCustomerId) {
    resolvedCustomerId = ensureCustomerForOwner(ownerId, {
      name: rec.customerName,
      phone: rec.phone,
    });
  }

  let computedSummary = (rec.itemsSummary || '').trim();
  if (!computedSummary) {
    try {
      const parsed = JSON.parse(rec.itemsJson);
      if (Array.isArray(parsed)) {
        computedSummary = parsed
          .map(
            (i: { name?: string; qty?: string; price?: number }) =>
              `${i.name || 'Item'} (${i.qty || '1'}) - ₹${Number(i.price) || 0}`
          )
          .join('; ');
      }
    } catch {
      computedSummary = '';
    }
  }

  const advancePaid = Math.max(0, Number(rec.advancePaid) || 0);
  const deliveryDate = typeof rec.deliveryDate === 'string' ? rec.deliveryDate.trim() : '';

  db.prepare(
    `INSERT INTO ledger_records (
       receipt_id, owner_id, customer_id, created_at_iso, ist_date_time, customer_name, phone,
       items_summary, items_json, total_amount, advance_paid, delivery_date, payment_status,
       detected_language, spoken_confirmation, ui_language, sync_status
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(receipt_id) DO UPDATE SET
       customer_id = excluded.customer_id,
       customer_name = excluded.customer_name,
       phone = excluded.phone,
       items_summary = excluded.items_summary,
       items_json = excluded.items_json,
       total_amount = excluded.total_amount,
       advance_paid = excluded.advance_paid,
       delivery_date = excluded.delivery_date,
       payment_status = excluded.payment_status,
       detected_language = excluded.detected_language,
       spoken_confirmation = excluded.spoken_confirmation,
       ui_language = excluded.ui_language,
       sync_status = excluded.sync_status
     WHERE ledger_records.owner_id = excluded.owner_id`
  ).run(
    rec.receiptId,
    ownerId,
    resolvedCustomerId,
    rec.createdAtIso,
    rec.istDateTime,
    rec.customerName,
    rec.phone,
    computedSummary,
    rec.itemsJson,
    rec.totalAmount,
    advancePaid,
    deliveryDate,
    rec.paymentStatus,
    rec.detectedLanguage,
    rec.spokenConfirmation,
    rec.uiLanguage,
    rec.syncStatus
  );

  return resolvedCustomerId;
}

export function upsertOwnerRecordsBulk(
  ownerId: string,
  records: Array<{
    receiptId: string;
    customerId?: string;
    createdAtIso: string;
    istDateTime: string;
    customerName: string;
    phone: string;
    itemsSummary?: string;
    itemsJson: string;
    totalAmount: number;
    advancePaid?: number;
    deliveryDate?: string;
    paymentStatus: string;
    detectedLanguage: string;
    spokenConfirmation: string;
    uiLanguage: string;
    syncStatus: string;
  }>
): number {
  db.exec('BEGIN');
  try {
    let count = 0;
    for (const rec of records) {
      upsertOwnerRecord(ownerId, rec);
      count += 1;
    }
    db.exec('COMMIT');
    return count;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function updateOwnerRecordStatus(
  ownerId: string,
  receiptId: string,
  paymentStatus: 'Paid' | 'Pending (Udhaar)'
): boolean {
  const result = db
    .prepare(
      `UPDATE ledger_records
       SET payment_status = ?
       WHERE receipt_id = ? AND owner_id = ?`
    )
    .run(paymentStatus, receiptId, ownerId);
  return result.changes > 0;
}

export function deleteOwnerRecord(ownerId: string, receiptId: string): boolean {
  const result = db
    .prepare(`DELETE FROM ledger_records WHERE receipt_id = ? AND owner_id = ?`)
    .run(receiptId, ownerId);
  return result.changes > 0;
}

function formatIstForSeed(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function isoDateOffsetIst(daysOffset: number): string {
  const target = new Date(Date.now() + daysOffset * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(target);
}

export function seedDemoOwnerIfNeeded(): void {
  const now = Date.now();
  const twoDaysAgo = new Date(now - 2 * 86400000);
  const twoHoursAgo = new Date(now - 2 * 3600000);
  const thirtyMinsAgo = new Date(now - 30 * 60000);

  const sectorDemoSeeds = [
    {
      email: 'demo@bolsaathi.app',
      businessName: 'Mahalaxmi Kirana Store (Demo)',
      sector: 'kirana',
      phone: '9822011223',
      merchantUpiId: 'mahalaxmi@upi',
      orders: [
        {
          receiptId: 'BS-DEMO-101',
          createdAtIso: twoDaysAgo.toISOString(),
          istDateTime: formatIstForSeed(twoDaysAgo),
          customerName: 'राजेश कुलकर्णी',
          phone: '9823012345',
          itemsJson: JSON.stringify([
            { name: 'गव्हाचे पीठ', qty: '10 किलो', price: 450 },
            { name: 'तूर डाळ', qty: '3 किलो', price: 480 },
            { name: 'शेंगदाणा तेल', qty: '3 लिटर', price: 570 },
          ]),
          totalAmount: 1500,
          advancePaid: 500,
          deliveryDate: isoDateOffsetIst(-1),
          paymentStatus: 'Pending (Udhaar)',
          detectedLanguage: 'Marathi',
          spokenConfirmation:
            'राजेश कुलकर्णी यांच्यासाठी गव्हाचे पीठ, तूर डाळ व तेल, एकूण 1500 रुपये, अ‍ॅडव्हान्स 500 रुपये, बाकी 1000 रुपये.',
          uiLanguage: 'मराठी',
          syncStatus: 'Saved in Database',
        },
        {
          receiptId: 'BS-DEMO-102',
          createdAtIso: twoHoursAgo.toISOString(),
          istDateTime: formatIstForSeed(twoHoursAgo),
          customerName: 'सुनीता देशमुख',
          phone: '9765432109',
          itemsJson: JSON.stringify([
            { name: 'इंद्रायणी तांदूळ', qty: '5 किलो', price: 350 },
            { name: 'चहा पत्ती', qty: '500 ग्राम', price: 340 },
            { name: 'पोहे', qty: '2 किलो', price: 160 },
          ]),
          totalAmount: 850,
          advancePaid: 850,
          deliveryDate: isoDateOffsetIst(0),
          paymentStatus: 'Paid',
          detectedLanguage: 'Marathi',
          spokenConfirmation:
            'सुनीता देशमुख यांच्यासाठी तांदूळ, चहा पत्ती आणि पोहे, एकूण 850 रुपये पूर्ण जमा झाले.',
          uiLanguage: 'मराठी',
          syncStatus: 'Saved in Database',
        },
        {
          receiptId: 'BS-DEMO-103',
          createdAtIso: thirtyMinsAgo.toISOString(),
          istDateTime: formatIstForSeed(thirtyMinsAgo),
          customerName: 'अमोल शिंदे',
          phone: '9890112233',
          itemsJson: JSON.stringify([
            { name: 'साखर', qty: '10 किलो', price: 450 },
            { name: 'बेसन पीठ', qty: '5 किलो', price: 550 },
          ]),
          totalAmount: 1000,
          advancePaid: 300,
          deliveryDate: isoDateOffsetIst(3),
          paymentStatus: 'Pending (Udhaar)',
          detectedLanguage: 'Marathi',
          spokenConfirmation:
            'अमोल शिंदे यांच्यासाठी साखर आणि बेसन पीठ, एकूण 1000 रुपये, अ‍ॅडव्हान्स 300 रुपये, बाकी 700 रुपये.',
          uiLanguage: 'मराठी',
          syncStatus: 'Saved in Database',
        },
      ],
    },
    {
      email: 'tailor.demo@bolsaathi.app',
      businessName: 'Shree Ganesh Tailors & Boutique (Demo)',
      sector: 'tailor',
      phone: '9822114455',
      merchantUpiId: 'ganeshtailors@upi',
      orders: [
        {
          receiptId: 'BS-TLR-201',
          createdAtIso: twoDaysAgo.toISOString(),
          istDateTime: formatIstForSeed(twoDaysAgo),
          customerName: 'राजेश कुलकर्णी',
          phone: '9823012345',
          itemsJson: JSON.stringify([
            { name: 'कुर्ता शिलाई', qty: '2 नग', price: 900 },
            { name: 'पायजामा शिलाई', qty: '2 नग', price: 600 },
          ]),
          totalAmount: 1500,
          advancePaid: 500,
          deliveryDate: isoDateOffsetIst(-1),
          paymentStatus: 'Pending (Udhaar)',
          detectedLanguage: 'Marathi',
          spokenConfirmation:
            'राजेश कुलकर्णी यांच्यासाठी कुर्ता आणि पायजामा शिलाई, एकूण 1500 रुपये, अ‍ॅडव्हान्स 500 रुपये, बाकी 1000 रुपये.',
          uiLanguage: 'मराठी',
          syncStatus: 'Saved in Database',
        },
        {
          receiptId: 'BS-TLR-202',
          createdAtIso: twoHoursAgo.toISOString(),
          istDateTime: formatIstForSeed(twoHoursAgo),
          customerName: 'प्रियांका मोरे',
          phone: '9850123456',
          itemsJson: JSON.stringify([
            { name: 'डिझायनर ब्लाउज शिलाई', qty: '3 नग', price: 1800 },
            { name: 'साडी पिको फॉल', qty: '2 नग', price: 300 },
          ]),
          totalAmount: 2100,
          advancePaid: 1000,
          deliveryDate: isoDateOffsetIst(2),
          paymentStatus: 'Pending (Udhaar)',
          detectedLanguage: 'Marathi',
          spokenConfirmation:
            'प्रियांका मोरे यांच्यासाठी ब्लाउज शिलाई आणि पिको फॉल, एकूण 2100 रुपये, अ‍ॅडव्हान्स 1000 रुपये, बाकी 1100 रुपये.',
          uiLanguage: 'मराठी',
          syncStatus: 'Saved in Database',
        },
        {
          receiptId: 'BS-TLR-203',
          createdAtIso: thirtyMinsAgo.toISOString(),
          istDateTime: formatIstForSeed(thirtyMinsAgo),
          customerName: 'संदीप चव्हाण',
          phone: '9766554433',
          itemsJson: JSON.stringify([
            { name: 'फॉर्मल पॅन्ट शर्ट फिटिंग', qty: '2 जोड', price: 700 },
          ]),
          totalAmount: 700,
          advancePaid: 700,
          deliveryDate: isoDateOffsetIst(0),
          paymentStatus: 'Paid',
          detectedLanguage: 'Marathi',
          spokenConfirmation:
            'संदीप चव्हाण यांच्यासाठी पॅन्ट शर्ट फिटिंग, एकूण 700 रुपये पूर्ण जमा झाले.',
          uiLanguage: 'मराठी',
          syncStatus: 'Saved in Database',
        },
      ],
    },
    {
      email: 'clinic.demo@bolsaathi.app',
      businessName: 'Sahyadri Clinic & Medicals (Demo)',
      sector: 'clinic',
      phone: '9822336677',
      merchantUpiId: 'sahyadriclinic@upi',
      orders: [
        {
          receiptId: 'BS-CLN-301',
          createdAtIso: twoDaysAgo.toISOString(),
          istDateTime: formatIstForSeed(twoDaysAgo),
          customerName: 'राहुल गायकवाड',
          phone: '9823445566',
          itemsJson: JSON.stringify([
            { name: 'फिजिओथेरपी सेशन', qty: '4 वेळा', price: 1600 },
          ]),
          totalAmount: 1600,
          advancePaid: 600,
          deliveryDate: isoDateOffsetIst(-1),
          paymentStatus: 'Pending (Udhaar)',
          detectedLanguage: 'Marathi',
          spokenConfirmation:
            'राहुल गायकवाड यांच्यासाठी फिजिओथेरपी सेशन, एकूण 1600 रुपये, अ‍ॅडव्हान्स 600 रुपये, बाकी 1000 रुपये.',
          uiLanguage: 'मराठी',
          syncStatus: 'Saved in Database',
        },
        {
          receiptId: 'BS-CLN-302',
          createdAtIso: twoHoursAgo.toISOString(),
          istDateTime: formatIstForSeed(twoHoursAgo),
          customerName: 'मनीषा सावंत',
          phone: '9890223344',
          itemsJson: JSON.stringify([
            { name: 'ताप व खोकला औषध कोर्स', qty: '5 दिवस', price: 420 },
          ]),
          totalAmount: 420,
          advancePaid: 420,
          deliveryDate: isoDateOffsetIst(0),
          paymentStatus: 'Paid',
          detectedLanguage: 'Marathi',
          spokenConfirmation:
            'मनीषा सावंत यांच्यासाठी औषध कोर्स, एकूण 420 रुपये पूर्ण जमा झाले.',
          uiLanguage: 'मराठी',
          syncStatus: 'Saved in Database',
        },
        {
          receiptId: 'BS-CLN-303',
          createdAtIso: thirtyMinsAgo.toISOString(),
          istDateTime: formatIstForSeed(thirtyMinsAgo),
          customerName: 'विठ्ठलराव कदम',
          phone: '9765112299',
          itemsJson: JSON.stringify([
            { name: 'डॉक्टर तपासणी शुल्क', qty: '1 भेट', price: 300 },
            { name: 'रक्त तपासणी CBC', qty: '1 टेस्ट', price: 450 },
          ]),
          totalAmount: 750,
          advancePaid: 300,
          deliveryDate: isoDateOffsetIst(2),
          paymentStatus: 'Pending (Udhaar)',
          detectedLanguage: 'Marathi',
          spokenConfirmation:
            'विठ्ठलराव कदम यांच्यासाठी तपासणी आणि रक्त चाचणी, एकूण 750 रुपये, अ‍ॅडव्हान्स 300 रुपये, बाकी 450 रुपये.',
          uiLanguage: 'मराठी',
          syncStatus: 'Saved in Database',
        },
      ],
    },
    {
      email: 'repair.demo@bolsaathi.app',
      businessName: 'Om Sai Mobile & Repair (Demo)',
      sector: 'repair',
      phone: '9822998877',
      merchantUpiId: 'omsairepair@upi',
      orders: [
        {
          receiptId: 'BS-RPR-401',
          createdAtIso: twoDaysAgo.toISOString(),
          istDateTime: formatIstForSeed(twoDaysAgo),
          customerName: 'ओंकार भोसले',
          phone: '9823778899',
          itemsJson: JSON.stringify([
            { name: 'मोबाईल डिस्प्ले रिप्लेसमेंट', qty: '1 नग', price: 2400 },
            { name: 'टेम्पर्ड ग्लास', qty: '1 नग', price: 200 },
          ]),
          totalAmount: 2600,
          advancePaid: 1000,
          deliveryDate: isoDateOffsetIst(-1),
          paymentStatus: 'Pending (Udhaar)',
          detectedLanguage: 'Marathi',
          spokenConfirmation:
            'ओंकार भोसले यांच्यासाठी मोबाईल डिस्प्ले व ग्लास, एकूण 2600 रुपये, अ‍ॅडव्हान्स 1000 रुपये, बाकी 1600 रुपये.',
          uiLanguage: 'मराठी',
          syncStatus: 'Saved in Database',
        },
        {
          receiptId: 'BS-RPR-402',
          createdAtIso: twoHoursAgo.toISOString(),
          istDateTime: formatIstForSeed(twoHoursAgo),
          customerName: 'अनिता पवार',
          phone: '9850887766',
          itemsJson: JSON.stringify([
            { name: 'मिक्सर मोटर वाइंडिंग', qty: '1 नग', price: 550 },
          ]),
          totalAmount: 550,
          advancePaid: 550,
          deliveryDate: isoDateOffsetIst(0),
          paymentStatus: 'Paid',
          detectedLanguage: 'Marathi',
          spokenConfirmation:
            'अनिता पवार यांच्यासाठी मिक्सर मोटर वाइंडिंग, एकूण 550 रुपये पूर्ण जमा झाले.',
          uiLanguage: 'मराठी',
          syncStatus: 'Saved in Database',
        },
        {
          receiptId: 'BS-RPR-403',
          createdAtIso: thirtyMinsAgo.toISOString(),
          istDateTime: formatIstForSeed(thirtyMinsAgo),
          customerName: 'निखिल देसाई',
          phone: '9766112200',
          itemsJson: JSON.stringify([
            { name: 'लॅपटॉप सर्व्हिसिंग व SSD', qty: '1 नग', price: 3200 },
          ]),
          totalAmount: 3200,
          advancePaid: 1200,
          deliveryDate: isoDateOffsetIst(3),
          paymentStatus: 'Pending (Udhaar)',
          detectedLanguage: 'Marathi',
          spokenConfirmation:
            'निखिल देसाई यांच्यासाठी लॅपटॉप सर्व्हिसिंग व SSD, एकूण 3200 रुपये, अ‍ॅडव्हान्स 1200 रुपये, बाकी 2000 रुपये.',
          uiLanguage: 'मराठी',
          syncStatus: 'Saved in Database',
        },
      ],
    },
  ];

  for (const seed of sectorDemoSeeds) {
    const existing = db
      .prepare(`SELECT id FROM owners WHERE email = ?`)
      .get(seed.email) as { id: string } | undefined;

    if (existing) continue;

    const owner = createOwner({
      businessName: seed.businessName,
      sector: seed.sector,
      email: seed.email,
      phone: seed.phone,
      merchantUpiId: seed.merchantUpiId,
      password: 'demo1234',
    });

    upsertOwnerRecordsBulk(owner.id, seed.orders);
  }
}

export function getDatabaseInfo() {
  return {
    dataDir: DATA_DIR,
    dbPath: DB_PATH,
    walPath: `${DB_PATH}-wal`,
    shmPath: `${DB_PATH}-shm`,
  };
}

export function checkDatabaseHealth(): boolean {
  try {
    const row = db.prepare('SELECT 1 AS ok').get() as { ok?: number } | undefined;
    return row?.ok === 1;
  } catch {
    return false;
  }
}

export function closeDatabase(): void {
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // Ignore checkpoint failure during shutdown
  }
  try {
    db.close();
  } catch {
    // Ignore already-closed database
  }
}
