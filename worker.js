import { jsonResponse } from './server/admin/_utils.js';
import { onRequestGet as loginGet, onRequestPost as loginPost } from './server/admin/login.js';
import { onRequestPost as logoutPost } from './server/admin/logout.js';
import { onRequestGet as catalogGet, onRequestPut as catalogPut } from './server/admin/catalog.js';
import { onRequestGet as contentGet, onRequestPut as contentPut } from './server/admin/content.js';
import { onRequestListPages, onRequestGetPage, onRequestPutPage, onRequestDeletePage } from './server/admin/pages.js';
import { onRequestGetHistory, onRequestRollback } from './server/admin/history.js';
import { onRequestPost as uploadPost } from './server/admin/upload.js';
import { onRequestPost as createPagePost } from './server/admin/create-page.js';
import {
  onAdminListMembers,
  onAdminCreateMember,
  onAdminUpdateMember,
  onAdminDeleteMember,
  onAdminListEquipment,
  onAdminCreateEquipment,
  onAdminUpdateEquipment,
  onAdminDeleteEquipment,
  onAdminListTickets,
  onAdminUpdateTicket,
  onAdminDeleteTicket,
} from './server/admin/members.js';
import {
  onMemberLogin,
  onMemberLogout,
  onMemberMe,
  onMemberChangePassword,
  onMemberCreateTicket,
} from './server/member/api.js';

const LEGACY_GOTO_REDIRECTS = {
  'CAESiQEBxCJF1xWSRZkUDCZ82RUFZuYXkFiJWPGnY3jIqfFihJVNYy69sGPSQ_w_F9JMkHFXK7hTd-VcaXRvWDEhqYRBgHvJ8k_OLiZZeDcKmkaD_FcgzWXzinfH7lziDx1huE8UvUsXLQJg-uJWbnRgxJb4Qg7E8LyvhxLUgms2YqzXfz5cRjblAqBIvQ':
    'https://enzo.com.tw/news#enterprise-teams-rooms-mtr-guide-2026',
};

// Case-insensitive 301 redirects for legacy URLs discovered in Google Search Console (404 & duplicate reports).
// Keys must be lowercase without trailing slashes. Query strings on legacy PHP URLs are stripped cleanly.
const LEGACY_PATH_REDIRECTS = {
  '/index.php': '/',
  '/newscontent.php': '/news',
  '/fqa.php': '/support',
  '/barco': '/products',
  // LG legacy displays
  '/lg-65tr3dq-b': '/product-lg-tr3dq',
  '/lg-75tr3dq-b': '/product-lg-tr3dq',
  '/lg-86tr3dq-b': '/product-lg-tr3dq',
  '/lg55uh5q': '/product-lg-uh5n',
  '/lg-32ul5q-m-32inch-commercial-display-enzo': '/product-lg-ul5q',
  '/lg-43ul5q-m-43inch-commercial-display-enzo': '/product-lg-ul5q',
  '/lg-50ul5q-m-50inch-commercial-display-enzo': '/product-lg-ul5q',
  // Yealink legacy slugs & case variants
  '/yealinkmeetingbara20': '/product-yealink-a20',
  '/yealinkmeetingbara40': '/product-yealink-a40',
  '/yealink-sp92-bluetooth-speakerphone': '/product-yealink-sp92',
  '/yealink-sp96-bluetooth-speakerphone': '/product-yealink-sp96',
  '/yealink-ax86r': '/product-yealink-ax86r',
  '/yealink-t48u': '/product-yealink-t48u',
  '/yealink-uvc-40': '/yealink-accessories',
  // Poly legacy slugs
  '/poly-all-products': '/poly',
  '/poly-trio8500': '/product-poly-trio-8800',
  '/poly-trio-8500': '/product-poly-trio-8800',
  '/polytrio8800': '/product-poly-trio-8800',
  '/polystudiov12': '/product-poly-v12',
  '/polystudiov52': '/product-poly-v52',
  '/poly-studio-r39': '/product-poly-r30',
  // Jabra / BenQ / Epson legacy slugs
  '/jabra-scheduler': '/jabra',
  '/jabra-evolve3-75': '/product-jabra-evolve2-75',
  '/benq-lu930': '/benq',
  '/benq-lu935': '/benq',
  '/epson-eb2065': '/epson',
  '/epson-eb-l790u': '/product-epson-eb-l790su',
  '/epson-eb-l770u': '/epson',
  '/epson-eb-l695se': '/epson',
  '/epson-eb-l210sf': '/epson',
  // Legacy /upload/<brand> broken relative paths
  '/upload/epson': '/epson',
  '/upload/jabra': '/jabra',
  '/upload/yealink': '/yealink',
  '/upload/yealink-vc-device': '/yealink',
  '/upload/yealink-vc-accessories': '/yealink-accessories',
  '/upload/yealink-ip-phone': '/yealink-ip-phones',
  '/upload/yealink-vc-device-pro-av': '/yealink-headsets',
  '/upload/crestron': '/crestron',
  '/upload/epos': '/epos',
  '/upload/lg': '/lg',
  '/upload/lg-projectors': '/lg',
  '/upload/vtech': '/vtech',
  '/upload/samsung': '/samsung',
  '/upload/samsung-smart-signage': '/samsung',
  '/upload/samsung-digital-flipchart': '/samsung',
  '/upload/fanvil': '/fanvil',
  '/upload/px': '/px',
  '/upload/cisco': '/cisco',
  '/upload/yeastar': '/yeastar',
  '/upload/tp-link': '/tplink',
  '/upload/logitech': '/logitech',
  '/upload/zyxel': '/zyxel',
  '/upload/aver': '/aver',
  '/upload/enzo-brand-image-series': '/products',
  '/upload/enzo.com.tw': '/',
  '/upload/news.php': '/news',
  '/upload/index.php': '/',
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const lowerPath = pathname.toLowerCase();
    const method = request.method.toUpperCase();

    if (pathname === '/cdn-cgi/rum' || pathname.startsWith('/cdn-cgi/rum/')) {
      return new Response(null, { status: 204 });
    }

    if (lowerPath === '/goto') {
      const gotoKey = (url.searchParams.get('url') || '').trim();
      if (gotoKey && Object.prototype.hasOwnProperty.call(LEGACY_GOTO_REDIRECTS, gotoKey)) {
        return Response.redirect(LEGACY_GOTO_REDIRECTS[gotoKey], 301);
      }
    }

    if (Object.prototype.hasOwnProperty.call(LEGACY_PATH_REDIRECTS, lowerPath)) {
      const target = LEGACY_PATH_REDIRECTS[lowerPath];
      if (target && target !== pathname) {
        return Response.redirect(url.origin + target, 301);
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
        if (pathname === '/api/admin/members') {
          if (method === 'GET') return await onAdminListMembers(context);
          if (method === 'POST') return await onAdminCreateMember(context);
          if (method === 'PUT') return await onAdminUpdateMember(context);
          if (method === 'DELETE') return await onAdminDeleteMember(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/admin/member-equipment') {
          if (method === 'GET') return await onAdminListEquipment(context);
          if (method === 'POST') return await onAdminCreateEquipment(context);
          if (method === 'PUT') return await onAdminUpdateEquipment(context);
          if (method === 'DELETE') return await onAdminDeleteEquipment(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/admin/member-tickets') {
          if (method === 'GET') return await onAdminListTickets(context);
          if (method === 'PUT') return await onAdminUpdateTicket(context);
          if (method === 'DELETE') return await onAdminDeleteTicket(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        return jsonResponse({ error: '找不到此 API 端點' }, 404);
      } catch (err) {
        return jsonResponse({ error: err?.message || '伺服器內部錯誤' }, 500);
      }
    }

    if (pathname.startsWith('/api/member/')) {
      const context = { request, env, ctx };
      try {
        if (pathname === '/api/member/login') {
          if (method === 'POST') return await onMemberLogin(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/member/logout') {
          if (method === 'POST') return await onMemberLogout(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/member/me') {
          if (method === 'GET') return await onMemberMe(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/member/change-password') {
          if (method === 'POST') return await onMemberChangePassword(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        if (pathname === '/api/member/ticket') {
          if (method === 'POST') return await onMemberCreateTicket(context);
          return jsonResponse({ error: '不支援的請求方法' }, 405);
        }
        return jsonResponse({ error: '找不到此會員 API 端點' }, 404);
      } catch (err) {
        return jsonResponse({ error: err?.message || '伺服器內部錯誤' }, 500);
      }
    }

    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status === 404 && (method === 'GET' || method === 'HEAD') && pathname !== lowerPath) {
        const lowerUrl = new URL(url.origin + lowerPath + url.search);
        const lowerRes = await env.ASSETS.fetch(new Request(lowerUrl.toString(), { method: 'HEAD' }));
        if (lowerRes.status >= 300 && lowerRes.status < 400) {
          const loc = lowerRes.headers.get('location');
          if (loc) {
            return Response.redirect(new URL(loc, url.origin).toString(), 301);
          }
        } else if (lowerRes.status === 200) {
          return Response.redirect(lowerUrl.toString(), 301);
        }
      }
      return assetRes;
    }
    return new Response('Not Found', { status: 404 });
  },
};
