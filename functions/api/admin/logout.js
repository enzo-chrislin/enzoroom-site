import { jsonResponse, clearSessionCookie } from './_utils.js';

export async function onRequestPost({ request }) {
  return jsonResponse({ ok: true }, 200, {
    'Set-Cookie': clearSessionCookie(request),
  });
}
