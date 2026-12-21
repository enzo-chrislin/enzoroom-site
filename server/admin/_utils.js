// Shared utilities for Enzo Admin Cloudflare Pages Functions (no HTTP route handlers exported)

const COOKIE_NAME = 'enzo_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToUtf8(b64) {
  const clean = b64.replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function getSigningKey(env) {
  const secret = env.SESSION_SECRET || `${env.ADMIN_PASSWORD || ''}::enzo-admin-v1`;
  const raw = new TextEncoder().encode(secret);
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function timingSafeEqualText(a, b) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(String(a || ''))),
    crypto.subtle.digest('SHA-256', enc.encode(String(b || ''))),
  ]);
  const ba = new Uint8Array(ha);
  const bb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i];
  return diff === 0;
}

export async function createSessionCookie(env, request) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const nonceBytes = new Uint8Array(12);
  crypto.getRandomValues(nonceBytes);
  const payload = `${exp}.${toBase64Url(nonceBytes)}`;
  const key = await getSigningKey(env);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  const token = `${payload}.${toBase64Url(new Uint8Array(sig))}`;
  const isHttps = new URL(request.url).protocol === 'https:';
  const secureAttr = isHttps ? '; Secure' : '';
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}${secureAttr}`;
}

export function clearSessionCookie(request) {
  const isHttps = new URL(request.url).protocol === 'https:';
  const secureAttr = isHttps ? '; Secure' : '';
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secureAttr}`;
}

function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      map[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
    }
  }
  return map;
}

export async function verifySession(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const cookies = parseCookies(request.headers.get('Cookie'));
  const token = cookies[COOKIE_NAME];
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sigStr] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  try {
    const key = await getSigningKey(env);
    const sigBytes = fromBase64Url(sigStr);
    return await crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(`${expStr}.${nonce}`));
  } catch {
    return false;
  }
}

export function getGithubConfig(env) {
  return {
    token: env.GITHUB_TOKEN || '',
    owner: env.GITHUB_OWNER || 'enzo-chrislin',
    repo: env.GITHUB_REPO || 'enzoroom-site',
    branch: env.GITHUB_BRANCH || 'main',
  };
}

export async function githubGetFile(env, filePath) {
  const cfg = getGithubConfig(env);
  if (!cfg.token) throw new Error('尚未設定 GITHUB_TOKEN 環境變數');
  const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${encodeURI(filePath)}?ref=${encodeURIComponent(cfg.branch)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Enzo-Admin-CMS/1.0',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub 讀取失敗 (${res.status}): ${errText.slice(0, 200)}`);
  }
  return res.json();
}

export async function githubPutFile(env, filePath, base64Content, message, sha = undefined) {
  const cfg = getGithubConfig(env);
  if (!cfg.token) throw new Error('尚未設定 GITHUB_TOKEN 環境變數');
  const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${encodeURI(filePath)}`;
  const body = {
    message,
    content: base64Content,
    branch: cfg.branch,
  };
  if (sha) body.sha = sha;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'Enzo-Admin-CMS/1.0',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub 寫入失敗 (${res.status}): ${errText.slice(0, 260)}`);
  }
  return res.json();
}

export async function githubDeleteFile(env, filePath, sha, message) {
  const cfg = getGithubConfig(env);
  if (!cfg.token) throw new Error('尚未設定 GITHUB_TOKEN 環境變數');
  const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${encodeURI(filePath)}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'Enzo-Admin-CMS/1.0',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify({ message, sha, branch: cfg.branch }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub 刪除失敗 (${res.status}): ${errText.slice(0, 220)}`);
  }
  return res.json();
}

export async function githubListRootHtml(env) {
  const cfg = getGithubConfig(env);
  if (!cfg.token) throw new Error('尚未設定 GITHUB_TOKEN 環境變數');
  const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/git/trees/${encodeURIComponent(cfg.branch)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Enzo-Admin-CMS/1.0',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub 目錄讀取失敗 (${res.status}): ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  return (data.tree || []).filter((item) => item.type === 'blob' && item.path.endsWith('.html'));
}

export async function githubListCommits(env, filePath = '', perPage = 15) {
  const cfg = getGithubConfig(env);
  if (!cfg.token) throw new Error('尚未設定 GITHUB_TOKEN 環境變數');
  const qs = new URLSearchParams({ sha: cfg.branch, per_page: String(perPage) });
  if (filePath) qs.set('path', filePath);
  const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/commits?${qs.toString()}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Enzo-Admin-CMS/1.0',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub 紀錄讀取失敗 (${res.status}): ${errText.slice(0, 200)}`);
  }
  return res.json();
}

export async function githubGetFileAtRef(env, filePath, ref) {
  const cfg = getGithubConfig(env);
  if (!cfg.token) throw new Error('尚未設定 GITHUB_TOKEN 環境變數');
  const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${encodeURI(filePath)}?ref=${encodeURIComponent(ref)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Enzo-Admin-CMS/1.0',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub 歷史檔讀取失敗 (${res.status}): ${errText.slice(0, 200)}`);
  }
  return res.json();
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
