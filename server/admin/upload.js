import { jsonResponse, verifySession, githubGetFile, githubPutFile } from './_utils.js';

const ALLOWED_FOLDERS = new Set([
  'assets/products',
  'assets/accessories',
  'assets/brands',
  'assets/news',
  'assets/showcase',
]);
const MAX_BASE64_LENGTH = 6 * 1024 * 1024; // ~4.5MB binary

export async function onRequestPost({ request, env }) {
  if (!(await verifySession(request, env))) {
    return jsonResponse({ error: '尚未登入或登入已逾時' }, 401);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '無效的請求格式' }, 400);
  }

  const folder = String(body?.folder || 'assets/products').trim().replace(/\/+$/, '');
  if (!ALLOWED_FOLDERS.has(folder)) {
    return jsonResponse({ error: '不允許的上傳目錄' }, 400);
  }

  const rawName = String(body?.filename || '').trim().toLowerCase();
  const safeName = rawName.replace(/[^a-z0-9._-]/g, '-').replace(/-+/g, '-');
  if (!/^[a-z0-9][a-z0-9_-]{1,80}\.(jpg|jpeg|png|webp|svg)$/.test(safeName)) {
    return jsonResponse(
      { error: '檔名格式僅限小寫英數字、連字號與底線，副檔名需為 jpg/jpeg/png/webp/svg' },
      400
    );
  }

  let base64 = String(body?.base64 || '').trim();
  const commaIdx = base64.indexOf(',');
  if (commaIdx !== -1) base64 = base64.slice(commaIdx + 1);
  base64 = base64.replace(/\s+/g, '');

  if (!base64 || base64.length > MAX_BASE64_LENGTH) {
    return jsonResponse({ error: '圖片資料無效或超過 4.5MB 上限' }, 400);
  }

  const targetPath = `${folder}/${safeName}`;
  try {
    const existing = await githubGetFile(env, targetPath);
    const res = await githubPutFile(
      env,
      targetPath,
      base64,
      `chore(admin): upload media ${targetPath}`,
      existing?.sha
    );
    return jsonResponse({
      ok: true,
      path: targetPath,
      commitSha: res?.commit?.sha || '',
    });
  } catch (err) {
    return jsonResponse({ error: err.message || '圖片上傳失敗' }, 500);
  }
}
