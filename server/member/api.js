// Client-facing Member Portal API endpoints (/api/member/*)
import { jsonResponse } from '../admin/_utils.js';
import {
  getMemberDb,
  ensureMemberTables,
  normalizeUsername,
  verifyPassword,
  hashPassword,
  createMemberSessionCookie,
  clearMemberSessionCookie,
  verifyMemberSession,
  computeWarrantyMeta,
} from './_db.js';

function dbNotConfiguredResponse() {
  return jsonResponse(
    {
      error: '會員保固資料庫（MEMBER_DB）尚未完成綁定，請聯繫恩左科技管理員啟用。',
      dbConfigured: false,
      setupRequired: true,
    },
    503
  );
}

export async function onMemberLogin({ request, env }) {
  const db = getMemberDb(env);
  if (!db) return dbNotConfiguredResponse();

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請求格式錯誤' }, 400);
  }

  const username = normalizeUsername(body?.username);
  const password = String(body?.password || '');
  if (!username || !password) {
    return jsonResponse({ error: '請輸入帳號與密碼' }, 400);
  }

  await ensureMemberTables(db);
  const member = await db
    .prepare(
      `SELECT id, username, password_hash, company_name, tax_id, contact_name,
              contact_email, contact_phone, account_manager, is_active, pwd_version
       FROM members WHERE username = ?`
    )
    .bind(username)
    .first();

  if (!member) {
    return jsonResponse({ error: '帳號或密碼錯誤，請確認後再試' }, 401);
  }

  const ok = await verifyPassword(password, member.password_hash);
  if (!ok) {
    return jsonResponse({ error: '帳號或密碼錯誤，請確認後再試' }, 401);
  }

  if (Number(member.is_active) !== 1) {
    return jsonResponse({ error: '此企業帳號目前已停用，請聯繫您的恩左科技業務窗口協助確認。' }, 403);
  }

  await db
    .prepare(`UPDATE members SET last_login_at = datetime('now') WHERE id = ?`)
    .bind(member.id)
    .run();

  const cookie = await createMemberSessionCookie(env, request, member);
  return jsonResponse(
    {
      ok: true,
      member: {
        id: member.id,
        username: member.username,
        companyName: member.company_name,
        taxId: member.tax_id,
        contactName: member.contact_name,
        contactEmail: member.contact_email,
        contactPhone: member.contact_phone,
        accountManager: member.account_manager,
      },
    },
    200,
    { 'Set-Cookie': cookie }
  );
}

export async function onMemberLogout({ request }) {
  return jsonResponse({ ok: true }, 200, {
    'Set-Cookie': clearMemberSessionCookie(request),
  });
}

export async function onMemberMe({ request, env }) {
  const db = getMemberDb(env);
  if (!db) {
    return jsonResponse({ authenticated: false, dbConfigured: false });
  }

  const member = await verifyMemberSession(request, env);
  if (!member) {
    return jsonResponse({ authenticated: false, dbConfigured: true });
  }

  // Strictly tenant-isolated query: ONLY records belonging to the authenticated member.id
  const { results } = await db
    .prepare(
      `SELECT id, order_no, brand, model, product_url, quantity, serial_number, location,
              purchase_date, warranty_months, warranty_end_date, notes, created_at, updated_at
       FROM equipment_records
       WHERE member_id = ?
       ORDER BY purchase_date DESC, order_no DESC, id ASC`
    )
    .bind(member.id)
    .all();

  let totalUnits = 0;
  let activeCount = 0;
  let expiringCount = 0;
  let expiredCount = 0;

  const records = (results || []).map((row) => {
    const qty = Math.max(1, Number(row.quantity) || 1);
    const meta = computeWarrantyMeta(row.warranty_end_date);
    totalUnits += qty;
    if (meta.status === 'active') activeCount += 1;
    else if (meta.status === 'expiring') expiringCount += 1;
    else if (meta.status === 'expired') expiredCount += 1;

    return {
      id: row.id,
      orderNo: row.order_no || '',
      brand: row.brand,
      model: row.model,
      productUrl: row.product_url || '',
      quantity: qty,
      serialNumber: row.serial_number || '',
      location: row.location || '',
      purchaseDate: row.purchase_date,
      warrantyMonths: Number(row.warranty_months) || 12,
      warrantyEndDate: row.warranty_end_date,
      notes: row.notes || '',
      warrantyStatus: meta.status,
      daysRemaining: meta.daysRemaining,
    };
  });

  return jsonResponse({
    authenticated: true,
    dbConfigured: true,
    member: {
      id: member.id,
      username: member.username,
      companyName: member.company_name,
      taxId: member.tax_id || '',
      contactName: member.contact_name || '',
      contactEmail: member.contact_email || '',
      contactPhone: member.contact_phone || '',
      accountManager: member.account_manager || '',
      lastLoginAt: member.last_login_at || null,
    },
    summary: {
      totalRecords: records.length,
      totalUnits,
      active: activeCount,
      expiring: expiringCount,
      expired: expiredCount,
    },
    records,
  });
}

export async function onMemberChangePassword({ request, env }) {
  const db = getMemberDb(env);
  if (!db) return dbNotConfiguredResponse();

  const member = await verifyMemberSession(request, env);
  if (!member) {
    return jsonResponse({ error: '請先登入企業會員帳號' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請求格式錯誤' }, 400);
  }

  const currentPassword = String(body?.currentPassword || '');
  const newPassword = String(body?.newPassword || '');
  if (!currentPassword || !newPassword) {
    return jsonResponse({ error: '請填寫目前密碼與新密碼' }, 400);
  }
  if (newPassword.length < 6 || newPassword.length > 72) {
    return jsonResponse({ error: '新密碼長度需介於 6 至 72 個字元' }, 400);
  }

  const row = await db
    .prepare('SELECT id, password_hash, pwd_version FROM members WHERE id = ?')
    .bind(member.id)
    .first();
  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
    return jsonResponse({ error: '目前密碼輸入不正確' }, 401);
  }

  const newHash = await hashPassword(newPassword);
  const nextVersion = Number(row.pwd_version || 1) + 1;

  await db
    .prepare(`UPDATE members SET password_hash = ?, pwd_version = ?, updated_at = datetime('now') WHERE id = ?`)
    .bind(newHash, nextVersion, member.id)
    .run();

  const refreshedCookie = await createMemberSessionCookie(env, request, {
    id: member.id,
    pwd_version: nextVersion,
  });

  return jsonResponse({ ok: true }, 200, { 'Set-Cookie': refreshedCookie });
}
