import {
  jsonResponse,
  verifySession,
  githubGetFile,
  githubPutFile,
  utf8ToBase64,
  base64ToUtf8,
} from './_utils.js';

const CONTENT_FILES = {
  news: 'data/news.json',
  showcase: 'data/showcase.json',
  support: 'data/support.json',
};

function sanitizeNews(body) {
  const raw = body?.data?.articles;
  if (!Array.isArray(raw)) throw new Error('文章清單格式錯誤');
  const seen = new Set();
  const articles = [];
  for (const a of raw) {
    const id = String(a?.id || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\-_]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    const title = String(a?.title || '').trim();
    if (!id || !title) throw new Error('每篇文章皆須填寫網址代碼（ID）與標題');
    if (seen.has(id)) throw new Error(`文章代碼重複：${id}`);
    seen.add(id);
    articles.push({
      id,
      featured: Boolean(a?.featured),
      date: String(a?.date || new Date().toISOString().slice(0, 10)).trim().slice(0, 10),
      category: String(a?.category || '產業新訊').trim(),
      title,
      summary: String(a?.summary || '').trim(),
      image: String(a?.image || 'assets/brands/enzo-logo.png').trim(),
      imageAlt: String(a?.imageAlt || title).trim(),
      tags: Array.isArray(a?.tags) ? a.tags.map((x) => String(x || '').trim()).filter(Boolean) : [],
      relatedLabel: String(a?.relatedLabel || '瀏覽產品介紹').trim(),
      relatedUrl: String(a?.relatedUrl || 'products.html').trim(),
      paragraphs: Array.isArray(a?.paragraphs)
        ? a.paragraphs.map((x) => String(x || '').trim()).filter(Boolean)
        : [],
      highlights: Array.isArray(a?.highlights)
        ? a.highlights.map((x) => String(x || '').trim()).filter(Boolean)
        : [],
    });
  }
  return { version: 1, updatedAt: new Date().toISOString(), articles };
}

function sanitizeShowcase(body) {
  const raw = body?.data?.cases;
  if (!Array.isArray(raw)) throw new Error('案例清單格式錯誤');
  const seen = new Set();
  const cases = [];
  for (const c of raw) {
    const id = String(c?.id || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\-_]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    const title = String(c?.title || '').trim();
    if (!id || !title) throw new Error('每個案例皆須填寫代碼（ID）與標題');
    if (seen.has(id)) throw new Error(`案例代碼重複：${id}`);
    seen.add(id);
    const img = String(c?.img || 'assets/products/poly-x52-hero.jpg').trim();
    cases.push({
      id,
      region: ['north', 'central', 'south', 'global'].includes(c?.region) ? c.region : 'north',
      regionLabel: String(c?.regionLabel || '台北 ｜ 企業總部').trim(),
      scale: String(c?.scale || '會議室專案').trim(),
      title,
      summary: String(c?.summary || '').trim(),
      before: String(c?.before || '').trim(),
      after: String(c?.after || '').trim(),
      brands: Array.isArray(c?.brands) ? c.brands.map((x) => String(x || '').trim()).filter(Boolean) : [],
      specs: Array.isArray(c?.specs) ? c.specs.map((x) => String(x || '').trim()).filter(Boolean) : [],
      img,
      fallbackImg: String(c?.fallbackImg || img).trim(),
    });
  }
  return { version: 1, updatedAt: new Date().toISOString(), cases };
}

function sanitizeSupport(body) {
  const rawRes = body?.data?.resources;
  const rawFaqs = body?.data?.faqs;
  if (!Array.isArray(rawRes) || !Array.isArray(rawFaqs)) {
    throw new Error('技術支援資料格式錯誤');
  }
  const resources = rawRes
    .map((r) => ({
      category: ['it', 'designer', 'ops'].includes(r?.category) ? r.category : 'it',
      tag: String(r?.tag || 'PDF · 技術文件').trim(),
      audience: String(r?.audience || '企業 IT 與採購').trim(),
      title: String(r?.title || '').trim(),
      desc: String(r?.desc || '').trim(),
      ctaText: String(r?.ctaText || '索取技術資料').trim(),
      presetItem: String(r?.presetItem || '企業採購詢價').trim(),
      presetName: String(r?.presetName || r?.title || '').trim(),
    }))
    .filter((r) => r.title.length > 0);

  const faqs = rawFaqs
    .map((f) => ({
      question: String(f?.question || '').trim(),
      answer: String(f?.answer || '').trim(),
    }))
    .filter((f) => f.question.length > 0 && f.answer.length > 0);

  return { version: 1, updatedAt: new Date().toISOString(), resources, faqs };
}

export async function onRequestGet({ request, env }) {
  if (!(await verifySession(request, env))) {
    return jsonResponse({ error: '尚未登入或登入已逾時' }, 401);
  }
  const url = new URL(request.url);
  const type = url.searchParams.get('type') || '';
  const path = CONTENT_FILES[type];
  if (!path) return jsonResponse({ error: '不支援的內容類型' }, 400);

  try {
    const file = await githubGetFile(env, path);
    if (!file) return jsonResponse({ error: `找不到 ${path}` }, 404);
    const data = JSON.parse(base64ToUtf8(file.content));
    return jsonResponse({ sha: file.sha, type, data });
  } catch (err) {
    return jsonResponse({ error: err.message || '讀取內容資料失敗' }, 500);
  }
}

export async function onRequestPut({ request, env }) {
  if (!(await verifySession(request, env))) {
    return jsonResponse({ error: '尚未登入或登入已逾時' }, 401);
  }
  const url = new URL(request.url);
  const type = url.searchParams.get('type') || '';
  const path = CONTENT_FILES[type];
  if (!path) return jsonResponse({ error: '不支援的內容類型' }, 400);

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '無效的 JSON 格式' }, 400);
  }

  let payload;
  try {
    if (type === 'news') payload = sanitizeNews(body);
    else if (type === 'showcase') payload = sanitizeShowcase(body);
    else payload = sanitizeSupport(body);
  } catch (err) {
    return jsonResponse({ error: err.message || '資料驗證失敗' }, 400);
  }

  const commitMsg = String(body?.commitMessage || `chore(admin): update ${type} content via /admin`)
    .trim()
    .slice(0, 140);

  try {
    let sha = body?.sha;
    if (!sha) {
      const existing = await githubGetFile(env, path);
      sha = existing?.sha;
    }
    const jsonText = JSON.stringify(payload, null, 2) + '\n';
    const res = await githubPutFile(env, path, utf8ToBase64(jsonText), commitMsg, sha);
    return jsonResponse({
      ok: true,
      sha: res?.content?.sha || '',
      commitSha: res?.commit?.sha || '',
      data: payload,
    });
  } catch (err) {
    return jsonResponse({ error: err.message || '儲存內容資料失敗' }, 500);
  }
}
