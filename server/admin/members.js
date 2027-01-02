// Admin API endpoints for managing Enterprise Member Accounts & Equipment Warranty Records
// Strictly protected by existing Enzo Admin session (verifySession)
import { jsonResponse, verifySession } from './_utils.js';
import {
  getMemberDb,
  ensureMemberTables,
  normalizeUsername,
  isValidUsername,
  hashPassword,
  generateRandomPassword,
  isValidIsoDate,
  computeWarrantyEndDate,
  sanitizeProductUrl,
  computeWarrantyMeta,
} from '../member/_db.js';

function dbMissingResponse() {
  return jsonResponse(
    {
      error: '尚未於 Cloudflare Workers 綁定 MEMBER_DB（D1 資料庫）。請至 Cloudflare Dashboard → Workers & Pages → enzoroom-site → Settings → Bindings 新增 D1 綁定，變數名稱填 MEMBER_DB。',
      dbConfigured: false,
      setupRequired: true,
    },
    503
  );
}

async function requireAdmin(request, env) {
  const ok = await verifySession(request, env);
  if (!ok) return jsonResponse({ error: '未授權，請重新登入管理後台' }, 401);
  return null;
}

// ==================== MEMBERS CRUD ====================

export async function onAdminListMembers({ request, env }) {
  const unauth = await requireAdmin(request, env);
  if (unauth) return unauth;

  const db = getMemberDb(env);
  if (!db) {
    return jsonResponse({ dbConfigured: false, members: [] });
  }

  await ensureMemberTables(db);
  const { results } = await db
    .prepare(
      `SELECT
         m.id, m.username, m.company_name, m.tax_id, m.contact_name,
         m.contact_email, m.contact_phone, m.account_manager, m.notes,
         m.is_active, m.created_at, m.updated_at, m.last_login_at,
         COUNT(e.id) AS record_count,
         COALESCE(SUM(e.quantity), 0) AS unit_count,
         SUM(CASE WHEN e.warranty_end_date >= date('now') AND e.warranty_end_date <= date('now', '+90 day') THEN 1 ELSE 0 END) AS expiring_count
       FROM members m
       LEFT JOIN equipment_records e ON e.member_id = m.id
       GROUP BY m.id
       ORDER BY m.id DESC`
    )
    .all();

  return jsonResponse({
    dbConfigured: true,
    members: (results || []).map((m) => ({
      id: m.id,
      username: m.username,
      companyName: m.company_name,
      taxId: m.tax_id || '',
      contactName: m.contact_name || '',
      contactEmail: m.contact_email || '',
      contactPhone: m.contact_phone || '',
      accountManager: m.account_manager || '',
      notes: m.notes || '',
      isActive: Number(m.is_active) === 1,
      createdAt: m.created_at,
      updatedAt: m.updated_at,
      lastLoginAt: m.last_login_at,
      recordCount: Number(m.record_count) || 0,
      unitCount: Number(m.unit_count) || 0,
      expiringCount: Number(m.expiring_count) || 0,
    })),
  });
}

export async function onAdminCreateMember({ request, env }) {
  const unauth = await requireAdmin(request, env);
  if (unauth) return unauth;

  const db = getMemberDb(env);
  if (!db) return dbMissingResponse();

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請求格式錯誤' }, 400);
  }

  const username = normalizeUsername(body?.username);
  const companyName = String(body?.companyName || '').trim();
  if (!username || !isValidUsername(username)) {
    return jsonResponse({ error: '登入帳號格式不正確（請使用 3–64 位英數字、. _ - 或 @）' }, 400);
  }
  if (!companyName) {
    return jsonResponse({ error: '請填寫客戶公司名稱' }, 400);
  }

  const rawPassword = String(body?.password || '').trim();
  const initialPassword = rawPassword || generateRandomPassword(10);
  if (initialPassword.length < 6 || initialPassword.length > 72) {
    return jsonResponse({ error: '密碼長度需介於 6 至 72 個字元' }, 400);
  }

  await ensureMemberTables(db);
  const existing = await db.prepare('SELECT id FROM members WHERE username = ?').bind(username).first();
  if (existing) {
    return jsonResponse({ error: `帳號「${username}」已存在，請使用其他帳號名稱` }, 409);
  }

  const passwordHash = await hashPassword(initialPassword);
  const isActive = body?.isActive === false ? 0 : 1;

  const insertRes = await db
    .prepare(
      `INSERT INTO members (
         username, password_hash, company_name, tax_id, contact_name,
         contact_email, contact_phone, account_manager, notes, is_active
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      username,
      passwordHash,
      companyName,
      String(body?.taxId || '').trim(),
      String(body?.contactName || '').trim(),
      String(body?.contactEmail || '').trim(),
      String(body?.contactPhone || '').trim(),
      String(body?.accountManager || '').trim(),
      String(body?.notes || '').trim(),
      isActive
    )
    .run();

  const newId = insertRes.meta?.last_row_id;
  return jsonResponse(
    {
      ok: true,
      id: newId,
      username,
      initialPassword,
    },
    201
  );
}

export async function onAdminUpdateMember({ request, env }) {
  const unauth = await requireAdmin(request, env);
  if (unauth) return unauth;

  const db = getMemberDb(env);
  if (!db) return dbMissingResponse();

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請求格式錯誤' }, 400);
  }

  const id = Number(body?.id);
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ error: '缺少有效的會員 ID' }, 400);
  }

  await ensureMemberTables(db);
  const existing = await db.prepare('SELECT id, username, pwd_version FROM members WHERE id = ?').bind(id).first();
  if (!existing) {
    return jsonResponse({ error: '找不到此企業客戶帳號' }, 404);
  }

  // Optional password reset action
  if (body?.resetPassword) {
    const requestedPwd = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';
    const newPassword = requestedPwd || generateRandomPassword(10);
    if (newPassword.length < 6 || newPassword.length > 72) {
      return jsonResponse({ error: '新密碼長度需介於 6 至 72 個字元' }, 400);
    }
    const newHash = await hashPassword(newPassword);
    const nextVer = Number(existing.pwd_version || 1) + 1;
    await db
      .prepare(`UPDATE members SET password_hash = ?, pwd_version = ?, updated_at = datetime('now') WHERE id = ?`)
      .bind(newHash, nextVer, id)
      .run();
    return jsonResponse({ ok: true, id, username: existing.username, newPassword });
  }

  const companyName = String(body?.companyName || '').trim();
  if (!companyName) {
    return jsonResponse({ error: '公司名稱不可為空' }, 400);
  }

  const isActive = body?.isActive === false ? 0 : 1;
  await db
    .prepare(
      `UPDATE members
       SET company_name = ?, tax_id = ?, contact_name = ?, contact_email = ?,
           contact_phone = ?, account_manager = ?, notes = ?, is_active = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(
      companyName,
      String(body?.taxId || '').trim(),
      String(body?.contactName || '').trim(),
      String(body?.contactEmail || '').trim(),
      String(body?.contactPhone || '').trim(),
      String(body?.accountManager || '').trim(),
      String(body?.notes || '').trim(),
      isActive,
      id
    )
    .run();

  return jsonResponse({ ok: true, id });
}

export async function onAdminDeleteMember({ request, env }) {
  const unauth = await requireAdmin(request, env);
  if (unauth) return unauth;

  const db = getMemberDb(env);
  if (!db) return dbMissingResponse();

  const url = new URL(request.url);
  const id = Number(url.searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ error: '缺少有效的會員 ID' }, 400);
  }

  await ensureMemberTables(db);
  await db.batch([
    db.prepare('DELETE FROM equipment_records WHERE member_id = ?').bind(id),
    db.prepare('DELETE FROM members WHERE id = ?').bind(id),
  ]);

  return jsonResponse({ ok: true, deletedId: id });
}

// ==================== EQUIPMENT & WARRANTY RECORDS CRUD ====================

function normalizeEquipmentInput(raw) {
  const brand = String(raw?.brand || '').trim();
  const model = String(raw?.model || '').trim();
  const purchaseDate = String(raw?.purchaseDate || '').trim();
  const warrantyMonths = Math.max(0, Math.min(240, Math.round(Number(raw?.warrantyMonths ?? 12))));
  let warrantyEndDate = String(raw?.warrantyEndDate || '').trim();

  if (!brand) throw new Error('請填寫設備品牌');
  if (!model) throw new Error('請填寫設備型號');
  if (!isValidIsoDate(purchaseDate)) throw new Error(`採購日期格式錯誤（需 YYYY-MM-DD）：${purchaseDate}`);

  if (!warrantyEndDate) {
    warrantyEndDate = computeWarrantyEndDate(purchaseDate, warrantyMonths);
  } else if (!isValidIsoDate(warrantyEndDate)) {
    throw new Error(`保固到期日格式錯誤（需 YYYY-MM-DD）：${warrantyEndDate}`);
  }

  const quantity = Math.max(1, Math.min(9999, Math.round(Number(raw?.quantity) || 1)));

  return {
    orderNo: String(raw?.orderNo || '').trim(),
    customerPo: String(raw?.customerPo || '').trim(),
    invoiceNo: String(raw?.invoiceNo || '').trim().toUpperCase(),
    orderNotes: String(raw?.orderNotes || '').trim(),
    brand,
    model,
    productUrl: sanitizeProductUrl(raw?.productUrl),
    quantity,
    serialNumber: String(raw?.serialNumber || '').trim(),
    location: String(raw?.location || '').trim(),
    purchaseDate,
    warrantyMonths,
    warrantyEndDate,
    notes: String(raw?.notes || '').trim(),
  };
}

export async function onAdminListEquipment({ request, env }) {
  const unauth = await requireAdmin(request, env);
  if (unauth) return unauth;

  const db = getMemberDb(env);
  if (!db) return dbMissingResponse();

  const url = new URL(request.url);
  const memberId = Number(url.searchParams.get('member_id'));
  if (!Number.isInteger(memberId) || memberId <= 0) {
    return jsonResponse({ error: '缺少有效的 member_id' }, 400);
  }

  await ensureMemberTables(db);
  const { results } = await db
    .prepare(
      `SELECT id, member_id, order_no, customer_po, invoice_no, order_notes, brand, model, product_url, quantity, serial_number,
              location, purchase_date, warranty_months, warranty_end_date, notes,
              created_at, updated_at
       FROM equipment_records
       WHERE member_id = ?
       ORDER BY purchase_date DESC, order_no DESC, id ASC`
    )
    .bind(memberId)
    .all();

  return jsonResponse({
    records: (results || []).map((row) => {
      const meta = computeWarrantyMeta(row.warranty_end_date);
      return {
        id: row.id,
        memberId: row.member_id,
        orderNo: row.order_no || '',
        customerPo: row.customer_po || '',
        invoiceNo: row.invoice_no || '',
        orderNotes: row.order_notes || '',
        brand: row.brand,
        model: row.model,
        productUrl: row.product_url || '',
        quantity: Number(row.quantity) || 1,
        serialNumber: row.serial_number || '',
        location: row.location || '',
        purchaseDate: row.purchase_date,
        warrantyMonths: Number(row.warranty_months) || 12,
        warrantyEndDate: row.warranty_end_date,
        notes: row.notes || '',
        warrantyStatus: meta.status,
        daysRemaining: meta.daysRemaining,
      };
    }),
  });
}

export async function onAdminCreateEquipment({ request, env }) {
  const unauth = await requireAdmin(request, env);
  if (unauth) return unauth;

  const db = getMemberDb(env);
  if (!db) return dbMissingResponse();

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請求格式錯誤' }, 400);
  }

  const memberId = Number(body?.memberId);
  if (!Number.isInteger(memberId) || memberId <= 0) {
    return jsonResponse({ error: '缺少有效的 memberId' }, 400);
  }

  await ensureMemberTables(db);
  const member = await db.prepare('SELECT id FROM members WHERE id = ?').bind(memberId).first();
  if (!member) return jsonResponse({ error: '找不到對應的企業客戶帳號' }, 404);

  const items = Array.isArray(body?.records) ? body.records : [body];
  if (items.length === 0) return jsonResponse({ error: '沒有可新增的設備資料' }, 400);
  if (items.length > 200) return jsonResponse({ error: '單次批次匯入上限為 200 筆，請分批匯入' }, 400);

  const normalized = [];
  try {
    for (let i = 0; i < items.length; i++) {
      normalized.push(normalizeEquipmentInput(items[i]));
    }
  } catch (err) {
    return jsonResponse({ error: `第 ${normalized.length + 1} 筆資料錯誤：${err.message}` }, 400);
  }

  const stmt = db.prepare(
    `INSERT INTO equipment_records (
       member_id, order_no, customer_po, invoice_no, order_notes, brand, model, product_url, quantity, serial_number,
       location, purchase_date, warranty_months, warranty_end_date, notes
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  await db.batch(
    normalized.map((r) =>
      stmt.bind(
        memberId,
        r.orderNo,
        r.customerPo,
        r.invoiceNo,
        r.orderNotes,
        r.brand,
        r.model,
        r.productUrl,
        r.quantity,
        r.serialNumber,
        r.location,
        r.purchaseDate,
        r.warrantyMonths,
        r.warrantyEndDate,
        r.notes
      )
    )
  );

  return jsonResponse({ ok: true, inserted: normalized.length }, 201);
}

export async function onAdminUpdateEquipment({ request, env }) {
  const unauth = await requireAdmin(request, env);
  if (unauth) return unauth;

  const db = getMemberDb(env);
  if (!db) return dbMissingResponse();

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請求格式錯誤' }, 400);
  }

  const id = Number(body?.id);
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ error: '缺少有效的設備紀錄 ID' }, 400);
  }

  let rec;
  try {
    rec = normalizeEquipmentInput(body);
  } catch (err) {
    return jsonResponse({ error: err.message }, 400);
  }

  await ensureMemberTables(db);
  await db
    .prepare(
      `UPDATE equipment_records
       SET order_no = ?, customer_po = ?, invoice_no = ?, order_notes = ?, brand = ?, model = ?, product_url = ?, quantity = ?, serial_number = ?,
           location = ?, purchase_date = ?, warranty_months = ?, warranty_end_date = ?,
           notes = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(
      rec.orderNo,
      rec.customerPo,
      rec.invoiceNo,
      rec.orderNotes,
      rec.brand,
      rec.model,
      rec.productUrl,
      rec.quantity,
      rec.serialNumber,
      rec.location,
      rec.purchaseDate,
      rec.warrantyMonths,
      rec.warrantyEndDate,
      rec.notes,
      id
    )
    .run();

  return jsonResponse({ ok: true, id });
}

export async function onAdminDeleteEquipment({ request, env }) {
  const unauth = await requireAdmin(request, env);
  if (unauth) return unauth;

  const db = getMemberDb(env);
  if (!db) return dbMissingResponse();

  const url = new URL(request.url);
  const id = Number(url.searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ error: '缺少有效的設備紀錄 ID' }, 400);
  }

  await ensureMemberTables(db);
  await db.prepare('DELETE FROM equipment_records WHERE id = ?').bind(id).run();
  return jsonResponse({ ok: true, deletedId: id });
}

// ==================== REPAIR / SUPPORT TICKETS MANAGEMENT ====================

export async function onAdminListTickets({ request, env }) {
  const unauth = await requireAdmin(request, env);
  if (unauth) return unauth;

  const db = getMemberDb(env);
  if (!db) return jsonResponse({ dbConfigured: false, tickets: [] });

  await ensureMemberTables(db);
  const url = new URL(request.url);
  const memberIdParam = Number(url.searchParams.get('member_id'));

  let stmt;
  if (Number.isInteger(memberIdParam) && memberIdParam > 0) {
    stmt = db
      .prepare(
        `SELECT t.*, m.company_name, m.username, m.tax_id
         FROM repair_tickets t
         JOIN members m ON m.id = t.member_id
         WHERE t.member_id = ?
         ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END, t.id DESC
         LIMIT 100`
      )
      .bind(memberIdParam);
  } else {
    stmt = db.prepare(
      `SELECT t.*, m.company_name, m.username, m.tax_id
       FROM repair_tickets t
       JOIN members m ON m.id = t.member_id
       ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END, t.id DESC
       LIMIT 100`
    );
  }

  const { results } = await stmt.all();
  return jsonResponse({
    dbConfigured: true,
    tickets: (results || []).map((t) => ({
      id: t.id,
      ticketNo: t.ticket_no,
      memberId: t.member_id,
      companyName: t.company_name || '',
      username: t.username || '',
      taxId: t.tax_id || '',
      equipmentId: t.equipment_id,
      orderNo: t.order_no || '',
      customerPo: t.customer_po || '',
      invoiceNo: t.invoice_no || '',
      brand: t.brand || '',
      model: t.model || '',
      serialNumber: t.serial_number || '',
      location: t.location || '',
      warrantyStatus: t.warranty_status || '',
      warrantyEndDate: t.warranty_end_date || '',
      issueType: t.issue_type || '',
      urgency: t.urgency || '一般',
      contactName: t.contact_name || '',
      contactPhone: t.contact_phone || '',
      contactEmail: t.contact_email || '',
      description: t.description || '',
      status: t.status || 'open',
      adminReply: t.admin_reply || '',
      createdAt: t.created_at,
      updatedAt: t.updated_at,
    })),
  });
}

export async function onAdminUpdateTicket({ request, env }) {
  const unauth = await requireAdmin(request, env);
  if (unauth) return unauth;

  const db = getMemberDb(env);
  if (!db) return dbMissingResponse();

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請求格式錯誤' }, 400);
  }

  const id = Number(body?.id);
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ error: '缺少有效的報修單 ID' }, 400);
  }

  const allowedStatuses = new Set(['open', 'in_progress', 'resolved']);
  const status = allowedStatuses.has(body?.status) ? body.status : 'open';
  const adminReply = String(body?.adminReply || '').trim().slice(0, 2000);

  await ensureMemberTables(db);
  await db
    .prepare(`UPDATE repair_tickets SET status = ?, admin_reply = ?, updated_at = datetime('now') WHERE id = ?`)
    .bind(status, adminReply, id)
    .run();

  return jsonResponse({ ok: true, id, status });
}

export async function onAdminDeleteTicket({ request, env }) {
  const unauth = await requireAdmin(request, env);
  if (unauth) return unauth;

  const db = getMemberDb(env);
  if (!db) return dbMissingResponse();

  const url = new URL(request.url);
  const id = Number(url.searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return jsonResponse({ error: '缺少有效的報修單 ID' }, 400);
  }

  await ensureMemberTables(db);
  await db.prepare('DELETE FROM repair_tickets WHERE id = ?').bind(id).run();
  return jsonResponse({ ok: true, deletedId: id });
}
