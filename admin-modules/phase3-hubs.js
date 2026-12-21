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

  const ARRAY_VAR_BLACKLIST = new Set(['WEEKDAYS_ZH', 'lines', 'dataLayer']);

  function findBalancedBracketEnd(str, openIdx) {
    let depth = 0;
    let quote = '';
    let escaped = false;
    let inLineComment = false;
    let inBlockComment = false;
    for (let i = openIdx; i < str.length; i++) {
      const ch = str[i];
      const next = str[i + 1];
      if (inLineComment) {
        if (ch === '\n') inLineComment = false;
        continue;
      }
      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          i++;
        }
        continue;
      }
      if (quote) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === quote) {
          quote = '';
        }
        continue;
      }
      if (ch === '/' && next === '/') {
        inLineComment = true;
        i++;
        continue;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i++;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch;
        continue;
      }
      if (ch === '[') depth++;
      else if (ch === ']') {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  function extractHubArray(html) {
    const re = /(?:const|let)\s+([a-zA-Z0-9_]+)\s*=\s*\[/g;
    let match;
    while ((match = re.exec(html)) !== null) {
      const varName = match[1];
      if (ARRAY_VAR_BLACKLIST.has(varName)) continue;
      const openIdx = match.index + match[0].length - 1;
      const closeIdx = findBalancedBracketEnd(html, openIdx);
      if (closeIdx === -1) continue;
      const literal = html.slice(openIdx, closeIdx + 1);
      try {
        const arr = Function(`"use strict"; return (${literal});`)();
        if (Array.isArray(arr) && arr.length > 0 && typeof arr[0] === 'object' && arr[0] !== null && ('name' in arr[0] || 'title' in arr[0])) {
          return { varName, start: openIdx, end: closeIdx + 1, items: arr };
        }
      } catch {
        // skip non-literal arrays
      }
    }
    return null;
  }

  const p3 = {
    loaded: false,
    mode: 'hubs',
    hubPages: [],
    solutionPages: [],
    selectedFile: '',
    sha: '',
    rawHtml: '',
    arrayInfo: null,
    items: [],
    doc: null,
    textNodes: [],
    imgNodes: [],
  };

  function collectEditableSections(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const main = doc.querySelector('main') || doc.body;
    const textNodes = [];
    Array.from(main.querySelectorAll('h1, h2, h3, p')).forEach((el) => {
      if (el.closest('script') || el.closest('nav') || el.closest('#empty-state')) return;
      if (el.children.length > 0 && el.querySelector('a, button, svg, input')) return;
      const txt = el.textContent.trim();
      if (txt.length < 2) return;
      textNodes.push({ tag: el.tagName.toLowerCase(), el, text: txt });
    });
    const imgNodes = Array.from(main.querySelectorAll('img')).filter((img) => {
      const src = img.getAttribute('src') || '';
      return src && !src.includes('enzo-logo.png');
    });
    return { doc, textNodes: textNodes.slice(0, 60), imgNodes: imgNodes.slice(0, 24) };
  }

  registerTab({
    id: 'hubs',
    label: '專館與方案管理',
    mount(root) {
      root.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside class="lg:col-span-4 bg-white rounded-2xl border border-aluminum/60 overflow-hidden">
            <div class="p-4 border-b border-aluminum/40 space-y-3">
              <div class="grid grid-cols-2 gap-1.5 p-1 bg-arch-gray rounded-xl">
                <button id="p3-mode-hubs" type="button" class="py-1.5 rounded-lg text-xs font-medium bg-matte-charcoal text-white">品牌專館 (<span id="p3-hub-num">0</span>)</button>
                <button id="p3-mode-sols" type="button" class="py-1.5 rounded-lg text-xs font-medium text-slate-warm">解決方案 (<span id="p3-sol-num">0</span>)</button>
              </div>
              <input id="p3-search" type="text" placeholder="搜尋專館或方案檔名..." class="input-base text-xs" />
            </div>
            <div id="p3-list" class="divide-y divide-aluminum/30 max-h-[68vh] overflow-y-auto text-xs"></div>
          </aside>

          <section class="lg:col-span-8 space-y-5">
            <div id="p3-empty" class="bg-white rounded-2xl border border-aluminum/60 p-12 text-center text-sm text-slate-warm">
              請從左側選擇任一品牌專館（如 Yealink、Poly、Logitech）或解決方案頁，即可直接編修卡片排序、文案與圖片。
            </div>

            <div id="p3-editor" class="hidden space-y-5">
              <div class="bg-white rounded-2xl border border-aluminum/60 p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p class="text-[11px] font-mono text-amber-glow" id="p3-file-label"></p>
                  <h3 class="text-base font-semibold text-matte-charcoal" id="p3-heading"></h3>
                </div>
                <div class="flex items-center gap-2">
                  <a id="p3-preview-link" href="#" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-full border border-aluminum text-xs text-slate-warm hover:text-matte-charcoal">開啟前台 &nearr;</a>
                  <button id="p3-save-btn" type="button" class="px-5 py-2 rounded-full bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800">儲存並發布此頁</button>
                </div>
              </div>

              <!-- Hub Product Cards Editor (shown when JS array detected) -->
              <div id="p3-cards-wrap" class="hidden bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-aluminum/40">
                  <div>
                    <h4 class="text-sm font-semibold text-matte-charcoal">專館產品卡片清單（<span id="p3-cards-count">0</span> 款）</h4>
                    <p class="text-[11px] text-slate-warm">可直接新增、修改、上下排序或刪除專館內顯示的機型卡片與縮圖。</p>
                  </div>
                  <button id="p3-add-card" type="button" class="px-3.5 py-1.5 rounded-full bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow">＋ 新增卡片</button>
                </div>
                <div id="p3-cards-list" class="space-y-3"></div>
              </div>

              <!-- Page SEO & Section Text/Image Editor -->
              <div class="bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
                <h4 class="text-sm font-semibold text-matte-charcoal border-b border-aluminum/40 pb-2">頁面標題、SEO 與各章節文案／配圖</h4>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-medium mb-1">網頁標題（&lt;title&gt;）</label>
                    <input id="p3-title" type="text" class="input-base text-xs" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">SEO 描述（meta description）</label>
                    <input id="p3-meta-desc" type="text" class="input-base text-xs" />
                  </div>
                </div>
                <div id="p3-images-wrap" class="space-y-2.5"></div>
                <div id="p3-texts-wrap" class="space-y-2.5"></div>
              </div>
            </div>
          </section>
        </div>
      `;

      const byId = (id) => root.querySelector(`#${id}`);

      function renderSidebar() {
        const q = byId('p3-search').value.trim().toLowerCase();
        const src = p3.mode === 'hubs' ? p3.hubPages : p3.solutionPages;
        const list = src.filter((p) => !q || p.file.toLowerCase().includes(q));
        byId('p3-hub-num').textContent = p3.hubPages.length;
        byId('p3-sol-num').textContent = p3.solutionPages.length;
        byId('p3-list').innerHTML = list
          .map((p) => {
            const active = p.file === p3.selectedFile;
            return `<button type="button" data-file="${escapeAttr(p.file)}" class="p3-page-btn w-full text-left px-4 py-2.5 hover:bg-arch-gray/70 transition-colors flex items-center justify-between gap-2 ${active ? 'bg-arch-gray border-l-4 border-amber-glow font-medium' : ''}">
              <span class="font-mono text-[11.5px] text-matte-charcoal truncate">${escHtml(p.file)}</span>
              <span class="text-[10px] text-slate-warm shrink-0">${Math.round((p.size || 0) / 1024)}KB</span>
            </button>`;
          })
          .join('');
      }

      function renderHubCards() {
        const wrap = byId('p3-cards-wrap');
        if (!p3.arrayInfo) {
          wrap.classList.add('hidden');
          return;
        }
        wrap.classList.remove('hidden');
        byId('p3-cards-count').textContent = p3.items.length;
        byId('p3-cards-list').innerHTML = p3.items
          .map((item, i) => {
            const nameVal = item.name ?? item.title ?? '';
            const subVal = item.seriesLabel ?? item.sub ?? item.cat ?? '';
            const roomVal = item.roomLabel ?? item.cat ?? '';
            const descVal = item.summary ?? item.desc ?? '';
            const imgVal = item.img ?? item.image ?? '';
            const urlVal = item.url ?? '';
            const tagsArr = Array.isArray(item.tags) ? item.tags : Array.isArray(item.specs) ? item.specs : [];
            return `
            <div class="p-4 rounded-xl bg-arch-gray/50 border border-aluminum/50 space-y-2.5" data-cidx="${i}">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-semibold text-amber-glow">#${i + 1} ${escHtml(nameVal)}</span>
                <div class="flex items-center gap-1">
                  <button type="button" data-act="up" class="px-2 py-1 text-[11px] rounded border border-aluminum bg-white">↑</button>
                  <button type="button" data-act="down" class="px-2 py-1 text-[11px] rounded border border-aluminum bg-white">↓</button>
                  <button type="button" data-act="del" class="px-2 py-1 text-[11px] rounded border border-red-200 text-red-600 bg-white">刪除</button>
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input data-k="name" value="${escapeAttr(nameVal)}" placeholder="產品名稱" class="input-base text-xs font-medium" />
                <input data-k="sub" value="${escapeAttr(subVal)}" placeholder="系列／分類標籤" class="input-base text-xs" />
                <input data-k="room" value="${escapeAttr(roomVal)}" placeholder="適用空間／副標" class="input-base text-xs" />
              </div>
              <textarea data-k="summary" rows="2" placeholder="產品簡介" class="input-base text-xs">${escHtml(descVal)}</textarea>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div class="flex gap-1.5">
                  <input data-k="img" value="${escapeAttr(imgVal)}" placeholder="圖片路徑" class="input-base font-mono text-[11px]" />
                  <label class="shrink-0 px-2.5 py-2 rounded-xl border border-aluminum bg-white text-[11px] cursor-pointer hover:border-matte-charcoal">
                    上傳
                    <input type="file" accept="image/*" data-act="upload" class="hidden" />
                  </label>
                </div>
                <input data-k="url" value="${escapeAttr(urlVal)}" placeholder="獨立頁連結（如 product-xxx.html）" class="input-base font-mono text-[11px]" />
              </div>
              <input data-k="tags" value="${escapeAttr(tagsArr.join(' | '))}" placeholder="特色標籤（以 | 分隔）" class="input-base text-[11px]" />
            </div>`;
          })
          .join('');
      }

      async function openFile(file) {
        p3.selectedFile = file;
        renderSidebar();
        byId('p3-empty').classList.add('hidden');
        byId('p3-editor').classList.remove('hidden');
        byId('p3-file-label').textContent = file;
        byId('p3-heading').textContent = '載入中...';
        byId('p3-preview-link').href = file;
        try {
          const res = await fetch(`/api/admin/page?file=${encodeURIComponent(file)}`, { cache: 'no-store' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '讀取失敗');
          p3.sha = data.sha || '';
          p3.rawHtml = data.html;
          p3.arrayInfo = extractHubArray(data.html);
          p3.items = p3.arrayInfo ? JSON.parse(JSON.stringify(p3.arrayInfo.items)) : [];

          const parsed = collectEditableSections(data.html);
          p3.doc = parsed.doc;
          p3.textNodes = parsed.textNodes;
          p3.imgNodes = parsed.imgNodes;

          byId('p3-heading').textContent = p3.doc.querySelector('h1')?.textContent.trim() || file;
          byId('p3-title').value = p3.doc.querySelector('title')?.textContent.trim() || '';
          byId('p3-meta-desc').value = p3.doc.querySelector('meta[name="description"]')?.getAttribute('content') || '';

          renderHubCards();

          byId('p3-images-wrap').innerHTML = p3.imgNodes.length
            ? '<p class="text-xs font-semibold text-matte-charcoal pt-2">頁面配圖（' + p3.imgNodes.length + ' 張）</p>' +
              p3.imgNodes
                .map((img, idx) => {
                  const src = img.getAttribute('src') || '';
                  return `<div class="flex items-center gap-3 p-2.5 rounded-xl bg-arch-gray/40 border border-aluminum/40" data-iidx="${idx}">
                    <img src="${escapeAttr(src)}" class="w-16 h-12 rounded-lg object-contain bg-white border border-aluminum/30 p-1 shrink-0" />
                    <input data-ifield="src" value="${escapeAttr(src)}" class="input-base font-mono text-[11px]" />
                    <label class="shrink-0 px-2.5 py-2 rounded-xl bg-matte-charcoal text-white text-[11px] cursor-pointer hover:bg-amber-glow">
                      換圖
                      <input type="file" accept="image/*" data-iact="upload" class="hidden" />
                    </label>
                  </div>`;
                })
                .join('')
            : '';

          byId('p3-texts-wrap').innerHTML =
            '<p class="text-xs font-semibold text-matte-charcoal pt-2">章節標題與內文（' + p3.textNodes.length + ' 處）</p>' +
            p3.textNodes
              .map(
                (t, idx) => `<div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start" data-tidx="${idx}">
                  <span class="sm:col-span-1 text-[10px] font-mono uppercase px-2 py-1 rounded bg-arch-gray text-slate-warm text-center">${escHtml(t.tag)}</span>
                  <textarea data-tfield="text" rows="${t.text.length > 60 ? 2 : 1}" class="sm:col-span-11 input-base text-xs">${escHtml(t.text)}</textarea>
                </div>`
              )
              .join('');
        } catch (err) {
          showToast(err.message, 'error');
        }
      }

      async function loadLists() {
        if (p3.loaded) return;
        if (isLocalMode()) {
          showToast('本機預覽模式無法讀取遠端專館清單，請登入線上 /admin 後台。', 'info');
          return;
        }
        try {
          const [rHub, rSol] = await Promise.all([
            fetch('/api/admin/pages?scope=hubs', { cache: 'no-store' }),
            fetch('/api/admin/pages?scope=solutions', { cache: 'no-store' }),
          ]);
          const dHub = await rHub.json();
          const dSol = await rSol.json();
          p3.hubPages = dHub.pages || [];
          p3.solutionPages = dSol.pages || [];
          p3.loaded = true;
          renderSidebar();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }

      byId('p3-mode-hubs').addEventListener('click', () => {
        p3.mode = 'hubs';
        byId('p3-mode-hubs').className = 'py-1.5 rounded-lg text-xs font-medium bg-matte-charcoal text-white';
        byId('p3-mode-sols').className = 'py-1.5 rounded-lg text-xs font-medium text-slate-warm';
        renderSidebar();
      });
      byId('p3-mode-sols').addEventListener('click', () => {
        p3.mode = 'solutions';
        byId('p3-mode-sols').className = 'py-1.5 rounded-lg text-xs font-medium bg-matte-charcoal text-white';
        byId('p3-mode-hubs').className = 'py-1.5 rounded-lg text-xs font-medium text-slate-warm';
        renderSidebar();
      });
      byId('p3-search').addEventListener('input', renderSidebar);
      byId('p3-list').addEventListener('click', (e) => {
        const btn = e.target.closest('.p3-page-btn');
        if (btn) openFile(btn.dataset.file);
      });

      byId('p3-cards-list').addEventListener('input', (e) => {
        const box = e.target.closest('[data-cidx]');
        if (!box || !e.target.dataset.k) return;
        const item = p3.items[Number(box.dataset.cidx)];
        const k = e.target.dataset.k;
        const v = e.target.value;
        if (k === 'name') {
          if ('title' in item && !('name' in item)) item.title = v;
          else item.name = v;
        } else if (k === 'sub') {
          if ('seriesLabel' in item) item.seriesLabel = v;
          else if ('sub' in item) item.sub = v;
          else item.cat = v;
        } else if (k === 'room') {
          if ('roomLabel' in item) item.roomLabel = v;
          else item.cat = v;
        } else if (k === 'summary') {
          if ('desc' in item && !('summary' in item)) item.desc = v;
          else item.summary = v;
        } else if (k === 'img') {
          if ('image' in item && !('img' in item)) item.image = v.trim();
          else item.img = v.trim();
        } else if (k === 'url') {
          item.url = v.trim();
        } else if (k === 'tags') {
          const arr = v.split('|').map((s) => s.trim()).filter(Boolean);
          if ('specs' in item && !('tags' in item)) item.specs = arr;
          else item.tags = arr;
        }
      });

      byId('p3-cards-list').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        const i = Number(btn.closest('[data-cidx]').dataset.cidx);
        const act = btn.dataset.act;
        if (act === 'up' && i > 0) [p3.items[i - 1], p3.items[i]] = [p3.items[i], p3.items[i - 1]];
        if (act === 'down' && i < p3.items.length - 1) [p3.items[i + 1], p3.items[i]] = [p3.items[i], p3.items[i + 1]];
        if (act === 'del') p3.items.splice(i, 1);
        renderHubCards();
      });

      byId('p3-cards-list').addEventListener('change', async (e) => {
        if (e.target.dataset.act !== 'upload') return;
        const file = e.target.files?.[0];
        if (!file) return;
        const i = Number(e.target.closest('[data-cidx]').dataset.cidx);
        const folder = p3.selectedFile.includes('accessories') ? 'assets/accessories' : 'assets/products';
        try {
          showToast('卡片圖片上傳中...', 'info');
          const path = await uploadImageFile(file, folder);
          if (path) {
            if ('image' in p3.items[i] && !('img' in p3.items[i])) p3.items[i].image = path;
            else p3.items[i].img = path;
            renderHubCards();
            showToast(`圖片已上傳：${path}`);
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
        e.target.value = '';
      });

      byId('p3-add-card').addEventListener('click', () => {
        const template = p3.items[0] ? JSON.parse(JSON.stringify(p3.items[0])) : { name: '', series: 'all', seriesLabel: '', room: 'all', roomLabel: '', summary: '', tags: [], img: 'assets/brands/enzo-logo.png', url: '', keywords: '' };
        if ('name' in template) template.name = '新產品型號（請編輯）';
        if ('title' in template) template.title = '新產品型號（請編輯）';
        if ('summary' in template) template.summary = '請輸入產品特色簡介';
        if ('desc' in template) template.desc = '請輸入產品特色簡介';
        if ('id' in template) template.id = `item-${Date.now().toString(36)}`;
        p3.items.unshift(template);
        renderHubCards();
      });

      byId('p3-images-wrap').addEventListener('change', async (e) => {
        if (e.target.dataset.iact !== 'upload') return;
        const file = e.target.files?.[0];
        if (!file) return;
        const row = e.target.closest('[data-iidx]');
        try {
          showToast('頁面配圖上傳中...', 'info');
          const path = await uploadImageFile(file, 'assets/products');
          if (path) {
            row.querySelector('[data-ifield="src"]').value = path;
            row.querySelector('img').src = path;
            showToast(`配圖已上傳：${path}`);
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
        e.target.value = '';
      });

      byId('p3-save-btn').addEventListener('click', async () => {
        if (!p3.selectedFile || !p3.doc) return;
        const btn = byId('p3-save-btn');
        btn.disabled = true;
        btn.textContent = '發布中...';
        try {
          const titleVal = byId('p3-title').value.trim();
          const descVal = byId('p3-meta-desc').value.trim();
          if (titleVal && p3.doc.querySelector('title')) p3.doc.querySelector('title').textContent = titleVal;
          if (descVal && p3.doc.querySelector('meta[name="description"]')) {
            p3.doc.querySelector('meta[name="description"]').setAttribute('content', descVal);
          }

          root.querySelectorAll('[data-tidx]').forEach((row) => {
            const node = p3.textNodes[Number(row.dataset.tidx)];
            const val = row.querySelector('[data-tfield="text"]').value.trim();
            if (node && val !== node.text) {
              node.el.textContent = val;
              node.text = val;
            }
          });
          root.querySelectorAll('[data-iidx]').forEach((row) => {
            const img = p3.imgNodes[Number(row.dataset.iidx)];
            const val = row.querySelector('[data-ifield="src"]').value.trim();
            if (img && val) img.setAttribute('src', val);
          });

          let finalHtml = `<!DOCTYPE html>\n${p3.doc.documentElement.outerHTML}\n`;
          if (p3.arrayInfo) {
            const freshInfo = extractHubArray(finalHtml);
            if (freshInfo) {
              const serialized = JSON.stringify(p3.items, null, 2);
              finalHtml = finalHtml.slice(0, freshInfo.start) + serialized + finalHtml.slice(freshInfo.end);
            }
          }

          const res = await fetch('/api/admin/page', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              file: p3.selectedFile,
              sha: p3.sha,
              html: finalHtml,
              commitMessage: `chore(admin): update hub/solution page ${p3.selectedFile}`,
            }),
          });
          const out = await res.json();
          if (!res.ok) throw new Error(out.error || '儲存失敗');
          p3.sha = out.sha || '';
          showToast(`已成功發布 ${p3.selectedFile}（${(out.commitSha || '').slice(0, 7)}），約 1 分鐘上線！`);
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = '儲存並發布此頁';
        }
      });

      root._loadLists = loadLists;
    },
    onActivate(root) {
      root._loadLists && root._loadLists();
    },
  });
})();
