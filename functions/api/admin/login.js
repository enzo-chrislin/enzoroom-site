import {
  jsonResponse,
  timingSafeEqualText,
  createSessionCookie,
  verifySession,
  getGithubConfig,
} from './_utils.js';

export async function onRequestGet({ request, env }) {
  const authenticated = await verifySession(request, env);
  const gh = getGithubConfig(env);
  return jsonResponse({
    authenticated,
    configured: {
      adminPassword: Boolean(env.ADMIN_PASSWORD),
      githubToken: Boolean(gh.token),
      repo: `${gh.owner}/${gh.repo}@${gh.branch}`,
    },
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD) {
    return jsonResponse(
      { error: '尚未於 Cloudflare Pages 設定 ADMIN_PASSWORD 環境變數，請先完成設定後重新部署。' },
      503
    );
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '無效的請求格式' }, 400);
  }
  const password = String(body?.password || '');
  const ok = await timingSafeEqualText(password, env.ADMIN_PASSWORD);
  if (!ok) {
    return jsonResponse({ error: '後台密碼錯誤，請再確認一次。' }, 401);
  }
  const cookie = await createSessionCookie(env, request);
  const gh = getGithubConfig(env);
  return jsonResponse(
    {
      ok: true,
      authenticated: true,
      configured: {
        adminPassword: true,
        githubToken: Boolean(gh.token),
        repo: `${gh.owner}/${gh.repo}@${gh.branch}`,
      },
    },
    200,
    { 'Set-Cookie': cookie }
  );
}
