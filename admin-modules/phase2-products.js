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

  const p2 = {
    loaded: false,
    pages: [],
    selectedFile: '',
    sha: '',
    doc: null,
    heroImgEl: null,
    dmImgEl: null,
    h1El: null,
    subtitleEl: null,
    introEl: null,
    highlightItems: [],
    specItems: [],
  };

  function brandFromFilename(file) {
    const parts = file.replace(/^product-/, '').replace(/\.html$/, '').split('-');
    return (parts[0] || 'other').toLowerCase();
  }

  function parseProductDom(html) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const main = doc.querySelector('main') || doc.body;
    const firstSec = main.querySelector('section') || main;

    const h1El = main.querySelector('h1');
    let subtitleEl = null;
    let introEl = null;
    if (h1El) {
      const heroCol = h1El.closest('[class*="col-span"], div.space-y-5, div.space-y-6') || h1El.parentElement;
      const pNodes = Array.from(heroCol.querySelectorAll('p')).filter((p) => p.textContent.trim().length > 4);
      subtitleEl = pNodes[0] || null;
      introEl = pNodes[1] || null;
    }

    const heroImgs = Array.from(firstSec.querySelectorAll('img')).filter((img) => {
      const src = img.getAttribute('src') || '';
      return !src.includes('assets/brands/');
    });
    const heroImgEl = heroImgs[0] || null;

    const brochureSec = doc.getElementById('brochure');
    const dmImgEl = brochureSec ? brochureSec.querySelector('img') : null;

    const highlightItems = [];
    Array.from(main.querySelectorAll('h3')).forEach((h3) => {
      const card = h3.closest('div');
      if (!card) return;
      const p = card.querySelector('p');
      if (p && !card.closest('#full-specs') && !card.closest('#brochure') && !card.closest('table')) {
        highlightItems.push({ titleEl: h3, bodyEl: p });
      }
    });

    const specItems = [];
    const tableRows = Array.from(main.querySelectorAll('table tr'));
    if (tableRows.length > 0) {
      tableRows.forEach((tr) => {
        const th = tr.querySelector('th');
        const td = tr.querySelector('td');
        if (th && td) specItems.push({ kind: 'table', labelEl: th, valueEl: td });
      });
    } else {
      const fullSpecs = doc.getElementById('full-specs');
      if (fullSpecs) {
        Array.from(fullSpecs.querySelectorAll('h3')).forEach((h3) => {
          const row = h3.closest('.grid');
          if (!row) return;
          const valBox = row.children[1];
          if (valBox) specItems.push({ kind: 'block', labelEl: h3, valueEl: valBox });
        });
      }
    }

    return { doc, h1El, subtitleEl, introEl, heroImgEl, dmImgEl, highlightItems, specItems };
  }

  function ensureBrochureSection(doc, dmPath, productName, file) {
    const slug = file.replace(/^product-/, '').replace(/\.html$/, '');
    const dlName = `${slug.toUpperCase()}-DM.jpg`;
    let brochureSec = doc.getElementById('brochure');
    if (brochureSec) {
      brochureSec.querySelectorAll('a[href]').forEach((a) => a.setAttribute('href', dmPath));
      const img = brochureSec.querySelector('img');
      if (img) img.setAttribute('src', dmPath);
      return;
    }

    const main = doc.querySelector('main') || doc.body;
    const h1 = main.querySelector('h1');
    if (h1) {
      const heroCol = h1.closest('[class*="col-span"], div.space-y-5, div.space-y-6') || h1.parentElement;
      const btnWrap = heroCol ? heroCol.querySelector('div.flex.flex-wrap.gap-3, div.flex.flex-wrap.gap-3\\.5') : null;
      if (btnWrap && !btnWrap.querySelector('a[href="#brochure"]')) {
        const btn = doc.createElement('a');
        btn.setAttribute('href', '#brochure');
        btn.setAttribute('class', 'px-6 py-3 bg-white border border-amber-glow/60 text-amber-glow rounded-full text-sm font-medium hover:bg-amber-glow hover:text-white transition-colors');
        btn.textContent = '檢視產品電子型錄';
        btnWrap.appendChild(btn);
      }
    }

    const sec = doc.createElement('section');
    sec.setAttribute('id', 'brochure');
    sec.setAttribute('class', 'py-16 sm:py-24 bg-white border-b border-aluminum/35 scroll-mt-24');
    sec.innerHTML = `
      <div class="max-w-5xl mx-auto px-6 md:px-10">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p class="text-xs uppercase tracking-[0.2em] text-amber-glow font-medium mb-2">Official Brochure</p>
            <h2 class="text-2xl sm:text-3xl font-medium text-matte-charcoal">產品官方電子型錄</h2>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <a href="${escapeAttr(dmPath)}" target="_blank" rel="noopener" class="px-5 py-2.5 bg-white border border-aluminum text-matte-charcoal rounded-full text-xs font-medium hover:border-matte-charcoal transition-colors">另開高解析原圖 &nearr;</a>
            <a href="${escapeAttr(dmPath)}" download="${escapeAttr(dlName)}" class="px-5 py-2.5 bg-matte-charcoal text-white rounded-full text-xs font-medium hover:bg-amber-glow transition-colors">下載產品型錄</a>
          </div>
        </div>
        <div class="rounded-3xl border border-aluminum/60 bg-arch-gray/50 p-4 sm:p-8 flex justify-center">
          <a href="${escapeAttr(dmPath)}" target="_blank" rel="noopener" class="block max-w-4xl w-full rounded-2xl overflow-hidden shadow-sm border border-aluminum/40 bg-white">
            <img src="${escapeAttr(dmPath)}" alt="${escapeAttr(productName)} 官方電子型錄" loading="lazy" class="w-full h-auto block" />
          </a>
        </div>
      </div>`;

    const sections = Array.from(main.querySelectorAll(':scope > section'));
    if (sections.length >= 2) {
      main.insertBefore(sec, sections[sections.length - 1]);
    } else {
      main.appendChild(sec);
    }
  }

  function syncJsonLd(doc, { name, desc, heroPath, dmPath }) {
    const ldScript = doc.querySelector('script[type="application/ld+json"]');
    if (!ldScript) return;
    try {
      const ld = JSON.parse(ldScript.textContent);
      const nodes = Array.isArray(ld['@graph']) ? ld['@graph'] : [ld];
      const imgs = [];
      if (heroPath) imgs.push(heroPath.startsWith('http') ? heroPath : `https://enzo.com.tw/${heroPath}`);
      if (dmPath) imgs.push(dmPath.startsWith('http') ? dmPath : `https://enzo.com.tw/${dmPath}`);
      for (const n of nodes) {
        if (n['@type'] === 'ItemPage') {
          if (name) n.name = name;
          if (desc) n.description = desc;
          if (imgs.length) n.image = imgs;
        }
      }
      ldScript.textContent = '\n  ' + JSON.stringify(ld, null, 2).replace(/</g, '\\u003c') + '\n  ';
    } catch {
      // keep original JSON-LD if custom formatted
    }
  }

  registerTab({
    id: 'product-editor',
    label: '既有產品頁編修',
    mount(root) {
      root.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside class="lg:col-span-4 bg-white rounded-2xl border border-aluminum/60 overflow-hidden">
            <div class="p-4 border-b border-aluminum/40 space-y-2.5">
              <div class="flex items-center justify-between">
                <h2 class="text-sm font-semibold text-matte-charcoal">全站獨立產品頁（<span id="p2-count">0</span>）</h2>
                <button id="p2-reload-list" type="button" class="text-[11px] text-amber-glow hover:underline">重新整理</button>
              </div>
              <input id="p2-search" type="text" placeholder="搜尋檔名，如 yealink、a40、x52、meetup..." class="input-base text-xs" />
              <select id="p2-brand-filter" class="input-base text-xs">
                <option value="all">全部品牌</option>
              </select>
            </div>
            <div id="p2-list" class="divide-y divide-aluminum/30 max-h-[68vh] overflow-y-auto text-xs"></div>
          </aside>

          <section class="lg:col-span-8 space-y-5">
            <div id="p2-empty" class="bg-white rounded-2xl border border-aluminum/60 p-12 text-center text-sm text-slate-warm">
              請從左側搜尋並點選任一支既有 <code class="px-1.5 py-0.5 rounded bg-arch-gray">product-*.html</code> 獨立產品頁，即可直接編修文字、規格、主圖與電子型錄（DM）。
            </div>

            <div id="p2-editor" class="hidden space-y-5">
              <div class="bg-white rounded-2xl border border-aluminum/60 p-5 flex flex-wrap items-center justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-[11px] font-mono text-amber-glow" id="p2-file-label"></p>
                  <h3 class="text-base font-semibold text-matte-charcoal truncate" id="p2-heading"></h3>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <a id="p2-preview-link" href="#" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-full border border-aluminum text-xs text-slate-warm hover:text-matte-charcoal">開啟前台 &nearr;</a>
                  <button id="p2-save-btn" type="button" class="px-5 py-2 rounded-full bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800">儲存並發布此頁</button>
                  <button id="p2-del-btn" type="button" class="px-3.5 py-2 rounded-full border border-red-200 text-red-600 text-xs hover:bg-red-50">下架刪除</button>
                </div>
              </div>

              <!-- Basic Info & SEO -->
              <div class="bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
                <h4 class="text-sm font-semibold text-matte-charcoal border-b border-aluminum/40 pb-2">一、標題、簡介與 SEO 資訊</h4>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-medium mb-1">頁面 H1 產品名稱</label>
                    <input id="p2-h1" type="text" class="input-base text-xs" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">瀏覽器標題（&lt;title&gt;）</label>
                    <input id="p2-title" type="text" class="input-base text-xs" />
                  </div>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">產品副標</label>
                  <input id="p2-subtitle" type="text" class="input-base text-xs" />
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">主介紹段落</label>
                  <textarea id="p2-intro" rows="3" class="input-base text-xs"></textarea>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">SEO Meta Description</label>
                  <textarea id="p2-meta-desc" rows="2" class="input-base text-xs"></textarea>
                </div>
              </div>

              <!-- Hero Image & DM Brochure -->
              <div class="bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
                <h4 class="text-sm font-semibold text-matte-charcoal border-b border-aluminum/40 pb-2">二、產品實機主圖與官方電子型錄（DM）</h4>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div class="space-y-2.5 p-4 rounded-xl bg-arch-gray/50 border border-aluminum/40">
                    <label class="block text-xs font-semibold text-matte-charcoal">產品實機主圖</label>
                    <div class="h-36 rounded-xl bg-white border border-aluminum/40 flex items-center justify-center p-3 overflow-hidden">
                      <img id="p2-hero-preview" src="assets/brands/enzo-logo.png" alt="Hero" class="max-h-full max-w-full object-contain" />
                    </div>
                    <div class="flex gap-2">
                      <input id="p2-hero-path" type="text" class="input-base font-mono text-xs" />
                      <label class="shrink-0 px-3 py-2 rounded-xl bg-matte-charcoal text-white text-xs cursor-pointer hover:bg-amber-glow">
                        上傳換圖
                        <input id="p2-hero-upload" type="file" accept="image/*" class="hidden" />
                      </label>
                    </div>
                  </div>

                  <div class="space-y-2.5 p-4 rounded-xl bg-arch-gray/50 border border-aluminum/40">
                    <label class="block text-xs font-semibold text-matte-charcoal">官方電子型錄（DM）</label>
                    <div class="h-36 rounded-xl bg-white border border-aluminum/40 flex items-center justify-center p-3 overflow-hidden">
                      <img id="p2-dm-preview" src="" alt="DM" class="hidden max-h-full max-w-full object-contain" />
                      <span id="p2-dm-none" class="text-xs text-slate-warm">此頁尚未掛載電子型錄（上傳後自動建立 #brochure 區塊）</span>
                    </div>
                    <div class="flex gap-2">
                      <input id="p2-dm-path" type="text" placeholder="assets/products/xxx-dm.jpg" class="input-base font-mono text-xs" />
                      <label class="shrink-0 px-3 py-2 rounded-xl bg-amber-glow text-white text-xs cursor-pointer hover:bg-matte-charcoal">
                        上傳 DM
                        <input id="p2-dm-upload" type="file" accept="image/*" class="hidden" />
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Highlights -->
              <div class="bg-white rounded-2xl border border-aluminum/60 p-6 space-y-3">
                <h4 class="text-sm font-semibold text-matte-charcoal border-b border-aluminum/40 pb-2">三、核心特色亮點卡片（<span id="p2-hl-count">0</span>）</h4>
                <div id="p2-highlights" class="space-y-3"></div>
              </div>

              <!-- Specifications -->
              <div class="bg-white rounded-2xl border border-aluminum/60 p-6 space-y-3">
                <h4 class="text-sm font-semibold text-matte-charcoal border-b border-aluminum/40 pb-2">四、技術規格表（<span id="p2-spec-count">0</span> 列）</h4>
                <div id="p2-specs" class="space-y-2.5"></div>
              </div>

              <!-- Advanced Raw HTML -->
              <details class="bg-white rounded-2xl border border-aluminum/60 p-5">
                <summary class="text-xs font-semibold text-slate-warm cursor-pointer">進階選項：直接編輯完整原始 HTML 原始碼</summary>
                <div class="mt-3 space-y-2">
                  <p class="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">勾選下方「以原始碼覆蓋儲存」時，將直接寫入此處 HTML 內容；未勾選則以上方結構化表單為主。</p>
                  <label class="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input id="p2-use-raw" type="checkbox" class="rounded" /> 以原始 HTML 覆蓋儲存
                  </label>
                  <textarea id="p2-raw-html" rows="12" class="input-base font-mono text-[11px]"></textarea>
                </div>
              </details>
            </div>
          </section>
        </div>
      `;

      const byId = (id) => root.querySelector(`#${id}`);

      function renderList() {
        const q = byId('p2-search').value.trim().toLowerCase();
        const bf = byId('p2-brand-filter').value;
        const list = p2.pages.filter((p) => {
          if (bf !== 'all' && brandFromFilename(p.file) !== bf) return false;
          if (q && !p.file.toLowerCase().includes(q)) return false;
          return true;
        });
        byId('p2-count').textContent = `${list.length} / ${p2.pages.length}`;
        byId('p2-list').innerHTML = list
          .map((p) => {
            const active = p.file === p2.selectedFile;
            const label = p.file.replace(/^product-/, '').replace(/\.html$/, '');
            return `<button type="button" data-file="${escapeAttr(p.file)}" class="p2-item w-full text-left px-4 py-2.5 hover:bg-arch-gray/70 transition-colors flex items-center justify-between gap-2 ${active ? 'bg-arch-gray border-l-4 border-amber-glow font-medium' : ''}">
              <span class="truncate font-mono text-[11.5px] text-matte-charcoal">${escHtml(label)}</span>
              <span class="text-[10px] text-slate-warm shrink-0">${Math.round((p.size || 0) / 1024)}KB</span>
            </button>`;
          })
          .join('');
      }

      async function loadList(force = false) {
        if (p2.loaded && !force) return;
        if (isLocalMode()) {
          showToast('本機預覽模式無法列出遠端 314 支檔案，請使用線上 /admin 登入模式。', 'info');
          return;
        }
        byId('p2-list').innerHTML = '<div class="p-6 text-center text-slate-warm">載入全站產品頁清單中...</div>';
        try {
          const res = await fetch('/api/admin/pages?scope=products', { cache: 'no-store' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '清單讀取失敗');
          p2.pages = data.pages || [];
          p2.loaded = true;

          const brands = Array.from(new Set(p2.pages.map((p) => brandFromFilename(p.file)))).sort();
          byId('p2-brand-filter').innerHTML =
            '<option value="all">全部品牌（' + p2.pages.length + ' 頁）</option>' +
            brands.map((b) => `<option value="${escapeAttr(b)}">${escHtml(b.toUpperCase())}</option>`).join('');
          renderList();
        } catch (err) {
          byId('p2-list').innerHTML = `<div class="p-6 text-center text-red-600">${escHtml(err.message)}</div>`;
        }
      }

      async function openPage(file) {
        p2.selectedFile = file;
        renderList();
        byId('p2-empty').classList.add('hidden');
        byId('p2-editor').classList.remove('hidden');
        byId('p2-file-label').textContent = file;
        byId('p2-heading').textContent = '載入中...';
        try {
          const res = await fetch(`/api/admin/page?file=${encodeURIComponent(file)}`, { cache: 'no-store' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '讀取頁面失敗');
          p2.sha = data.sha || '';
          const parsed = parseProductDom(data.html);
          Object.assign(p2, parsed);

          const titleEl = p2.doc.querySelector('title');
          const descMeta = p2.doc.querySelector('meta[name="description"]');
          byId('p2-heading').textContent = p2.h1El?.textContent.trim() || file;
          byId('p2-preview-link').href = file;
          byId('p2-h1').value = p2.h1El?.textContent.trim() || '';
          byId('p2-title').value = titleEl?.textContent.trim() || '';
          byId('p2-subtitle').value = p2.subtitleEl?.textContent.trim() || '';
          byId('p2-intro').value = p2.introEl?.textContent.trim() || '';
          byId('p2-meta-desc').value = descMeta?.getAttribute('content') || '';

          const heroPath = p2.heroImgEl?.getAttribute('src') || '';
          byId('p2-hero-path').value = heroPath;
          byId('p2-hero-preview').src = heroPath || 'assets/brands/enzo-logo.png';

          const dmPath = p2.dmImgEl?.getAttribute('src') || '';
          byId('p2-dm-path').value = dmPath;
          if (dmPath) {
            byId('p2-dm-preview').src = dmPath;
            byId('p2-dm-preview').classList.remove('hidden');
            byId('p2-dm-none').classList.add('hidden');
          } else {
            byId('p2-dm-preview').classList.add('hidden');
            byId('p2-dm-none').classList.remove('hidden');
          }

          byId('p2-hl-count').textContent = p2.highlightItems.length;
          byId('p2-highlights').innerHTML = p2.highlightItems.length
            ? p2.highlightItems
                .map(
                  (h, i) => `
              <div class="p-3.5 rounded-xl bg-arch-gray/50 border border-aluminum/40 space-y-2" data-hidx="${i}">
                <input data-hfield="title" value="${escapeAttr(h.titleEl.textContent.trim())}" class="input-base text-xs font-medium" />
                <textarea data-hfield="body" rows="2" class="input-base text-xs">${escHtml(h.bodyEl.textContent.trim())}</textarea>
              </div>`
                )
                .join('')
            : '<p class="text-xs text-slate-warm">此頁無標準特色卡片區塊。</p>';

          byId('p2-spec-count').textContent = p2.specItems.length;
          byId('p2-specs').innerHTML = p2.specItems.length
            ? p2.specItems
                .map((s, i) => {
                  const valText = s.kind === 'table'
                    ? s.valueEl.textContent.trim()
                    : Array.from(s.valueEl.querySelectorAll('p')).map((p) => p.textContent.trim()).join('\n');
                  return `
              <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-xl bg-arch-gray/50 border border-aluminum/40" data-sidx="${i}">
                <input data-sfield="label" value="${escapeAttr(s.labelEl.textContent.trim())}" class="sm:col-span-4 input-base text-xs font-medium" />
                <textarea data-sfield="value" rows="${s.kind === 'table' ? 1 : 3}" class="sm:col-span-8 input-base text-xs">${escHtml(valText)}</textarea>
              </div>`;
                })
                .join('')
            : '<p class="text-xs text-slate-warm">此頁無標準規格表區塊。</p>';

          byId('p2-use-raw').checked = false;
          byId('p2-raw-html').value = data.html;
        } catch (err) {
          showToast(err.message, 'error');
        }
      }

      byId('p2-list').addEventListener('click', (e) => {
        const btn = e.target.closest('.p2-item');
        if (btn) openPage(btn.dataset.file);
      });
      byId('p2-search').addEventListener('input', renderList);
      byId('p2-brand-filter').addEventListener('change', renderList);
      byId('p2-reload-list').addEventListener('click', () => loadList(true));

      byId('p2-hero-path').addEventListener('input', (e) => {
        byId('p2-hero-preview').src = e.target.value.trim() || 'assets/brands/enzo-logo.png';
      });
      byId('p2-dm-path').addEventListener('input', (e) => {
        const v = e.target.value.trim();
        byId('p2-dm-preview').src = v;
        byId('p2-dm-preview').classList.toggle('hidden', !v);
        byId('p2-dm-none').classList.toggle('hidden', Boolean(v));
      });

      byId('p2-hero-upload').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          showToast('主圖上傳中...', 'info');
          const path = await uploadImageFile(file, 'assets/products');
          if (path) {
            byId('p2-hero-path').value = path;
            byId('p2-hero-preview').src = path;
            showToast(`主圖已上傳：${path}（請點「儲存並發布此頁」生效）`);
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
        e.target.value = '';
      });

      byId('p2-dm-upload').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const slug = p2.selectedFile.replace(/^product-/, '').replace(/\.html$/, '');
          const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
          showToast('電子型錄 DM 上傳中...', 'info');
          const path = await uploadImageFile(file, 'assets/products', `${slug}-dm.${ext}`);
          if (path) {
            byId('p2-dm-path').value = path;
            byId('p2-dm-preview').src = path;
            byId('p2-dm-preview').classList.remove('hidden');
            byId('p2-dm-none').classList.add('hidden');
            showToast(`DM 已上傳：${path}（請點「儲存並發布此頁」掛載上線）`);
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
        e.target.value = '';
      });

      byId('p2-save-btn').addEventListener('click', async () => {
        if (!p2.selectedFile || !p2.doc) return;
        const btn = byId('p2-save-btn');
        btn.disabled = true;
        btn.textContent = '發布中...';
        try {
          let finalHtml;
          if (byId('p2-use-raw').checked) {
            finalHtml = byId('p2-raw-html').value;
          } else {
            const doc = p2.doc;
            const titleVal = byId('p2-title').value.trim();
            const descVal = byId('p2-meta-desc').value.trim();
            const h1Val = byId('p2-h1').value.trim();
            const subVal = byId('p2-subtitle').value.trim();
            const introVal = byId('p2-intro').value.trim();
            const heroPath = byId('p2-hero-path').value.trim();
            const dmPath = byId('p2-dm-path').value.trim();

            if (titleVal && doc.querySelector('title')) doc.querySelector('title').textContent = titleVal;
            if (descVal && doc.querySelector('meta[name="description"]')) {
              doc.querySelector('meta[name="description"]').setAttribute('content', descVal);
            }
            if (titleVal && doc.querySelector('meta[property="og:title"]')) {
              doc.querySelector('meta[property="og:title"]').setAttribute('content', titleVal);
            }
            if (descVal && doc.querySelector('meta[property="og:description"]')) {
              doc.querySelector('meta[property="og:description"]').setAttribute('content', descVal);
            }
            if (p2.h1El && h1Val) p2.h1El.textContent = h1Val;
            if (p2.subtitleEl) p2.subtitleEl.textContent = subVal;
            if (p2.introEl) p2.introEl.textContent = introVal;
            if (p2.heroImgEl && heroPath) {
              p2.heroImgEl.setAttribute('src', heroPath);
              const ogImg = doc.querySelector('meta[property="og:image"]');
              if (ogImg) ogImg.setAttribute('content', heroPath.startsWith('http') ? heroPath : `https://enzo.com.tw/${heroPath}`);
            }
            if (dmPath) {
              ensureBrochureSection(doc, dmPath, h1Val || p2.selectedFile, p2.selectedFile);
            }

            root.querySelectorAll('[data-hidx]').forEach((box) => {
              const item = p2.highlightItems[Number(box.dataset.hidx)];
              if (!item) return;
              item.titleEl.textContent = box.querySelector('[data-hfield="title"]').value.trim();
              item.bodyEl.textContent = box.querySelector('[data-hfield="body"]').value.trim();
            });

            root.querySelectorAll('[data-sidx]').forEach((box) => {
              const item = p2.specItems[Number(box.dataset.sidx)];
              if (!item) return;
              item.labelEl.textContent = box.querySelector('[data-sfield="label"]').value.trim();
              const val = box.querySelector('[data-sfield="value"]').value;
              if (item.kind === 'table') {
                item.valueEl.textContent = val.trim();
              } else {
                item.valueEl.innerHTML = val
                  .split('\n')
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line) => `<p>${escHtml(line)}</p>`)
                  .join('');
              }
            });

            syncJsonLd(doc, { name: h1Val, desc: descVal || introVal, heroPath, dmPath });
            finalHtml = `<!DOCTYPE html>\n${doc.documentElement.outerHTML}\n`;
          }

          const res = await fetch('/api/admin/page', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              file: p2.selectedFile,
              sha: p2.sha,
              html: finalHtml,
              commitMessage: `chore(admin): update ${p2.selectedFile} via /admin`,
            }),
          });
          const out = await res.json();
          if (!res.ok) throw new Error(out.error || '儲存失敗');
          p2.sha = out.sha || '';
          byId('p2-raw-html').value = finalHtml;
          showToast(`已成功發布 ${p2.selectedFile}（${(out.commitSha || '').slice(0, 7)}），約 1 分鐘上線！`);
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = '儲存並發布此頁';
        }
      });

      byId('p2-del-btn').addEventListener('click', async () => {
        if (!p2.selectedFile) return;
        if (!confirm(`確定要永久下架並刪除獨立產品頁「${p2.selectedFile}」嗎？（會自動從 sitemap.xml 移除，並可於 Git 紀錄還原）`)) return;
        try {
          const res = await fetch(`/api/admin/page?file=${encodeURIComponent(p2.selectedFile)}`, { method: 'DELETE' });
          const out = await res.json();
          if (!res.ok) throw new Error(out.error || '刪除失敗');
          showToast(`已刪除 ${p2.selectedFile}${out.sitemapUpdated ? '（並已自 Sitemap 移除）' : ''}`);
          p2.pages = p2.pages.filter((p) => p.file !== p2.selectedFile);
          p2.selectedFile = '';
          byId('p2-editor').classList.add('hidden');
          byId('p2-empty').classList.remove('hidden');
          renderList();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      root._loadList = loadList;
    },
    onActivate(root) {
      root._loadList && root._loadList(false);
    },
  });
})();
