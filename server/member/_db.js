// Shared Cloudflare D1 + Security utilities for Enzo Enterprise Member Warranty Portal

const MEMBER_COOKIE_NAME = 'enzo_member_session';
const MEMBER_SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours
const PBKDF2_ITERATIONS = 100000;

let schemaInitPromise = null;

export function getMemberDb(env) {
  return env?.MEMBER_DB || null;
}

export async function ensureMemberTables(db) {
  if (!db) throw new Error('MEMBER_DB 未綁定');
  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      await db.batch([
        db.prepare(`
          CREATE TABLE IF NOT EXISTS members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            company_name TEXT NOT NULL,
            tax_id TEXT NOT NULL DEFAULT '',
            contact_name TEXT NOT NULL DEFAULT '',
            contact_email TEXT NOT NULL DEFAULT '',
            contact_phone TEXT NOT NULL DEFAULT '',
            account_manager TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT '',
            is_active INTEGER NOT NULL DEFAULT 1,
            pwd_version INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            last_login_at TEXT DEFAULT NULL
          )
        `),
        db.prepare(`
          CREATE TABLE IF NOT EXISTS equipment_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            member_id INTEGER NOT NULL,
            order_no TEXT NOT NULL DEFAULT '',
            customer_po TEXT NOT NULL DEFAULT '',
            invoice_no TEXT NOT NULL DEFAULT '',
            order_notes TEXT NOT NULL DEFAULT '',
            brand TEXT NOT NULL,
            model TEXT NOT NULL,
            product_url TEXT NOT NULL DEFAULT '',
            quantity INTEGER NOT NULL DEFAULT 1,
            serial_number TEXT NOT NULL DEFAULT '',
            location TEXT NOT NULL DEFAULT '',
            purchase_date TEXT NOT NULL,
            warranty_months INTEGER NOT NULL DEFAULT 12,
            warranty_end_date TEXT NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
          )
        `),
        db.prepare('CREATE INDEX IF NOT EXISTS idx_members_username ON members(username)'),
        db.prepare('CREATE INDEX IF NOT EXISTS idx_equipment_member_id ON equipment_records(member_id)'),
        db.prepare('CREATE INDEX IF NOT EXISTS idx_equipment_warranty_end ON equipment_records(warranty_end_date)'),
      ]);
      // Safe non-destructive auto-migration for existing D1 tables
      const cols = await db.prepare('PRAGMA table_info(equipment_records)').all();
      const colNames = new Set((cols?.results || []).map((c) => c.name));
      if (!colNames.has('order_no')) {
        await db.prepare("ALTER TABLE equipment_records ADD COLUMN order_no TEXT NOT NULL DEFAULT ''").run();
      }
      if (!colNames.has('customer_po')) {
        await db.prepare("ALTER TABLE equipment_records ADD COLUMN customer_po TEXT NOT NULL DEFAULT ''").run();
      }
      if (!colNames.has('invoice_no')) {
        await db.prepare("ALTER TABLE equipment_records ADD COLUMN invoice_no TEXT NOT NULL DEFAULT ''").run();
      }
      if (!colNames.has('order_notes')) {
        await db.prepare("ALTER TABLE equipment_records ADD COLUMN order_notes TEXT NOT NULL DEFAULT ''").run();
      }
      await db.prepare('CREATE INDEX IF NOT EXISTS idx_equipment_order_no ON equipment_records(member_id, order_no)').run();
      await db.batch([
        db.prepare(`
          CREATE TABLE IF NOT EXISTS repair_tickets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ticket_no TEXT NOT NULL UNIQUE,
            member_id INTEGER NOT NULL,
            equipment_id INTEGER DEFAULT NULL,
            order_no TEXT NOT NULL DEFAULT '',
            customer_po TEXT NOT NULL DEFAULT '',
            invoice_no TEXT NOT NULL DEFAULT '',
            brand TEXT NOT NULL DEFAULT '',
            model TEXT NOT NULL DEFAULT '',
            serial_number TEXT NOT NULL DEFAULT '',
            location TEXT NOT NULL DEFAULT '',
            warranty_status TEXT NOT NULL DEFAULT '',
            warranty_end_date TEXT NOT NULL DEFAULT '',
            issue_type TEXT NOT NULL DEFAULT '設備故障報修',
            urgency TEXT NOT NULL DEFAULT '一般',
            contact_name TEXT NOT NULL DEFAULT '',
            contact_phone TEXT NOT NULL DEFAULT '',
            contact_email TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'open',
            admin_reply TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
          )
        `),
        db.prepare('CREATE INDEX IF NOT EXISTS idx_tickets_member_id ON repair_tickets(member_id)'),
        db.prepare('CREATE INDEX IF NOT EXISTS idx_tickets_status ON repair_tickets(status)'),
      ]);
    })().catch((err) => {
      schemaInitPromise = null;
      throw err;
    });
  }
  await schemaInitPromise;
}

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function constantTimeEqualBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function hashPassword(password) {
  const plain = String(password || '');
  if (plain.length < 6) throw new Error('密碼長度至少需 6 個字元');
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(plain),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64Url(salt)}$${toBase64Url(new Uint8Array(derived))}`;
}

export async function verifyPassword(password, storedHash) {
  try {
    const parts = String(storedHash || '').split('$');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
    const iterations = Number(parts[1]);
    if (!Number.isFinite(iterations) || iterations < 10000 || iterations > 500000) return false;
    const salt = fromBase64Url(parts[2]);
    const expected = fromBase64Url(parts[3]);
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(String(password || '')),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
        keyMaterial,
        expected.length * 8
      )
    );
    return constantTimeEqualBytes(derived, expected);
  } catch {
    return false;
  }
}

export function generateRandomPassword(length = 10) {
  // Unambiguous character set (excludes 0/O, 1/l/I)
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function normalizeUsername(raw) {
  return String(raw || '').trim().toLowerCase();
}

export function isValidUsername(username) {
  return /^[a-z0-9._@-]{3,64}$/.test(username);
}

async function getMemberSigningKey(env) {
  const secret =
    env.MEMBER_SESSION_SECRET ||
    env.SESSION_SECRET ||
    (env.ADMIN_PASSWORD ? `${env.ADMIN_PASSWORD}::enzo-member-v1` : 'enzo-member-fallback-key-configure-secret');
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) map[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return map;
}

export async function createMemberSessionCookie(env, request, member) {
  const exp = Math.floor(Date.now() / 1000) + MEMBER_SESSION_TTL_SECONDS;
  const nonceBytes = new Uint8Array(10);
  crypto.getRandomValues(nonceBytes);
  const payload = `${member.id}.${member.pwd_version || 1}.${exp}.${toBase64Url(nonceBytes)}`;
  const key = await getMemberSigningKey(env);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  const token = `${payload}.${toBase64Url(new Uint8Array(sig))}`;
  const isHttps = new URL(request.url).protocol === 'https:';
  const secureAttr = isHttps ? '; Secure' : '';
  return `${MEMBER_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${MEMBER_SESSION_TTL_SECONDS}${secureAttr}`;
}

export function clearMemberSessionCookie(request) {
  const isHttps = new URL(request.url).protocol === 'https:';
  const secureAttr = isHttps ? '; Secure' : '';
  return `${MEMBER_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secureAttr}`;
}

export async function verifyMemberSession(request, env) {
  const db = getMemberDb(env);
  if (!db) return null;
  const cookies = parseCookies(request.headers.get('Cookie'));
  const token = cookies[MEMBER_COOKIE_NAME];
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 5) return null;
  const [idStr, verStr, expStr, nonce, sigStr] = parts;
  const memberId = Number(idStr);
  const pwdVersion = Number(verStr);
  const exp = Number(expStr);
  if (!Number.isInteger(memberId) || memberId <= 0) return null;
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return null;

  try {
    const key = await getMemberSigningKey(env);
    const sigBytes = fromBase64Url(sigStr);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      new TextEncoder().encode(`${idStr}.${verStr}.${expStr}.${nonce}`)
    );
    if (!valid) return null;

    await ensureMemberTables(db);
    const member = await db
      .prepare(
        `SELECT id, username, company_name, tax_id, contact_name, contact_email, contact_phone,
                account_manager, is_active, pwd_version, created_at, last_login_at
         FROM members WHERE id = ?`
      )
      .bind(memberId)
      .first();

    if (!member || Number(member.is_active) !== 1) return null;
    if (Number(member.pwd_version || 1) !== pwdVersion) return null;
    return member;
  } catch {
    return null;
  }
}

export function isValidIsoDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(str || ''))) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function computeWarrantyEndDate(purchaseDate, warrantyMonths) {
  if (!isValidIsoDate(purchaseDate)) return '';
  const months = Math.max(0, Math.min(240, Math.round(Number(warrantyMonths) || 0)));
  const [y, m, d] = purchaseDate.split('-').map(Number);
  const totalMonths = (m - 1) + months;
  const targetYear = y + Math.floor(totalMonths / 12);
  const targetMonth = totalMonths % 12;
  // Clamp day to end of target month (e.g. Jan 31 + 1 month -> Feb 28/29)
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const targetDay = Math.min(d, lastDay);
  const mm = String(targetMonth + 1).padStart(2, '0');
  const dd = String(targetDay).padStart(2, '0');
  return `${targetYear}-${mm}-${dd}`;
}

export function sanitizeProductUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  // Allow relative product paths or enzo.com.tw HTTPS links only
  if (/^[a-zA-Z0-9._/-]+(?:\.html)?$/.test(s) && !s.startsWith('//')) {
    return s.replace(/^\/+/, '');
  }
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' && (u.hostname === 'enzo.com.tw' || u.hostname === 'www.enzo.com.tw')) {
      return u.pathname.replace(/^\/+/, '');
    }
  } catch {}
  return '';
}

export function computeWarrantyMeta(warrantyEndDate) {
  const todayUtc = new Date();
  const todayMs = Date.UTC(todayUtc.getUTCFullYear(), todayUtc.getUTCMonth(), todayUtc.getUTCDate());
  if (!isValidIsoDate(warrantyEndDate)) {
    return { status: 'unknown', daysRemaining: null };
  }
  const [y, m, d] = warrantyEndDate.split('-').map(Number);
  const endMs = Date.UTC(y, m - 1, d);
  const daysRemaining = Math.floor((endMs - todayMs) / 86400000);
  if (daysRemaining < 0) return { status: 'expired', daysRemaining };
  if (daysRemaining <= 90) return { status: 'expiring', daysRemaining };
  return { status: 'active', daysRemaining };
}
