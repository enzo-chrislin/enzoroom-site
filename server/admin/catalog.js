import {
  jsonResponse,
  verifySession,
  githubGetFile,
  githubPutFile,
  utf8ToBase64,
  base64ToUtf8,
} from './_utils.js';

const CATALOG_PATH = 'data/products-catalog.json';

export async function onRequestGet({ request, env }) {
  if (!(await verifySession(request, env))) {
    return jsonResponse({ error: '尚未登入或登入已逾時' }, 401);
  }
  try {
    const file = await githubGetFile(env, CATALOG_PATH);
    if (!file) {
      return jsonResponse({ error: '找不到 data/products-catalog.json' }, 404);
    }
    const text = base64ToUtf8(file.content);
    const catalog = JSON.parse(text);
    return jsonResponse({
      sha: file.sha,
      catalog,
      source: 'github',
    });
  } catch (err) {
    return jsonResponse({ error: err.message || '讀取產品目錄失敗' }, 500);
  }
}

export async function onRequestPut({ request, env }) {
  if (!(await verifySession(request, env))) {
    return jsonResponse({ error: '尚未登入或登入已逾時' }, 401);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '無效的 JSON 格式' }, 400);
  }

  const brands = body?.catalog?.brands;
  if (!Array.isArray(brands) || brands.length === 0) {
    return jsonResponse({ error: '品牌清單不得為空' }, 400);
  }

  const sanitizedBrands = [];
  const seenIds = new Set();
  for (const b of brands) {
    const id = String(b?.id || '').trim().toLowerCase().replace(/[^a-z0-9\-_]/g, '');
    const name = String(b?.name || '').trim();
    if (!id || !name) {
      return jsonResponse({ error: '每個品牌都必須填寫英文代碼（id）與品牌名稱' }, 400);
    }
    if (seenIds.has(id)) {
      return jsonResponse({ error: `品牌代碼重複：${id}` }, 400);
    }
    seenIds.add(id);

    const products = Array.isArray(b.products)
      ? b.products
          .map((p) => {
            if (typeof p === 'string') return { name: p.trim(), url: '' };
            return { name: String(p?.name || '').trim(), url: String(p?.url || '').trim() };
          })
          .filter((p) => p.name.length > 0)
      : [];

    const spaces = Array.isArray(b.spaces)
      ? b.spaces.map((s) => String(s || '').trim()).filter(Boolean)
      : [];

    const hubLabel = String(b?.hubLink?.label || '').trim();
    const hubUrl = String(b?.hubLink?.url || '').trim();

    sanitizedBrands.push({
      id,
      name,
      category: String(b?.category || 'video').trim(),
      categoryLabel: String(b?.categoryLabel || '視訊會議與協作').trim(),
      brandColor: String(b?.brandColor || '#1C1C1E').trim(),
      logo: String(b?.logo || 'assets/brands/enzo-logo.png').trim(),
      logoClass: String(b?.logoClass || 'max-h-8 max-w-[128px]').trim(),
      shortDesc: String(b?.shortDesc || '').trim(),
      fullDesc: String(b?.fullDesc || '').trim(),
      products,
      hubLink: hubLabel && hubUrl ? { label: hubLabel, url: hubUrl } : null,
      spaces,
    });
  }

  const payload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    brands: sanitizedBrands,
  };
  const jsonText = JSON.stringify(payload, null, 2) + '\n';
  const commitMsg = String(body?.commitMessage || 'chore(admin): update products catalog via /admin').trim().slice(0, 140);

  try {
    let sha = body?.sha;
    if (!sha) {
      const existing = await githubGetFile(env, CATALOG_PATH);
      sha = existing?.sha;
    }
    const res = await githubPutFile(env, CATALOG_PATH, utf8ToBase64(jsonText), commitMsg, sha);
    return jsonResponse({
      ok: true,
      sha: res?.content?.sha || '',
      commitSha: res?.commit?.sha || '',
      catalog: payload,
    });
  } catch (err) {
    return jsonResponse({ error: err.message || '寫入產品目錄失敗' }, 500);
  }
}
