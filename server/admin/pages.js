import {
  jsonResponse,
  verifySession,
  githubGetFile,
  githubPutFile,
  githubDeleteFile,
  githubListRootHtml,
  utf8ToBase64,
  base64ToUtf8,
} from './_utils.js';

const CORE_FILES = new Set([
  'index.html',
  'about.html',
  'news.html',
  'products.html',
  'showcase.html',
  'support.html',
  'contact.html',
]);

const SAFE_HTML_RE = /^[a-z0-9][a-z0-9\-_]*\.html$/;

function classifyHtmlFile(name) {
  if (name === 'admin.html') return 'excluded';
  if (CORE_FILES.has(name)) return 'core';
  if (name.endsWith('-solution.html')) return 'solutions';
  if (name.startsWith('product-')) return 'products';
  if (name === '404.html') return 'system';
  return 'hubs';
}

export async function onRequestListPages({ request, env }) {
  if (!(await verifySession(request, env))) {
    return jsonResponse({ error: '尚未登入或登入已逾時' }, 401);
  }
  const url = new URL(request.url);
  const scope = (url.searchParams.get('scope') || 'all').toLowerCase();
  try {
    const all = await githubListRootHtml(env);
    const items = all
      .filter((f) => f.path !== 'admin.html')
      .map((f) => ({
        file: f.path,
        size: f.size || 0,
        category: classifyHtmlFile(f.path),
      }))
      .filter((item) => scope === 'all' || item.category === scope)
      .sort((a, b) => a.file.localeCompare(b.file));
    return jsonResponse({ count: items.length, pages: items });
  } catch (err) {
    return jsonResponse({ error: err.message || '無法讀取網站頁面清單' }, 500);
  }
}

export async function onRequestGetPage({ request, env }) {
  if (!(await verifySession(request, env))) {
    return jsonResponse({ error: '尚未登入或登入已逾時' }, 401);
  }
  const url = new URL(request.url);
  const file = String(url.searchParams.get('file') || '').trim();
  if (!SAFE_HTML_RE.test(file) || file === 'admin.html') {
    return jsonResponse({ error: '不允許存取的頁面檔名' }, 400);
  }
  try {
    const doc = await githubGetFile(env, file);
    if (!doc) return jsonResponse({ error: `找不到頁面：${file}` }, 404);
    return jsonResponse({
      file,
      sha: doc.sha,
      html: base64ToUtf8(doc.content),
    });
  } catch (err) {
    return jsonResponse({ error: err.message || '讀取頁面失敗' }, 500);
  }
}

export async function onRequestPutPage({ request, env }) {
  if (!(await verifySession(request, env))) {
    return jsonResponse({ error: '尚未登入或登入已逾時' }, 401);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '無效的 JSON 格式' }, 400);
  }
  const file = String(body?.file || '').trim();
  if (!SAFE_HTML_RE.test(file) || file === 'admin.html') {
    return jsonResponse({ error: '不允許寫入的頁面檔名' }, 400);
  }
  const html = String(body?.html || '');
  if (!html.includes('<html') || !html.includes('</html>')) {
    return jsonResponse({ error: 'HTML 結構不完整，已拒絕寫入以保護頁面。' }, 400);
  }
  const commitMsg = String(body?.commitMessage || `chore(admin): update ${file} via /admin`)
    .trim()
    .slice(0, 140);

  try {
    let sha = body?.sha;
    if (!sha) {
      const existing = await githubGetFile(env, file);
      sha = existing?.sha;
    }
    const res = await githubPutFile(env, file, utf8ToBase64(html), commitMsg, sha);
    return jsonResponse({
      ok: true,
      file,
      sha: res?.content?.sha || '',
      commitSha: res?.commit?.sha || '',
    });
  } catch (err) {
    return jsonResponse({ error: err.message || '儲存頁面失敗' }, 500);
  }
}

export async function onRequestDeletePage({ request, env }) {
  if (!(await verifySession(request, env))) {
    return jsonResponse({ error: '尚未登入或登入已逾時' }, 401);
  }
  const url = new URL(request.url);
  const file = String(url.searchParams.get('file') || '').trim();
  if (!SAFE_HTML_RE.test(file) || !file.startsWith('product-')) {
    return jsonResponse({ error: '安全限制：僅允許刪除 product-*.html 獨立產品頁' }, 400);
  }

  try {
    const existing = await githubGetFile(env, file);
    if (!existing) return jsonResponse({ error: `找不到頁面：${file}` }, 404);
    await githubDeleteFile(env, file, existing.sha, `chore(admin): remove product page ${file}`);

    let sitemapUpdated = false;
    try {
      const sm = await githubGetFile(env, 'sitemap.xml');
      if (sm) {
        const slugUrl = `https://enzo.com.tw/${file.replace(/\.html$/, '')}`;
        const xml = base64ToUtf8(sm.content);
        const escapedUrl = slugUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`\\s*<url>\\s*<loc>${escapedUrl}</loc>[\\s\\S]*?</url>`, 'g');
        const nextXml = xml.replace(re, '');
        if (nextXml !== xml) {
          await githubPutFile(env, 'sitemap.xml', utf8ToBase64(nextXml), `chore(admin): remove ${file} from sitemap`, sm.sha);
          sitemapUpdated = true;
        }
      }
    } catch {
      // ignore sitemap cleanup failure
    }

    return jsonResponse({ ok: true, deleted: file, sitemapUpdated });
  } catch (err) {
    return jsonResponse({ error: err.message || '刪除頁面失敗' }, 500);
  }
}
