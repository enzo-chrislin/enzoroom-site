import { jsonResponse } from './server/admin/_utils.js';
import { onRequestGet as loginGet, onRequestPost as loginPost } from './server/admin/login.js';
import { onRequestPost as logoutPost } from './server/admin/logout.js';
import { onRequestGet as catalogGet, onRequestPut as catalogPut } from './server/admin/catalog.js';
import { onRequestGet as contentGet, onRequestPut as contentPut } from './server/admin/content.js';
import { onRequestListPages, onRequestGetPage, onRequestPutPage, onRequestDeletePage } from './server/admin/pages.js';
import { onRequestGetHistory, onRequestRollback } from './server/admin/history.js';
import { onRequestPost as uploadPost } from './server/admin/upload.js';
import { onRequestPost as createPagePost } from './server/admin/create-page.js';

const LEGACY_GOTO_REDIRECTS = {
  'CAESiQEBxCJF1xWSRZkUDCZ82RUFZuYXkFiJWPGnY3jIqfFihJVNYy69sGPSQ_w_F9JMkHFXK7hTd-VcaXRvWDEhqYRBgHvJ8k_OLiZZeDcKmkaD_FcgzWXzinfH7lziDx1huE8UvUsXLQJg-uJWbnRgxJb4Qg7E8LyvhxLUgms2YqzXfz5cRjblAqBIvQ':
    'https://enzo.com.tw/news#enterprise-teams-rooms-mtr-guide-2026',
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const method = request.method.toUpperCase();

    if (pathname === '/cdn-cgi/rum' || pathname.startsWith('/cdn-cgi/rum/')) {
      return new Response(null, { status: 204 });
    }

    if (pathname.toLowerCase() === '/goto') {
      const gotoKey = (url.searchParams.get('url') || '').trim();
      if (gotoKey && Object.prototype.hasOwnProperty.call(LEGACY_GOTO_REDIRECTS, gotoKey)) {
        return Response.redirect(LEGACY_GOTO_REDIRECTS[gotoKey], 301);
      }
    }

    if (pathname.startsWith('/api/admin/')) {
      const context = { request, env, ctx };
      try {
        if (pathname === '/api/admin/login') {
          if (method === 'GET') return await loginGet(context);
          if (method === 'POST') return await loginPost(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/admin/logout') {
          if (method === 'POST') return await logoutPost(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/admin/catalog') {
          if (method === 'GET') return await catalogGet(context);
          if (method === 'PUT') return await catalogPut(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/admin/content') {
          if (method === 'GET') return await contentGet(context);
          if (method === 'PUT') return await contentPut(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/admin/pages') {
          if (method === 'GET') return await onRequestListPages(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/admin/page') {
          if (method === 'GET') return await onRequestGetPage(context);
          if (method === 'PUT') return await onRequestPutPage(context);
          if (method === 'DELETE') return await onRequestDeletePage(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/admin/history') {
          if (method === 'GET') return await onRequestGetHistory(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/admin/rollback') {
          if (method === 'POST') return await onRequestRollback(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/admin/upload') {
          if (method === 'POST') return await uploadPost(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/admin/create-page') {
          if (method === 'POST') return await createPagePost(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        return jsonResponse({ error: '找不到此 API 端點' }, 404);
      } catch (err) {
        return jsonResponse({ error: err?.message || '伺服器內部錯誤' }, 500);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not Found', { status: 404 });
  },
};
