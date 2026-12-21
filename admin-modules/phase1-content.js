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

  function downloadJson(filename, obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2) + '\n'], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    showToast(`已匯出 ${filename}，覆蓋至專案 data/ 後推送即可生效。`, 'info');
  }

  async function loadContent(type, fallbackPath) {
    if (!isLocalMode()) {
      const res = await fetch(`/api/admin/content?type=${encodeURIComponent(type)}`, { cache: 'no-store' });
      if (res.ok) return await res.json();
    }
    const res = await fetch(fallbackPath, { cache: 'no-store' });
    if (!res.ok) throw new Error(`無法讀取 ${fallbackPath}`);
    return { sha: '', data: await res.json() };
  }

  async function saveContent(type, sha, data, commitMessage, filename) {
    if (isLocalMode()) {
      downloadJson(filename, data);
      return { sha };
    }
    const res = await fetch(`/api/admin/content?type=${encodeURIComponent(type)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sha, data, commitMessage }),
    });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error || '發布失敗');
    showToast(`已成功發布至 GitHub（${(out.commitSha || '').slice(0, 7)}），約 1 分鐘自動更新上線！`);
    return out;
  }

  // ==================== 1. NEWS CENTER MODULE ====================
  const newsState = { loaded: false, sha: '', articles: [], selectedId: null };

  registerTab({
    id: 'news',
    label: '新聞中心',
    mount(root) {
      root.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside class="lg:col-span-4 bg-white rounded-2xl border border-aluminum/60 overflow-hidden">
            <div class="p-4 border-b border-aluminum/40 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h2 class="text-sm font-semibold text-matte-charcoal">新聞文章（<span id="p1-news-count">0</span>）</h2>
                <button id="p1-news-add" type="button" class="px-3 py-1.5 rounded-full bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow transition-colors">＋ 新增文章</button>
              </div>
              <div class="flex gap-2">
                <a href="news.html" target="_blank" rel="noopener" class="flex-1 text-center py-1.5 rounded-full border border-aluminum text-[11px] text-slate-warm hover:text-matte-charcoal">檢視新聞前台 &nearr;</a>
                <button id="p1-news-save" type="button" class="flex-1 py-1.5 rounded-full bg-emerald-700 text-white text-[11px] font-medium hover:bg-emerald-800">發布新聞更新</button>
              </div>
            </div>
            <div id="p1-news-list" class="divide-y divide-aluminum/30 max-h-[70vh] overflow-y-auto"></div>
          </aside>

          <section class="lg:col-span-8">
            <div id="p1-news-empty" class="bg-white rounded-2xl border border-aluminum/60 p-12 text-center text-sm text-slate-warm">
              請從左側選擇文章進行編輯，或點選「＋ 新增文章」。
            </div>
            <div id="p1-news-editor" class="hidden bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-aluminum/40">
                <h3 class="text-base font-semibold text-matte-charcoal">編輯文章內容</h3>
                <div class="flex items-center gap-1.5">
                  <button id="p1-news-up" type="button" class="px-2.5 py-1 rounded-lg border border-aluminum text-xs hover:bg-arch-gray">↑ 上移</button>
                  <button id="p1-news-down" type="button" class="px-2.5 py-1 rounded-lg border border-aluminum text-xs hover:bg-arch-gray">↓ 下移</button>
                  <button id="p1-news-del" type="button" class="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 text-xs hover:bg-red-50">刪除文章</button>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label class="block text-xs font-medium mb-1">文章代碼 ID（英文）</label>
                  <input id="p1-n-id" type="text" class="input-base font-mono text-xs" />
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">發布日期</label>
                  <input id="p1-n-date" type="date" class="input-base text-xs" />
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">分類</label>
                  <select id="p1-n-cat" class="input-base text-xs">
                    <option value="產業新訊">產業新訊</option>
                    <option value="新品發布">新品發布</option>
                    <option value="方案指南">方案指南</option>
                    <option value="商業新聞">商業新聞</option>
                  </select>
                </div>
              </div>

              <label class="inline-flex items-center gap-2 text-xs text-matte-charcoal cursor-pointer">
                <input id="p1-n-featured" type="checkbox" class="rounded" />
                設為焦點頭條（僅第一篇啟用時會於頂部大版面呈現）
              </label>

              <div>
                <label class="block text-xs font-medium mb-1">文章標題</label>
                <input id="p1-n-title" type="text" class="input-base" />
              </div>

              <div>
                <label class="block text-xs font-medium mb-1">列表摘要</label>
                <textarea id="p1-n-summary" rows="2" class="input-base"></textarea>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-medium mb-1">封面圖片路徑</label>
                  <div class="flex gap-2">
                    <input id="p1-n-image" type="text" class="input-base font-mono text-xs" />
                    <label class="shrink-0 px-3 py-2 rounded-xl border border-aluminum text-xs cursor-pointer hover:border-matte-charcoal bg-arch-gray">
                      上傳圖
                      <input id="p1-n-upload" type="file" accept="image/*" class="hidden" />
                    </label>
                  </div>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">圖片說明（Alt）</label>
                  <input id="p1-n-alt" type="text" class="input-base text-xs" />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label class="block text-xs font-medium mb-1">標籤（逗號分隔）</label>
                  <input id="p1-n-tags" type="text" class="input-base text-xs" placeholder="AI 語音, MTR" />
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">延伸閱讀按鈕文字</label>
                  <input id="p1-n-rel-label" type="text" class="input-base text-xs" />
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">延伸閱讀連結</label>
                  <input id="p1-n-rel-url" type="text" class="input-base font-mono text-xs" placeholder="yealink.html" />
                </div>
              </div>

              <div>
                <label class="block text-xs font-medium mb-1">文章內文段落（每行一段）</label>
                <textarea id="p1-n-paragraphs" rows="6" class="input-base text-xs leading-relaxed"></textarea>
              </div>

              <div>
                <label class="block text-xs font-medium mb-1">Key Takeaways 重點整理（每行一點）</label>
                <textarea id="p1-n-highlights" rows="4" class="input-base text-xs leading-relaxed"></textarea>
              </div>
            </div>
          </section>
        </div>
      `;

      const byId = (id) => root.querySelector(`#${id}`);
      const getSel = () => newsState.articles.find((a) => a.id === newsState.selectedId) || null;

      function renderList() {
        byId('p1-news-count').textContent = newsState.articles.length;
        byId('p1-news-list').innerHTML = newsState.articles
          .map((a) => {
            const active = a.id === newsState.selectedId;
            return `<button type="button" data-id="${escapeAttr(a.id)}" class="p1-news-item w-full text-left px-4 py-3 hover:bg-arch-gray/70 transition-colors ${active ? 'bg-arch-gray border-l-4 border-amber-glow' : ''}">
              <div class="flex items-center justify-between text-[11px] text-slate-warm mb-1">
                <span>${escHtml(a.category)}${a.featured ? ' · ★頭條' : ''}</span>
                <span>${escHtml(a.date)}</span>
              </div>
              <p class="text-xs font-medium text-matte-charcoal line-clamp-2">${escHtml(a.title)}</p>
            </button>`;
          })
          .join('');
      }

      function renderEditor() {
        const a = getSel();
        byId('p1-news-empty').classList.toggle('hidden', Boolean(a));
        byId('p1-news-editor').classList.toggle('hidden', !a);
        if (!a) return;
        byId('p1-n-id').value = a.id || '';
        byId('p1-n-date').value = a.date || '';
        byId('p1-n-cat').value = a.category || '產業新訊';
        byId('p1-n-featured').checked = Boolean(a.featured);
        byId('p1-n-title').value = a.title || '';
        byId('p1-n-summary').value = a.summary || '';
        byId('p1-n-image').value = a.image || '';
        byId('p1-n-alt').value = a.imageAlt || '';
        byId('p1-n-tags').value = (a.tags || []).join(', ');
        byId('p1-n-rel-label').value = a.relatedLabel || '';
        byId('p1-n-rel-url').value = a.relatedUrl || '';
        byId('p1-n-paragraphs').value = (a.paragraphs || []).join('\n');
        byId('p1-n-highlights').value = (a.highlights || []).join('\n');
      }

      function syncFromForm() {
        const a = getSel();
        if (!a) return;
        const newId = byId('p1-n-id').value.trim().toLowerCase().replace(/[^a-z0-9\-_]/g, '-');
        if (newId && newId !== a.id && !newsState.articles.some((x) => x.id === newId)) {
          a.id = newId;
          newsState.selectedId = newId;
        }
        a.date = byId('p1-n-date').value.trim();
        a.category = byId('p1-n-cat').value;
        a.featured = byId('p1-n-featured').checked;
        a.title = byId('p1-n-title').value;
        a.summary = byId('p1-n-summary').value;
        a.image = byId('p1-n-image').value.trim();
        a.imageAlt = byId('p1-n-alt').value;
        a.tags = byId('p1-n-tags').value.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
        a.relatedLabel = byId('p1-n-rel-label').value;
        a.relatedUrl = byId('p1-n-rel-url').value.trim();
        a.paragraphs = byId('p1-n-paragraphs').value.split('\n').map((s) => s.trim()).filter(Boolean);
        a.highlights = byId('p1-n-highlights').value.split('\n').map((s) => s.trim()).filter(Boolean);
        renderList();
      }

      byId('p1-news-list').addEventListener('click', (e) => {
        const btn = e.target.closest('.p1-news-item');
        if (!btn) return;
        newsState.selectedId = btn.dataset.id;
        renderList();
        renderEditor();
      });

      ['p1-n-id', 'p1-n-date', 'p1-n-cat', 'p1-n-featured', 'p1-n-title', 'p1-n-summary', 'p1-n-image', 'p1-n-alt', 'p1-n-tags', 'p1-n-rel-label', 'p1-n-rel-url', 'p1-n-paragraphs', 'p1-n-highlights'].forEach((fid) => {
        const el = byId(fid);
        el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input', syncFromForm);
      });

      byId('p1-n-upload').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          showToast('新聞封面圖上傳中...', 'info');
          const path = await uploadImageFile(file, 'assets/news');
          if (path) {
            byId('p1-n-image').value = path;
            syncFromForm();
            showToast(`封面圖已上傳：${path}`);
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
        e.target.value = '';
      });

      byId('p1-news-add').addEventListener('click', () => {
        const id = `news-${Date.now().toString(36)}`;
        newsState.articles.unshift({
          id,
          featured: false,
          date: new Date().toISOString().slice(0, 10),
          category: '新品發布',
          title: '新消息標題（請編輯）',
          summary: '',
          image: 'assets/products/yealink-a50-hero.webp',
          imageAlt: '',
          tags: ['最新消息'],
          relatedLabel: '瀏覽產品介紹',
          relatedUrl: 'products.html',
          paragraphs: ['請輸入第一段內文。'],
          highlights: ['重點整理 1'],
        });
        newsState.selectedId = id;
        renderList();
        renderEditor();
      });

      byId('p1-news-up').addEventListener('click', () => {
        const idx = newsState.articles.findIndex((a) => a.id === newsState.selectedId);
        if (idx > 0) {
          [newsState.articles[idx - 1], newsState.articles[idx]] = [newsState.articles[idx], newsState.articles[idx - 1]];
          renderList();
        }
      });

      byId('p1-news-down').addEventListener('click', () => {
        const idx = newsState.articles.findIndex((a) => a.id === newsState.selectedId);
        if (idx >= 0 && idx < newsState.articles.length - 1) {
          [newsState.articles[idx + 1], newsState.articles[idx]] = [newsState.articles[idx], newsState.articles[idx + 1]];
          renderList();
        }
      });

      byId('p1-news-del').addEventListener('click', () => {
        const a = getSel();
        if (!a || !confirm(`確定要刪除文章「${a.title}」嗎？`)) return;
        newsState.articles = newsState.articles.filter((x) => x.id !== a.id);
        newsState.selectedId = newsState.articles[0]?.id || null;
        renderList();
        renderEditor();
      });

      byId('p1-news-save').addEventListener('click', async () => {
        const btn = byId('p1-news-save');
        btn.disabled = true;
        btn.textContent = '發布中...';
        try {
          const out = await saveContent(
            'news',
            newsState.sha,
            { version: 1, articles: newsState.articles },
            `chore(admin): update news articles (${newsState.articles.length} items)`,
            'news.json'
          );
          if (out.sha) newsState.sha = out.sha;
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = '發布新聞更新';
        }
      });

      root._refresh = async () => {
        if (newsState.loaded) return;
        try {
          const res = await loadContent('news', 'data/news.json');
          newsState.sha = res.sha || '';
          newsState.articles = res.data?.articles || [];
          newsState.selectedId = newsState.articles[0]?.id || null;
          newsState.loaded = true;
          renderList();
          renderEditor();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };
    },
    onActivate(root) {
      root._refresh && root._refresh();
    },
  });

  // ==================== 2. SHOWCASE MODULE ====================
  const caseState = { loaded: false, sha: '', cases: [], selectedId: null };

  registerTab({
    id: 'showcase',
    label: '成功案例',
    mount(root) {
      root.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside class="lg:col-span-4 bg-white rounded-2xl border border-aluminum/60 overflow-hidden">
            <div class="p-4 border-b border-aluminum/40 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h2 class="text-sm font-semibold text-matte-charcoal">實績案例（<span id="p1-case-count">0</span>）</h2>
                <button id="p1-case-add" type="button" class="px-3 py-1.5 rounded-full bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow transition-colors">＋ 新增案例</button>
              </div>
              <div class="flex gap-2">
                <a href="showcase.html" target="_blank" rel="noopener" class="flex-1 text-center py-1.5 rounded-full border border-aluminum text-[11px] text-slate-warm hover:text-matte-charcoal">檢視案例前台 &nearr;</a>
                <button id="p1-case-save" type="button" class="flex-1 py-1.5 rounded-full bg-emerald-700 text-white text-[11px] font-medium hover:bg-emerald-800">發布案例更新</button>
              </div>
            </div>
            <div id="p1-case-list" class="divide-y divide-aluminum/30 max-h-[70vh] overflow-y-auto"></div>
          </aside>

          <section class="lg:col-span-8">
            <div id="p1-case-empty" class="bg-white rounded-2xl border border-aluminum/60 p-12 text-center text-sm text-slate-warm">
              請從左側選擇成功案例進行編輯，或點選「＋ 新增案例」。
            </div>
            <div id="p1-case-editor" class="hidden bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-aluminum/40">
                <h3 class="text-base font-semibold text-matte-charcoal">編輯成功案例</h3>
                <div class="flex items-center gap-1.5">
                  <button id="p1-case-up" type="button" class="px-2.5 py-1 rounded-lg border border-aluminum text-xs hover:bg-arch-gray">↑ 上移</button>
                  <button id="p1-case-down" type="button" class="px-2.5 py-1 rounded-lg border border-aluminum text-xs hover:bg-arch-gray">↓ 下移</button>
                  <button id="p1-case-del" type="button" class="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 text-xs hover:bg-red-50">刪除案例</button>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label class="block text-xs font-medium mb-1">案例代碼 ID</label>
                  <input id="p1-c-id" type="text" class="input-base font-mono text-xs" />
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">篩選地區</label>
                  <select id="p1-c-region" class="input-base text-xs">
                    <option value="north">北區（台北／新北／新竹）</option>
                    <option value="central">中區（台中／中科）</option>
                    <option value="south">南區（台南／高雄）</option>
                    <option value="global">設計師合作／亞太跨國</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">空間規模標籤</label>
                  <input id="p1-c-scale" type="text" class="input-base text-xs" placeholder="10–14 人跨國會議室" />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-medium mb-1">區域與產業標頭</label>
                  <input id="p1-c-regionLabel" type="text" class="input-base text-xs" placeholder="台北 ｜ 金融控股總部" />
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">使用品牌／關鍵標籤（逗號分隔）</label>
                  <input id="p1-c-brands" type="text" class="input-base text-xs" placeholder="Poly Studio X52, 隱藏走線" />
                </div>
              </div>

              <div>
                <label class="block text-xs font-medium mb-1">案例標題</label>
                <input id="p1-c-title" type="text" class="input-base" />
              </div>

              <div>
                <label class="block text-xs font-medium mb-1">案例摘要</label>
                <textarea id="p1-c-summary" rows="2" class="input-base"></textarea>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-medium mb-1">改造前（Before）</label>
                  <textarea id="p1-c-before" rows="2" class="input-base text-xs"></textarea>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">改造後（After）</label>
                  <textarea id="p1-c-after" rows="2" class="input-base text-xs"></textarea>
                </div>
              </div>

              <div>
                <label class="block text-xs font-medium mb-1">實景完工照片路徑</label>
                <div class="flex gap-2">
                  <input id="p1-c-img" type="text" class="input-base font-mono text-xs" />
                  <label class="shrink-0 px-3 py-2 rounded-xl border border-aluminum text-xs cursor-pointer hover:border-matte-charcoal bg-arch-gray">
                    上傳實景照
                    <input id="p1-c-upload" type="file" accept="image/*" class="hidden" />
                  </label>
                </div>
              </div>

              <div>
                <label class="block text-xs font-medium mb-1">完整設備與整合亮點（每行一點）</label>
                <textarea id="p1-c-specs" rows="5" class="input-base text-xs leading-relaxed"></textarea>
              </div>
            </div>
          </section>
        </div>
      `;

      const byId = (id) => root.querySelector(`#${id}`);
      const getSel = () => caseState.cases.find((c) => c.id === caseState.selectedId) || null;

      function renderList() {
        byId('p1-case-count').textContent = caseState.cases.length;
        byId('p1-case-list').innerHTML = caseState.cases
          .map((c) => {
            const active = c.id === caseState.selectedId;
            return `<button type="button" data-id="${escapeAttr(c.id)}" class="p1-case-item w-full text-left px-4 py-3 hover:bg-arch-gray/70 transition-colors ${active ? 'bg-arch-gray border-l-4 border-amber-glow' : ''}">
              <p class="text-[11px] text-amber-glow font-medium truncate">${escHtml(c.regionLabel)}</p>
              <p class="text-xs font-medium text-matte-charcoal line-clamp-2 mt-0.5">${escHtml(c.title)}</p>
            </button>`;
          })
          .join('');
      }

      function renderEditor() {
        const c = getSel();
        byId('p1-case-empty').classList.toggle('hidden', Boolean(c));
        byId('p1-case-editor').classList.toggle('hidden', !c);
        if (!c) return;
        byId('p1-c-id').value = c.id || '';
        byId('p1-c-region').value = c.region || 'north';
        byId('p1-c-scale').value = c.scale || '';
        byId('p1-c-regionLabel').value = c.regionLabel || '';
        byId('p1-c-brands').value = (c.brands || []).join(', ');
        byId('p1-c-title').value = c.title || '';
        byId('p1-c-summary').value = c.summary || '';
        byId('p1-c-before').value = c.before || '';
        byId('p1-c-after').value = c.after || '';
        byId('p1-c-img').value = c.img || '';
        byId('p1-c-specs').value = (c.specs || []).join('\n');
      }

      function syncFromForm() {
        const c = getSel();
        if (!c) return;
        const newId = byId('p1-c-id').value.trim().toLowerCase().replace(/[^a-z0-9\-_]/g, '-');
        if (newId && newId !== c.id && !caseState.cases.some((x) => x.id === newId)) {
          c.id = newId;
          caseState.selectedId = newId;
        }
        c.region = byId('p1-c-region').value;
        c.scale = byId('p1-c-scale').value;
        c.regionLabel = byId('p1-c-regionLabel').value;
        c.brands = byId('p1-c-brands').value.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
        c.title = byId('p1-c-title').value;
        c.summary = byId('p1-c-summary').value;
        c.before = byId('p1-c-before').value;
        c.after = byId('p1-c-after').value;
        c.img = byId('p1-c-img').value.trim();
        c.fallbackImg = c.img;
        c.specs = byId('p1-c-specs').value.split('\n').map((s) => s.trim()).filter(Boolean);
        renderList();
      }

      byId('p1-case-list').addEventListener('click', (e) => {
        const btn = e.target.closest('.p1-case-item');
        if (!btn) return;
        caseState.selectedId = btn.dataset.id;
        renderList();
        renderEditor();
      });

      ['p1-c-id', 'p1-c-region', 'p1-c-scale', 'p1-c-regionLabel', 'p1-c-brands', 'p1-c-title', 'p1-c-summary', 'p1-c-before', 'p1-c-after', 'p1-c-img', 'p1-c-specs'].forEach((fid) => {
        const el = byId(fid);
        el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', syncFromForm);
      });

      byId('p1-c-upload').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          showToast('實景照上傳中...', 'info');
          const path = await uploadImageFile(file, 'assets/showcase');
          if (path) {
            byId('p1-c-img').value = path;
            syncFromForm();
            showToast(`實景照已上傳：${path}`);
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
        e.target.value = '';
      });

      byId('p1-case-add').addEventListener('click', () => {
        const id = `c-${Date.now().toString(36)}`;
        caseState.cases.unshift({
          id,
          region: 'north',
          regionLabel: '台北 ｜ 企業總部',
          scale: '10 人會議室',
          title: '新成功案例標題（請編輯）',
          summary: '',
          before: '',
          after: '',
          brands: ['Yealink'],
          specs: ['核心視訊設備規格'],
          img: 'assets/products/poly-x52-hero.jpg',
          fallbackImg: 'assets/products/poly-x52-hero.jpg',
        });
        caseState.selectedId = id;
        renderList();
        renderEditor();
      });

      byId('p1-case-up').addEventListener('click', () => {
        const idx = caseState.cases.findIndex((c) => c.id === caseState.selectedId);
        if (idx > 0) {
          [caseState.cases[idx - 1], caseState.cases[idx]] = [caseState.cases[idx], caseState.cases[idx - 1]];
          renderList();
        }
      });

      byId('p1-case-down').addEventListener('click', () => {
        const idx = caseState.cases.findIndex((c) => c.id === caseState.selectedId);
        if (idx >= 0 && idx < caseState.cases.length - 1) {
          [caseState.cases[idx + 1], caseState.cases[idx]] = [caseState.cases[idx], caseState.cases[idx + 1]];
          renderList();
        }
      });

      byId('p1-case-del').addEventListener('click', () => {
        const c = getSel();
        if (!c || !confirm(`確定要刪除案例「${c.title}」嗎？`)) return;
        caseState.cases = caseState.cases.filter((x) => x.id !== c.id);
        caseState.selectedId = caseState.cases[0]?.id || null;
        renderList();
        renderEditor();
      });

      byId('p1-case-save').addEventListener('click', async () => {
        const btn = byId('p1-case-save');
        btn.disabled = true;
        btn.textContent = '發布中...';
        try {
          const out = await saveContent(
            'showcase',
            caseState.sha,
            { version: 1, cases: caseState.cases },
            `chore(admin): update showcase cases (${caseState.cases.length} items)`,
            'showcase.json'
          );
          if (out.sha) caseState.sha = out.sha;
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = '發布案例更新';
        }
      });

      root._refresh = async () => {
        if (caseState.loaded) return;
        try {
          const res = await loadContent('showcase', 'data/showcase.json');
          caseState.sha = res.sha || '';
          caseState.cases = res.data?.cases || [];
          caseState.selectedId = caseState.cases[0]?.id || null;
          caseState.loaded = true;
          renderList();
          renderEditor();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };
    },
    onActivate(root) {
      root._refresh && root._refresh();
    },
  });

  // ==================== 3. SUPPORT RESOURCES & FAQ MODULE ====================
  const supState = { loaded: false, sha: '', resources: [], faqs: [] };

  registerTab({
    id: 'support',
    label: '技術支援 / FAQ',
    mount(root) {
      root.innerHTML = `
        <div class="space-y-6">
          <div class="bg-white rounded-2xl border border-aluminum/60 p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-semibold text-matte-charcoal">技術支援資源與 IT 常見問題管理</h2>
              <p class="text-xs text-slate-warm mt-0.5">同步控制 support.html 的技術文件型錄卡片與常見技術 FAQ 折疊清單。</p>
            </div>
            <div class="flex items-center gap-2.5">
              <a href="support.html" target="_blank" rel="noopener" class="px-4 py-2 rounded-full border border-aluminum text-xs text-slate-warm hover:text-matte-charcoal">檢視技術支援前台 &nearr;</a>
              <button id="p1-sup-save" type="button" class="px-5 py-2 rounded-full bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800">發布技術支援更新</button>
            </div>
          </div>

          <div class="bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="text-sm font-semibold text-matte-charcoal">一、技術文件與型錄資源（<span id="p1-res-count">0</span>）</h3>
              <button id="p1-res-add" type="button" class="px-3 py-1.5 rounded-full bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow">＋ 新增資源文件</button>
            </div>
            <div id="p1-res-list" class="space-y-3"></div>
          </div>

          <div class="bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="text-sm font-semibold text-matte-charcoal">二、IT 常見技術 FAQ（<span id="p1-faq-count">0</span>）</h3>
              <button id="p1-faq-add" type="button" class="px-3 py-1.5 rounded-full bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow">＋ 新增 FAQ 問答</button>
            </div>
            <div id="p1-faq-list" class="space-y-3"></div>
          </div>
        </div>
      `;

      const byId = (id) => root.querySelector(`#${id}`);

      function renderResources() {
        byId('p1-res-count').textContent = supState.resources.length;
        byId('p1-res-list').innerHTML = supState.resources
          .map(
            (r, i) => `
          <div class="p-4 rounded-xl bg-arch-gray/50 border border-aluminum/50 space-y-2.5" data-ridx="${i}">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-semibold text-amber-glow">#${i + 1} 技術資源</span>
              <div class="flex gap-1">
                <button type="button" data-act="up" class="px-2 py-1 text-[11px] rounded border border-aluminum bg-white">↑</button>
                <button type="button" data-act="down" class="px-2 py-1 text-[11px] rounded border border-aluminum bg-white">↓</button>
                <button type="button" data-act="del" class="px-2 py-1 text-[11px] rounded border border-red-200 text-red-600 bg-white">刪除</button>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select data-field="category" class="input-base text-xs">
                <option value="it" ${r.category === 'it' ? 'selected' : ''}>企業 IT 與弱電</option>
                <option value="designer" ${r.category === 'designer' ? 'selected' : ''}>建築師與設計師</option>
                <option value="ops" ${r.category === 'ops' ? 'selected' : ''}>維運與保固</option>
              </select>
              <input data-field="tag" value="${escapeAttr(r.tag)}" placeholder="檔案標籤（如 PDF · 最新版）" class="input-base text-xs" />
              <input data-field="audience" value="${escapeAttr(r.audience)}" placeholder="適用對象" class="input-base text-xs" />
              <input data-field="ctaText" value="${escapeAttr(r.ctaText)}" placeholder="按鈕文字" class="input-base text-xs" />
            </div>
            <input data-field="title" value="${escapeAttr(r.title)}" placeholder="文件標題" class="input-base text-xs font-medium" />
            <textarea data-field="desc" rows="2" placeholder="資源說明" class="input-base text-xs">${escHtml(r.desc)}</textarea>
          </div>`
          )
          .join('');
      }

      function renderFaqs() {
        byId('p1-faq-count').textContent = supState.faqs.length;
        byId('p1-faq-list').innerHTML = supState.faqs
          .map(
            (f, i) => `
          <div class="p-4 rounded-xl bg-arch-gray/50 border border-aluminum/50 space-y-2.5" data-fidx="${i}">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-amber-glow">FAQ #${i + 1}</span>
              <div class="flex gap-1">
                <button type="button" data-act="up" class="px-2 py-1 text-[11px] rounded border border-aluminum bg-white">↑</button>
                <button type="button" data-act="down" class="px-2 py-1 text-[11px] rounded border border-aluminum bg-white">↓</button>
                <button type="button" data-act="del" class="px-2 py-1 text-[11px] rounded border border-red-200 text-red-600 bg-white">刪除</button>
              </div>
            </div>
            <input data-field="question" value="${escapeAttr(f.question)}" placeholder="常見問題" class="input-base text-xs font-medium" />
            <textarea data-field="answer" rows="3" placeholder="詳細解答" class="input-base text-xs">${escHtml(f.answer)}</textarea>
          </div>`
          )
          .join('');
      }

      byId('p1-res-list').addEventListener('input', (e) => {
        const card = e.target.closest('[data-ridx]');
        if (!card || !e.target.dataset.field) return;
        const r = supState.resources[Number(card.dataset.ridx)];
        r[e.target.dataset.field] = e.target.value;
        if (e.target.dataset.field === 'title') r.presetName = e.target.value;
      });
      byId('p1-res-list').addEventListener('change', (e) => {
        const card = e.target.closest('[data-ridx]');
        if (!card || !e.target.dataset.field) return;
        supState.resources[Number(card.dataset.ridx)][e.target.dataset.field] = e.target.value;
      });
      byId('p1-res-list').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        const i = Number(btn.closest('[data-ridx]').dataset.ridx);
        const act = btn.dataset.act;
        if (act === 'up' && i > 0) [supState.resources[i - 1], supState.resources[i]] = [supState.resources[i], supState.resources[i - 1]];
        if (act === 'down' && i < supState.resources.length - 1) [supState.resources[i + 1], supState.resources[i]] = [supState.resources[i], supState.resources[i + 1]];
        if (act === 'del') supState.resources.splice(i, 1);
        renderResources();
      });

      byId('p1-faq-list').addEventListener('input', (e) => {
        const card = e.target.closest('[data-fidx]');
        if (!card || !e.target.dataset.field) return;
        supState.faqs[Number(card.dataset.fidx)][e.target.dataset.field] = e.target.value;
      });
      byId('p1-faq-list').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        const i = Number(btn.closest('[data-fidx]').dataset.fidx);
        const act = btn.dataset.act;
        if (act === 'up' && i > 0) [supState.faqs[i - 1], supState.faqs[i]] = [supState.faqs[i], supState.faqs[i - 1]];
        if (act === 'down' && i < supState.faqs.length - 1) [supState.faqs[i + 1], supState.faqs[i]] = [supState.faqs[i], supState.faqs[i + 1]];
        if (act === 'del') supState.faqs.splice(i, 1);
        renderFaqs();
      });

      byId('p1-res-add').addEventListener('click', () => {
        supState.resources.push({
          category: 'it',
          tag: 'PDF · 技術文件',
          audience: '企業 IT 與採購',
          title: '新技術文件標題',
          desc: '',
          ctaText: '索取技術資料',
          presetItem: '企業採購詢價',
          presetName: '新技術文件標題',
        });
        renderResources();
      });

      byId('p1-faq-add').addEventListener('click', () => {
        supState.faqs.push({ question: '請輸入常見問題？', answer: '請輸入詳細回覆內容。' });
        renderFaqs();
      });

      byId('p1-sup-save').addEventListener('click', async () => {
        const btn = byId('p1-sup-save');
        btn.disabled = true;
        btn.textContent = '發布中...';
        try {
          const out = await saveContent(
            'support',
            supState.sha,
            { version: 1, resources: supState.resources, faqs: supState.faqs },
            `chore(admin): update support resources (${supState.resources.length}) and FAQs (${supState.faqs.length})`,
            'support.json'
          );
          if (out.sha) supState.sha = out.sha;
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = '發布技術支援更新';
        }
      });

      root._refresh = async () => {
        if (supState.loaded) return;
        try {
          const res = await loadContent('support', 'data/support.json');
          supState.sha = res.sha || '';
          supState.resources = res.data?.resources || [];
          supState.faqs = res.data?.faqs || [];
          supState.loaded = true;
          renderResources();
          renderFaqs();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };
    },
    onActivate(root) {
      root._refresh && root._refresh();
    },
  });
})();
