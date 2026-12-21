import {
  jsonResponse,
  verifySession,
  githubListCommits,
  githubGetFile,
  githubGetFileAtRef,
  githubPutFile,
} from './_utils.js';

const SAFE_RESTORE_RE = /^(?:[a-z0-9][a-z0-9\-_]*\.html|data\/[a-z0-9\-_]+\.json)$/;

export async function onRequestGetHistory({ request, env }) {
  if (!(await verifySession(request, env))) {
    return jsonResponse({ error: '尚未登入或登入已逾時' }, 401);
  }
  const url = new URL(request.url);
  const file = String(url.searchParams.get('file') || '').trim();
  if (file && (!SAFE_RESTORE_RE.test(file) || file === 'admin.html')) {
    return jsonResponse({ error: '不允許查詢的檔案路徑' }, 400);
  }
  try {
    const commits = await githubListCommits(env, file, 15);
    return jsonResponse({
      file: file || '(全站)',
      commits: (commits || []).map((c) => ({
        sha: c.sha,
        shortSha: (c.sha || '').slice(0, 7),
        message: c.commit?.message || '',
        date: c.commit?.committer?.date || c.commit?.author?.date || '',
        author: c.commit?.author?.name || '',
      })),
    });
  } catch (err) {
    return jsonResponse({ error: err.message || '讀取版本紀錄失敗' }, 500);
  }
}

export async function onRequestRollback({ request, env }) {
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
  const commitSha = String(body?.commitSha || '').trim();
  if (!SAFE_RESTORE_RE.test(file) || file === 'admin.html') {
    return jsonResponse({ error: '不允許還原此檔案路徑' }, 400);
  }
  if (!/^[0-9a-f]{7,40}$/i.test(commitSha)) {
    return jsonResponse({ error: '無效的 Commit SHA' }, 400);
  }

  try {
    const historical = await githubGetFileAtRef(env, file, commitSha);
    if (!historical || !historical.content) {
      return jsonResponse({ error: `於版本 ${commitSha.slice(0, 7)} 中找不到 ${file}` }, 404);
    }
    const current = await githubGetFile(env, file);
    const cleanBase64 = String(historical.content).replace(/\s+/g, '');
    const res = await githubPutFile(
      env,
      file,
      cleanBase64,
      `revert(admin): restore ${file} to ${commitSha.slice(0, 7)}`,
      current?.sha
    );
    return jsonResponse({
      ok: true,
      file,
      restoredFrom: commitSha.slice(0, 7),
      commitSha: res?.commit?.sha || '',
      sha: res?.content?.sha || '',
    });
  } catch (err) {
    return jsonResponse({ error: err.message || '版本還原失敗' }, 500);
  }
}
