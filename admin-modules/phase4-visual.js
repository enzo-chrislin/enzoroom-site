(() => {
  const Admin = window.EnzoAdmin;
  if (!Admin) return;
  const { showToast, escapeAttr, uploadImageFile, registerTab, isLocalMode } = Admin;

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const p4 = {
    loaded: false,
    allPages: [],
    selectedFile: '',
    sha: '',
    origDoc: null,
    origMap: new Map(),
    edits: new Map(),
    selectedImgEid: null,
  };

  function isEditableTextEl(el) {
    if (el.closest('script, style, svg, noscript')) return false;
    const tag = el.tagName;
    if (!['H1', 'H2', 'H3', 'H4', 'P', 'LI', 'A', 'SPAN', 'TD', 'TH', 'DT', 'DD', 'FIGCAPTION'].includes(tag)) return false;
    if (el.querySelector('h1,h2,h3,h4,p,div,section,article,ul,ol,table,img,svg,input,textarea,button')) return false;
    const txt = el.textContent.trim();
    return txt.length >= 2;
  }

  function prepareVisualDocuments(rawHtml) {
    const parser = new DOMParser();
    const origDoc = parser.parseFromString(rawHtml, 'text/html');
    const previewDoc = parser.parseFromString(rawHtml, 'text/html');
    const origMap = new Map();

    const origEls = Array.from(origDoc.body.querySelectorAll('*'));
    const prevEls = Array.from(previewDoc.body.querySelectorAll('*'));
    let eid = 0;

    for (let i = 0; i < origEls.length && i < prevEls.length; i++) {
      const o = origEls[i];
      const p = prevEls[i];
      if (o.tagName !== p.tagName) continue;
      if (o.tagName === 'IMG') {
        const idStr = `i${eid++}`;
        origMap.set(idStr, { type: 'img', el: o });
        p.setAttribute('data-enzo-eid', idStr);
        p.setAttribute('data-enzo-kind', 'img');
      } else if (isEditableTextEl(o)) {
        const idStr = `t${eid++}`;
        origMap.set(idStr, { type: 'text', el: o });
        p.setAttribute('data-enzo-eid', idStr);
        p.setAttribute('data-enzo-kind', 'text');
      }
    }

    const baseEl = previewDoc.createElement('base');
    baseEl.setAttribute('href', location.origin + '/');
    if (previewDoc.head) previewDoc.head.insertBefore(baseEl, previewDoc.head.firstChild);

    const styleEl = previewDoc.createElement('style');
    styleEl.textContent = `
      [data-enzo-eid] { transition: outline 0.12s ease, background-color 0.12s ease; cursor: pointer !important; }
      [data-enzo-eid]:hover { outline: 2px dashed #B88A5A !important; outline-offset: 2px; }
      [data-enzo-eid][contenteditable="true"] { outline: 2px solid #047857 !important; background: rgba(16,185,129,0.08) !important; cursor: text !important; }
      [data-enzo-modified="1"] { outline: 2px solid #059669 !important; outline-offset: 2px; }
    `;
    if (previewDoc.head) previewDoc.head.appendChild(styleEl);

    return {
      origDoc,
      origMap,
      previewHtml: `<!DOCTYPE html>\n${previewDoc.documentElement.outerHTML}`,
    };
  }

  registerTab({
    id: 'visual',
    label: '全站視覺編修與還原',
    mount(root) {
      root.innerHTML = `
        <div class="space-y-5">
          <!-- Top Control Bar -->
          <div class="bg-white rounded-2xl border border-aluminum/60 p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="text-base font-semibold text-matte-charcoal">全站所見即所得（Visual Inline Edit）與版本還原</h2>
                <p class="text-xs text-slate-warm mt-0.5">點擊下方網頁中任一文字直接修改、點擊圖片直接上傳替換；儲存時只精準寫回改動項目，完整保留版面與 SEO 結構。</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <span id="p4-edit-badge" class="text-[11px] px-3 py-1 rounded-full bg-arch-gray text-slate-warm font-medium">尚未修改</span>
                <button id="p4-reset-btn" type="button" class="px-3.5 py-2 rounded-full border border-aluminum text-xs text-slate-warm hover:text-matte-charcoal">重設未存變更</button>
                <button id="p4-save-btn" type="button" class="px-5 py-2 rounded-full bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 disabled:opacity-50" disabled>儲存並發布變更</button>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-aluminum/40">
              <span class="text-xs text-slate-warm">常用核心頁：</span>
              <button type="button" data-quick="index.html" class="p4-quick px-3 py-1.5 rounded-full bg-arch-gray text-xs font-medium text-matte-charcoal hover:bg-matte-charcoal hover:text-white transition-colors">首頁 (index.html)</button>
              <button type="button" data-quick="about.html" class="p4-quick px-3 py-1.5 rounded-full bg-arch-gray text-xs font-medium text-matte-charcoal hover:bg-matte-charcoal hover:text-white transition-colors">關於我們 (about.html)</button>
              <button type="button" data-quick="contact.html" class="p4-quick px-3 py-1.5 rounded-full bg-arch-gray text-xs font-medium text-matte-charcoal hover:bg-matte-charcoal hover:text-white transition-colors">聯絡據點 (contact.html)</button>
              <select id="p4-page-select" class="input-base max-w-xs text-xs font-mono py-1.5">
                <option value="">或從全站 364 頁挑選...</option>
              </select>
              <div class="ml-auto flex items-center gap-1 p-1 bg-arch-gray rounded-xl text-xs">
                <button id="p4-vp-desktop" type="button" class="px-2.5 py-1 rounded-lg bg-white text-matte-charcoal font-medium shadow-sm">桌機寬度</button>
                <button id="p4-vp-mobile" type="button" class="px-2.5 py-1 rounded-lg text-slate-warm">手機寬度</button>
              </div>
            </div>

            <!-- Selected Image Floating Toolbar -->
            <div id="p4-img-bar" class="hidden p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center gap-3">
              <img id="p4-img-thumb" src="" alt="" class="w-14 h-10 rounded-lg object-contain bg-white border border-amber-200 p-1 shrink-0" />
              <div class="flex-1 min-w-[200px]">
                <p class="text-[11px] font-semibold text-amber-900">已選取圖片 — 直接輸入路徑或上傳新圖片替換</p>
                <input id="p4-img-input" type="text" class="input-base font-mono text-xs mt-1 bg-white" />
              </div>
              <label class="px-3.5 py-2 rounded-xl bg-matte-charcoal text-white text-xs cursor-pointer hover:bg-amber-glow">
                上傳新圖
                <input id="p4-img-upload" type="file" accept="image/*" class="hidden" />
              </label>
              <button id="p4-img-apply" type="button" class="px-3.5 py-2 rounded-xl bg-amber-glow text-white text-xs font-medium">套用替換</button>
              <button id="p4-img-close" type="button" class="px-2.5 py-2 text-xs text-slate-warm hover:text-matte-charcoal">關閉</button>
            </div>
          </div>

          <!-- Live Visual Canvas -->
          <div class="bg-arch-gray rounded-2xl border border-aluminum/60 p-3 flex justify-center">
            <iframe id="p4-frame" title="Visual Page Editor" class="w-full h-[72vh] bg-white rounded-xl border border-aluminum/50 transition-all duration-200"></iframe>
          </div>

          <!-- Git Version History & 1-Click Rollback -->
          <div class="bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-aluminum/40">
              <div>
                <h3 class="text-sm font-semibold text-matte-charcoal">Git 版本紀錄與一鍵還原（支援全部頁面與 JSON 資料）</h3>
                <p class="text-xs text-slate-warm">誤改任何文字、產品或新聞資料，隨時可一鍵回復到歷史版本。</p>
              </div>
              <div class="flex items-center gap-2">
                <select id="p4-hist-file" class="input-base text-xs font-mono py-1.5">
                  <option value="index.html">index.html（首頁）</option>
                  <option value="about.html">about.html（關於我們）</option>
                  <option value="contact.html">contact.html（聯絡據點）</option>
                  <option value="data/products-catalog.json">data/products-catalog.json（產品目錄）</option>
                  <option value="data/news.json">data/news.json（新聞中心）</option>
                  <option value="data/showcase.json">data/showcase.json（成功案例）</option>
                  <option value="data/support.json">data/support.json（技術支援）</option>
                </select>
                <button id="p4-hist-refresh" type="button" class="px-3.5 py-1.5 rounded-full border border-aluminum text-xs hover:border-matte-charcoal">查詢紀錄</button>
              </div>
            </div>
            <div id="p4-hist-list" class="divide-y divide-aluminum/30 text-xs"></div>
          </div>
        </div>
      `;

      const byId = (id) => root.querySelector(`#${id}`);

      function updateEditBadge() {
        const n = p4.edits.size;
        byId('p4-edit-badge').textContent = n > 0 ? `已修改 ${n} 處（尚未發布）` : '尚未修改';
        byId('p4-edit-badge').className = n > 0
          ? 'text-[11px] px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300 font-medium'
          : 'text-[11px] px-3 py-1 rounded-full bg-arch-gray text-slate-warm font-medium';
        byId('p4-save-btn').disabled = n === 0;
      }

      function attachIframeInteractions() {
        const frame = byId('p4-frame');
        const idoc = frame.contentDocument;
        if (!idoc) return;

        idoc.addEventListener('click', (e) => {
          const target = e.target.closest('[data-enzo-eid]');
          if (!target) {
            if (e.target.closest('a, button')) e.preventDefault();
            return;
          }
          e.preventDefault();
          e.stopPropagation();

          const eid = target.getAttribute('data-enzo-eid');
          const kind = target.getAttribute('data-enzo-kind');
          if (kind === 'img') {
            p4.selectedImgEid = eid;
            const curSrc = target.getAttribute('src') || '';
            byId('p4-img-thumb').src = curSrc;
            byId('p4-img-input').value = curSrc;
            byId('p4-img-bar').classList.remove('hidden');
            return;
          }

          if (kind === 'text') {
            byId('p4-img-bar').classList.add('hidden');
            target.setAttribute('contenteditable', 'true');
            target.focus();
            if (!target._enzoBound) {
              target._enzoBound = true;
              target.addEventListener('input', () => {
                p4.edits.set(eid, { type: 'text', value: target.textContent });
                target.setAttribute('data-enzo-modified', '1');
                updateEditBadge();
              });
              target.addEventListener('blur', () => {
                target.removeAttribute('contenteditable');
              });
            }
          }
        }, true);
      }

      async function openVisualPage(file) {
        if (!file) return;
        if (isLocalMode()) {
          showToast('本機預覽模式無法讀取遠端 GitHub 頁面，請使用線上 /admin 登入模式。', 'info');
          return;
        }
        p4.selectedFile = file;
        p4.edits.clear();
        p4.selectedImgEid = null;
        byId('p4-img-bar').classList.add('hidden');
        updateEditBadge();
        byId('p4-page-select').value = file;

        const histSelect = byId('p4-hist-file');
        if (!Array.from(histSelect.options).some((o) => o.value === file)) {
          const opt = document.createElement('option');
          opt.value = file;
          opt.textContent = file;
          histSelect.insertBefore(opt, histSelect.firstChild);
        }
        histSelect.value = file;

        try {
          showToast(`載入 ${file} 視覺預覽中...`, 'info');
          const res = await fetch(`/api/admin/page?file=${encodeURIComponent(file)}`, { cache: 'no-store' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '讀取頁面失敗');
          p4.sha = data.sha || '';
          const prepared = prepareVisualDocuments(data.html);
          p4.origDoc = prepared.origDoc;
          p4.origMap = prepared.origMap;

          const frame = byId('p4-frame');
          frame.onload = () => attachIframeInteractions();
          frame.srcdoc = prepared.previewHtml;
          loadHistory(file);
        } catch (err) {
          showToast(err.message, 'error');
        }
      }

      async function loadHistory(file) {
        if (isLocalMode()) return;
        const target = file || byId('p4-hist-file').value;
        byId('p4-hist-list').innerHTML = '<div class="py-4 text-center text-slate-warm">載入版本紀錄中...</div>';
        try {
          const res = await fetch(`/api/admin/history?file=${encodeURIComponent(target)}`, { cache: 'no-store' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '讀取紀錄失敗');
          const commits = data.commits || [];
          byId('p4-hist-list').innerHTML = commits.length
            ? commits
                .map(
                  (c, idx) => `
              <div class="py-3 flex flex-wrap items-center justify-between gap-3">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <span class="font-mono text-[11px] px-2 py-0.5 rounded bg-arch-gray text-matte-charcoal">${escHtml(c.shortSha)}</span>
                    ${idx === 0 ? '<span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">目前線上版本</span>' : ''}
                    <span class="text-[11px] text-slate-warm">${escHtml(new Date(c.date).toLocaleString('zh-TW'))}</span>
                  </div>
                  <p class="text-xs text-matte-charcoal mt-1 truncate">${escHtml(c.message)}</p>
                </div>
                ${
                  idx > 0
                    ? `<button type="button" data-rb-file="${escapeAttr(target)}" data-rb-sha="${escapeAttr(c.sha)}" class="p4-rb-btn px-3 py-1.5 rounded-full border border-amber-glow/60 text-amber-glow text-[11px] font-medium hover:bg-amber-glow hover:text-white transition-colors">還原至此版本</button>`
                    : ''
                }
              </div>`
                )
                .join('')
            : '<div class="py-4 text-center text-slate-warm">尚無此檔案的歷史提交紀錄。</div>';
        } catch (err) {
          byId('p4-hist-list').innerHTML = `<div class="py-4 text-center text-red-600">${escHtml(err.message)}</div>`;
        }
      }

      async function loadAllPages() {
        if (p4.loaded) return;
        if (isLocalMode()) return;
        try {
          const res = await fetch('/api/admin/pages?scope=all', { cache: 'no-store' });
          const data = await res.json();
          p4.allPages = data.pages || [];
          p4.loaded = true;
          byId('p4-page-select').innerHTML =
            '<option value="">或從全站 ' + p4.allPages.length + ' 頁挑選...</option>' +
            p4.allPages.map((p) => `<option value="${escapeAttr(p.file)}">${escHtml(p.file)}（${escHtml(p.category)}）</option>`).join('');
          openVisualPage('index.html');
        } catch (err) {
          showToast(err.message, 'error');
        }
      }

      root.querySelectorAll('.p4-quick').forEach((btn) => {
        btn.addEventListener('click', () => openVisualPage(btn.dataset.quick));
      });
      byId('p4-page-select').addEventListener('change', (e) => {
        if (e.target.value) openVisualPage(e.target.value);
      });
      byId('p4-reset-btn').addEventListener('click', () => {
        if (p4.selectedFile) openVisualPage(p4.selectedFile);
      });
      byId('p4-vp-desktop').addEventListener('click', () => {
        byId('p4-frame').style.width = '100%';
        byId('p4-vp-desktop').className = 'px-2.5 py-1 rounded-lg bg-white text-matte-charcoal font-medium shadow-sm';
        byId('p4-vp-mobile').className = 'px-2.5 py-1 rounded-lg text-slate-warm';
      });
      byId('p4-vp-mobile').addEventListener('click', () => {
        byId('p4-frame').style.width = '390px';
        byId('p4-vp-mobile').className = 'px-2.5 py-1 rounded-lg bg-white text-matte-charcoal font-medium shadow-sm';
        byId('p4-vp-desktop').className = 'px-2.5 py-1 rounded-lg text-slate-warm';
      });

      byId('p4-img-upload').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          showToast('圖片上傳中...', 'info');
          const path = await uploadImageFile(file, 'assets/products');
          if (path) {
            byId('p4-img-input').value = path;
            byId('p4-img-thumb').src = path;
            showToast(`圖片已上傳：${path}，請點「套用替換」`);
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
        e.target.value = '';
      });

      byId('p4-img-apply').addEventListener('click', () => {
        if (!p4.selectedImgEid) return;
        const newSrc = byId('p4-img-input').value.trim();
        if (!newSrc) return;
        const idoc = byId('p4-frame').contentDocument;
        const el = idoc?.querySelector(`[data-enzo-eid="${p4.selectedImgEid}"]`);
        if (el) {
          el.setAttribute('src', newSrc);
          el.setAttribute('data-enzo-modified', '1');
        }
        p4.edits.set(p4.selectedImgEid, { type: 'img', value: newSrc });
        byId('p4-img-thumb').src = newSrc;
        updateEditBadge();
        showToast('已套用圖片替換，按右上角「儲存並發布變更」即同步上線。');
      });

      byId('p4-img-close').addEventListener('click', () => {
        byId('p4-img-bar').classList.add('hidden');
      });

      byId('p4-save-btn').addEventListener('click', async () => {
        if (!p4.selectedFile || !p4.origDoc || p4.edits.size === 0) return;
        const btn = byId('p4-save-btn');
        btn.disabled = true;
        btn.textContent = '發布中...';
        try {
          for (const [eid, change] of p4.edits.entries()) {
            const target = p4.origMap.get(eid);
            if (!target) continue;
            if (change.type === 'text') target.el.textContent = change.value;
            else if (change.type === 'img') target.el.setAttribute('src', change.value);
          }
          const finalHtml = `<!DOCTYPE html>\n${p4.origDoc.documentElement.outerHTML}\n`;
          const res = await fetch('/api/admin/page', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              file: p4.selectedFile,
              sha: p4.sha,
              html: finalHtml,
              commitMessage: `chore(admin): visual edit ${p4.selectedFile} (${p4.edits.size} changes)`,
            }),
          });
          const out = await res.json();
          if (!res.ok) throw new Error(out.error || '發布失敗');
          p4.sha = out.sha || '';
          p4.edits.clear();
          updateEditBadge();
          showToast(`已成功發布 ${p4.selectedFile}（${(out.commitSha || '').slice(0, 7)}），約 1 分鐘上線！`);
          loadHistory(p4.selectedFile);
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.textContent = '儲存並發布變更';
          updateEditBadge();
        }
      });

      byId('p4-hist-refresh').addEventListener('click', () => loadHistory(byId('p4-hist-file').value));
      byId('p4-hist-file').addEventListener('change', () => loadHistory(byId('p4-hist-file').value));

      byId('p4-hist-list').addEventListener('click', async (e) => {
        const btn = e.target.closest('.p4-rb-btn');
        if (!btn) return;
        const file = btn.dataset.rbFile;
        const commitSha = btn.dataset.rbSha;
        if (!confirm(`確定要將「${file}」還原到版本 ${commitSha.slice(0, 7)} 並立即發布上線嗎？`)) return;
        btn.disabled = true;
        btn.textContent = '還原中...';
        try {
          const res = await fetch('/api/admin/rollback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ file, commitSha }),
          });
          const out = await res.json();
          if (!res.ok) throw new Error(out.error || '還原失敗');
          showToast(`已將 ${file} 還原至 ${out.restoredFrom}（新 Commit ${(out.commitSha || '').slice(0, 7)}），約 1 分鐘生效！`);
          if (file === p4.selectedFile) openVisualPage(file);
          else loadHistory(file);
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = '還原至此版本';
        }
      });

      root._loadAllPages = loadAllPages;
    },
    onActivate(root) {
      root._loadAllPages && root._loadAllPages();
    },
  });
})();
