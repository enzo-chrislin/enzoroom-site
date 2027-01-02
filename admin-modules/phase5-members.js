// Enzo Admin Phase 5 — Enterprise Client Accounts & Multi-Equipment Purchase Order Warranty Management (Cloudflare D1)
(() => {
  const Admin = window.EnzoAdmin;
  if (!Admin) return;
  const { showToast, registerTab, isLocalMode } = Admin;

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function calcEndDate(purchaseDate, months) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate || '')) return '';
    const m = Math.max(0, Math.min(240, Math.round(Number(months) || 0)));
    const [y, mo, d] = purchaseDate.split('-').map(Number);
    const totalM = (mo - 1) + m;
    const ty = y + Math.floor(totalM / 12);
    const tm = totalM % 12;
    const lastDay = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
    const td = Math.min(d, lastDay);
    return `${ty}-${String(tm + 1).padStart(2, '0')}-${String(td).padStart(2, '0')}`;
  }

  function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function defaultOrderNo() {
    const d = new Date();
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    return `PO-${ymd}`;
  }

  // Pull live brands & product catalog from EnzoAdmin.state.catalog for auto-complete + auto productUrl!
  function getCatalogBrands() {
    const brands = Admin.state?.catalog?.brands;
    if (Array.isArray(brands) && brands.length) return brands;
    return [
      { name: 'Yealink', products: [] },
      { name: 'Poly', products: [] },
      { name: 'AVer', products: [] },
      { name: 'Logitech', products: [] },
      { name: 'Samsung', products: [] },
      { name: 'LG', products: [] },
      { name: 'BenQ', products: [] },
      { name: 'Epson', products: [] },
      { name: 'Jabra', products: [] },
      { name: 'EPOS', products: [] },
      { name: 'Crestron', products: [] },
      { name: 'Cisco', products: [] },
      { name: 'MAXHUB', products: [] },
      { name: 'QSC', products: [] },
      { name: 'Shure', products: [] },
      { name: 'Yeastar', products: [] },
    ];
  }

  function findCatalogProductsByBrand(brandName) {
    const key = String(brandName || '').trim().toLowerCase();
    if (!key) return [];
    const brands = getCatalogBrands();
    const matched = brands.find(
      (b) => (b.name || '').toLowerCase() === key || (b.id || '').toLowerCase() === key
    );
    return Array.isArray(matched?.products) ? matched.products : [];
  }

  function matchProductUrl(brandName, modelName) {
    const prods = findCatalogProductsByBrand(brandName);
    const m = String(modelName || '').trim().toLowerCase();
    if (!m || !prods.length) return '';
    const exact = prods.find((p) => (p.name || '').trim().toLowerCase() === m);
    if (exact?.url) return exact.url;
    const partial = prods.find((p) => (p.name || '').toLowerCase().includes(m));
    return partial?.url || '';
  }

  function parseCsvRows(text) {
    const lines = String(text || '')
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return [];

    const splitLine = (line) => {
      const out = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          out.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      out.push(cur.trim());
      return out;
    };

    const rows = lines.map(splitLine);
    const first = (rows[0][0] || '').toLowerCase();
    const hasExtendedOrderCols = first === '恩左單號' || first === '採購單號' || first === 'order_no' || first === 'orderno' || first === 'po';
    const second = (rows[0][1] || '').toLowerCase();
    const hasCustomerPoCol = hasExtendedOrderCols && (second.includes('客戶') || second.includes('customer_po') || second.includes('cpo'));
    const isHeader = hasExtendedOrderCols || first === 'brand' || first === '品牌' || first === '設備品牌';
    const startIdx = isHeader ? 1 : 0;

    const records = [];
    for (let i = startIdx; i < rows.length; i++) {
      const r = rows[i];
      if (hasCustomerPoCol) {
        // 恩左單號,客戶採購單號,電子發票號碼,整單備註,品牌,型號,數量,序號,安裝位置,採購日期,保固月數,保固到期日,產品頁網址,單品備註
        if (r.length < 6 || (!r[4] && !r[5])) continue;
        const purchaseDate = (r[9] || todayIso()).replace(/\//g, '-');
        const warrantyMonths = Number(r[10]) || 24;
        const warrantyEndDate = (r[11] || '').replace(/\//g, '-') || calcEndDate(purchaseDate, warrantyMonths);
        const brand = r[4] || '';
        const model = r[5] || '';
        records.push({
          orderNo: r[0] || '',
          customerPo: r[1] || '',
          invoiceNo: r[2] || '',
          orderNotes: r[3] || '',
          brand,
          model,
          quantity: Math.max(1, Number(r[6]) || 1),
          serialNumber: r[7] || '',
          location: r[8] || '',
          purchaseDate,
          warrantyMonths,
          warrantyEndDate,
          productUrl: r[12] || matchProductUrl(brand, model),
          notes: r[13] || '',
        });
      } else if (hasExtendedOrderCols) {
        if (r.length < 3 || (!r[1] && !r[2])) continue;
        const purchaseDate = (r[6] || todayIso()).replace(/\//g, '-');
        const warrantyMonths = Number(r[7]) || 24;
        const warrantyEndDate = (r[8] || '').replace(/\//g, '-') || calcEndDate(purchaseDate, warrantyMonths);
        const brand = r[1] || '';
        const model = r[2] || '';
        records.push({
          orderNo: r[0] || '',
          customerPo: '',
          invoiceNo: '',
          orderNotes: '',
          brand,
          model,
          quantity: Math.max(1, Number(r[3]) || 1),
          serialNumber: r[4] || '',
          location: r[5] || '',
          purchaseDate,
          warrantyMonths,
          warrantyEndDate,
          productUrl: r[9] || matchProductUrl(brand, model),
          notes: r[10] || '',
        });
      } else {
        if (r.length < 2 || (!r[0] && !r[1])) continue;
        const purchaseDate = (r[5] || todayIso()).replace(/\//g, '-');
        const warrantyMonths = Number(r[6]) || 24;
        const warrantyEndDate = (r[7] || '').replace(/\//g, '-') || calcEndDate(purchaseDate, warrantyMonths);
        const brand = r[0] || '';
        const model = r[1] || '';
        records.push({
          orderNo: '',
          customerPo: '',
          invoiceNo: '',
          orderNotes: '',
          brand,
          model,
          quantity: Math.max(1, Number(r[2]) || 1),
          serialNumber: r[3] || '',
          location: r[4] || '',
          purchaseDate,
          warrantyMonths,
          warrantyEndDate,
          productUrl: r[8] || matchProductUrl(brand, model),
          notes: r[9] || '',
        });
      }
    }
    return records;
  }

  function statusBadge(status, daysRemaining) {
    if (status === 'active') {
      return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">● 保固中（餘 ${daysRemaining} 天）</span>`;
    }
    if (status === 'expiring') {
      return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-300">▲ 即將到期（餘 ${daysRemaining} 天）</span>`;
    }
    if (status === 'expired') {
      return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-red-50 text-red-700 border border-red-200">✕ 已過保（逾 ${Math.abs(daysRemaining)} 天）</span>`;
    }
    return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] bg-arch-gray text-slate-warm">未設定</span>`;
  }

  const state = {
    loaded: false,
    dbConfigured: true,
    members: [],
    tickets: [],
    selectedId: null,
    equipment: [],
    editingEqId: null,
    lastIssuedCreds: null,
    rowSeq: 0,
  };

  registerTab({
    id: 'members',
    label: '客戶保固管理',
    mount(root) {
      root.innerHTML = `
        <div class="space-y-5">
          <!-- D1 Setup Notice Banner -->
          <div id="p5-db-banner" class="hidden rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2 font-semibold text-sm">
                <span>⚠️ 尚未偵測到 Cloudflare D1 資料庫綁定（MEMBER_DB）</span>
              </div>
              <button id="p5-retry-btn" type="button" class="px-3.5 py-1.5 rounded-full bg-amber-900 text-white text-xs font-medium hover:bg-amber-800">重新檢查連線</button>
            </div>
            <p class="text-xs leading-relaxed text-amber-900">
              所有客戶會員 API、加密登入與自動建表程式皆已上線，只需在 Cloudflare 後台完成以下 3 步驟綁定免費 D1 資料庫，系統就會在首次開啟時自動建立資料表並立即啟用：
            </p>
            <ol class="list-decimal list-inside text-xs space-y-1 text-amber-900">
              <li>登入 <strong>Cloudflare Dashboard</strong> → 左側「<strong>Storage &amp; Databases → D1 SQL Database</strong>」→ 點「<strong>Create</strong>」建立名為 <code class="px-1.5 py-0.5 bg-white rounded border border-amber-200 font-mono">enzo-member-db</code> 的免費資料庫。</li>
              <li>前往「<strong>Workers &amp; Pages → enzoroom-site → Settings → Bindings</strong>」→ 點「<strong>Add → D1 database</strong>」。</li>
              <li>Variable name 填入 <code class="px-1.5 py-0.5 bg-white rounded border border-amber-200 font-mono font-bold">MEMBER_DB</code>，選擇剛建立的 <code class="px-1.5 py-0.5 bg-white rounded border border-amber-200 font-mono">enzo-member-db</code> 並儲存部署即可！</li>
            </ol>
          </div>

          <!-- Top Header Bar -->
          <div class="bg-white rounded-2xl border border-aluminum/60 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-semibold text-matte-charcoal">企業客戶會員與設備保固資料庫</h2>
              <p class="text-xs text-slate-warm mt-0.5">建立客戶專屬帳密並維護「單張多設備採購單」與保固紀錄，客戶登入 <a href="member.html" target="_blank" rel="noopener" class="text-amber-glow underline font-medium">/member</a> 即可即時查詢。</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button id="p5-tickets-toggle" type="button" class="px-3.5 py-2 rounded-full border border-amber-300 bg-amber-50 text-amber-900 text-xs font-medium hover:bg-amber-100">
                🛠️ 客戶報修單收件匣（<span id="p5-open-tickets-count">0</span>）
              </button>
              <a href="member.html" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-full border border-aluminum text-xs text-slate-warm hover:text-matte-charcoal">開啟客戶前台 /member &nearr;</a>
              <button id="p5-refresh-btn" type="button" class="px-3.5 py-2 rounded-full border border-aluminum text-xs text-slate-warm hover:text-matte-charcoal">重新整理</button>
              <button id="p5-new-member-btn" type="button" class="px-4 py-2 rounded-full bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow transition-colors">＋ 新增客戶帳號</button>
            </div>
          </div>

          <!-- Repair Tickets Inbox Drawer (collapsible) -->
          <div id="p5-tickets-panel" class="hidden bg-white rounded-2xl border border-amber-300/80 p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-aluminum/40">
              <div>
                <h3 class="text-sm font-semibold text-matte-charcoal">企業客戶線上報修單收件匣（共 <span id="p5-all-tickets-count">0</span> 件）</h3>
                <p class="text-[11px] text-slate-warm mt-0.5">更新處理狀態並填寫工程師回覆後，客戶登入 /member 會即時看到最新進度。</p>
              </div>
              <button id="p5-tickets-close" type="button" class="text-xs text-slate-warm hover:text-matte-charcoal">收合收件匣</button>
            </div>
            <div id="p5-tickets-list" class="space-y-3 max-h-[55vh] overflow-y-auto"></div>
          </div>

          <!-- Main Split Workspace -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <!-- Left Sidebar: Member Companies -->
            <aside class="lg:col-span-4 bg-white rounded-2xl border border-aluminum/60 overflow-hidden">
              <div class="p-4 border-b border-aluminum/40 space-y-2.5">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-semibold text-matte-charcoal">企業客戶清單（<span id="p5-member-count">0</span>）</span>
                  <span id="p5-total-units-badge" class="text-[11px] px-2 py-0.5 rounded-full bg-arch-gray text-slate-warm">0 台設備</span>
                </div>
                <input id="p5-member-search" type="search" placeholder="搜尋公司名稱、帳號、統編、聯絡人..." class="input-base" />
              </div>
              <div id="p5-member-list" class="divide-y divide-aluminum/30 max-h-[72vh] overflow-y-auto">
                <div class="p-6 text-center text-xs text-slate-warm">載入中...</div>
              </div>
            </aside>

            <!-- Right Panel -->
            <section class="lg:col-span-8 space-y-5">
              <!-- Welcome Credentials Copy Banner -->
              <div id="p5-creds-banner" class="hidden rounded-2xl border border-emerald-300 bg-emerald-50 p-5 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="text-sm font-semibold text-emerald-900">✅ 客戶帳號密碼已生效（請立即複製交付客戶）</h3>
                  <button id="p5-creds-close" type="button" class="text-xs text-emerald-700 hover:underline">關閉</button>
                </div>
                <pre id="p5-creds-preview" class="text-xs bg-white border border-emerald-200 rounded-xl p-3.5 text-matte-charcoal whitespace-pre-wrap font-sans leading-relaxed"></pre>
                <div class="flex flex-wrap gap-2">
                  <button id="p5-creds-copy" type="button" class="px-4 py-2 rounded-full bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800">📋 一鍵複製客戶開通通知（可直接貼到 LINE / Email）</button>
                </div>
              </div>

              <!-- Empty Placeholder -->
              <div id="p5-empty" class="bg-white rounded-2xl border border-aluminum/60 p-12 text-center space-y-3">
                <p class="text-sm font-medium text-matte-charcoal">請從左側選擇一家企業客戶，或點選「＋ 新增客戶帳號」</p>
                <p class="text-xs text-slate-warm">每位客戶皆以獨立帳號密碼登入，系統自動隔離資料，確保客戶僅能查看貴公司自身的採購與保固紀錄。</p>
              </div>

              <!-- Create New Member Card -->
              <form id="p5-create-form" class="hidden bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
                <div class="flex items-center justify-between pb-3 border-b border-aluminum/40">
                  <h3 class="text-base font-semibold text-matte-charcoal">新增企業客戶帳號</h3>
                  <button id="p5-create-cancel" type="button" class="text-xs text-slate-warm hover:text-matte-charcoal">取消</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label class="block text-xs font-medium mb-1">客戶公司名稱 <span class="text-red-500">*</span></label>
                    <input id="p5-c-company" type="text" required placeholder="例：英達科技有限公司" class="input-base" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">統一編號</label>
                    <input id="p5-c-tax" type="text" placeholder="例：83440172" class="input-base font-mono" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">登入帳號（英數字或 Email） <span class="text-red-500">*</span></label>
                    <input id="p5-c-user" type="text" required placeholder="例：alatech 或 it@company.com" class="input-base font-mono" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">初始密碼（留空自動產生 10 碼強密碼）</label>
                    <input id="p5-c-pass" type="text" placeholder="留空將自動產生安全密碼" class="input-base font-mono" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">客戶聯絡人</label>
                    <input id="p5-c-contact" type="text" placeholder="例：林經理" class="input-base" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">聯絡電話</label>
                    <input id="p5-c-phone" type="text" placeholder="例：02-27202377" class="input-base" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">聯絡 Email</label>
                    <input id="p5-c-email" type="email" placeholder="name@company.com" class="input-base" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">恩左負責業務／工程師</label>
                    <input id="p5-c-mgr" type="text" placeholder="例：Chris Lin" class="input-base" />
                  </div>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">內部備註（僅管理員可見）</label>
                  <input id="p5-c-notes" type="text" placeholder="例：VIP 企業合約客戶、含年度巡檢" class="input-base" />
                </div>
                <div class="flex justify-end gap-2 pt-2">
                  <button type="submit" id="p5-create-submit" class="px-5 py-2.5 rounded-full bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow transition-colors">建立客戶帳號並產生開通通知</button>
                </div>
              </form>

              <!-- Selected Member Detail + Equipment Panel -->
              <div id="p5-detail" class="hidden space-y-5">
                <!-- Member Profile Card -->
                <div class="bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-aluminum/40">
                    <div>
                      <div class="flex items-center gap-2">
                        <h3 id="p5-d-title" class="text-base font-semibold text-matte-charcoal"></h3>
                        <span id="p5-d-status-pill" class="text-[11px] px-2 py-0.5 rounded-full"></span>
                      </div>
                      <p class="text-[11px] text-slate-warm mt-0.5">
                        登入帳號：<code id="p5-d-username" class="font-mono text-matte-charcoal bg-arch-gray px-1.5 py-0.5 rounded"></code>
                        <span class="mx-1.5">|</span>
                        最後登入：<span id="p5-d-lastlogin">尚未登入</span>
                      </p>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <button id="p5-reset-pwd-btn" type="button" class="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-medium hover:bg-amber-100">重設密碼</button>
                      <button id="p5-delete-member-btn" type="button" class="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 text-xs hover:bg-red-50">刪除客戶</button>
                    </div>
                  </div>

                  <form id="p5-profile-form" class="space-y-3.5">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div class="sm:col-span-2">
                        <label class="block text-xs font-medium mb-1">客戶公司名稱</label>
                        <input id="p5-e-company" type="text" required class="input-base" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">統一編號</label>
                        <input id="p5-e-tax" type="text" class="input-base font-mono" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">聯絡人</label>
                        <input id="p5-e-contact" type="text" class="input-base" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">聯絡電話</label>
                        <input id="p5-e-phone" type="text" class="input-base" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">聯絡 Email</label>
                        <input id="p5-e-email" type="email" class="input-base" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">負責業務／工程師</label>
                        <input id="p5-e-mgr" type="text" class="input-base" />
                      </div>
                      <div class="sm:col-span-2">
                        <label class="block text-xs font-medium mb-1">內部備註</label>
                        <input id="p5-e-notes" type="text" class="input-base" />
                      </div>
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label class="inline-flex items-center gap-2 text-xs text-matte-charcoal cursor-pointer">
                        <input id="p5-e-active" type="checkbox" class="rounded border-aluminum" />
                        <span>帳號啟用中（取消勾選將立即禁止此客戶登入）</span>
                      </label>
                      <button type="submit" id="p5-profile-save" class="px-4 py-2 rounded-full bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow transition-colors">儲存客戶資料</button>
                    </div>
                  </form>
                </div>

                <!-- Equipment & Purchase Orders Card -->
                <div class="bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-aluminum/40">
                    <div>
                      <h3 class="text-base font-semibold text-matte-charcoal">採購單與設備保固紀錄（<span id="p5-eq-count">0</span> 項）</h3>
                      <p class="text-[11px] text-slate-warm mt-0.5">支援「單張採購單一次登錄多種設備」，選取官網型號將自動帶入產品頁連結與保固到期日。</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <button id="p5-eq-csv-toggle" type="button" class="px-3 py-1.5 rounded-full border border-aluminum text-xs text-slate-warm hover:text-matte-charcoal">📥 CSV 批次匯入</button>
                      <button id="p5-order-add-toggle" type="button" class="px-4 py-1.5 rounded-full bg-amber-glow text-white text-xs font-medium hover:opacity-90">＋ 新增採購單（多設備）</button>
                    </div>
                  </div>

                  <!-- Shared Brand Datalist (auto-populated from catalog) -->
                  <datalist id="p5-brand-suggestions"></datalist>

                  <!-- CSV Batch Import Drawer -->
                  <div id="p5-csv-box" class="hidden rounded-xl border border-aluminum/60 bg-arch-gray/50 p-4 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="text-xs font-semibold text-matte-charcoal">CSV 批次匯入設備紀錄</span>
                      <button id="p5-csv-template-btn" type="button" class="text-[11px] text-amber-glow underline font-medium">下載 CSV 範本檔</button>
                    </div>
                    <p class="text-[11px] text-slate-warm leading-relaxed">
                      欄位順序：<code class="bg-white px-1 rounded">恩左單號,客戶採購單號,電子發票號碼,整單備註,品牌,型號,數量,序號,安裝位置,採購日期(YYYY-MM-DD),保固月數,保固到期日(可留空),產品頁網址(可留空),單品備註</code>
                    </p>
                    <div class="flex flex-wrap items-center gap-2">
                      <input id="p5-csv-file" type="file" accept=".csv,text/csv" class="text-xs" />
                    </div>
                    <textarea id="p5-csv-text" rows="5" placeholder="PO-20261231,CPO-2026-0088,AB-12345678,含現場安裝與教育訓練,Yealink,MeetingBar A40,1,YL26010001,台中總部會議室,2026-12-31,24,,product-yealink-a40.html,主機&#10;PO-20261231,CPO-2026-0088,AB-12345678,含現場安裝與教育訓練,Yealink,VCM36-W,2,YL26010002,台中總部會議室,2026-12-31,24,,product-yealink-vcm36-w.html,無線麥克風" class="input-base font-mono text-xs"></textarea>
                    <div class="flex items-center justify-between gap-2">
                      <span id="p5-csv-preview" class="text-[11px] text-slate-warm">可上傳 CSV 檔或直接貼上 Excel 逗號分隔資料</span>
                      <div class="flex gap-2">
                        <button id="p5-csv-cancel" type="button" class="px-3 py-1.5 rounded-lg border border-aluminum text-xs">收合</button>
                        <button id="p5-csv-submit" type="button" class="px-4 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800">確認批次匯入</button>
                      </div>
                    </div>
                  </div>

                  <!-- MULTI-EQUIPMENT PURCHASE ORDER FORM -->
                  <form id="p5-order-form" class="hidden rounded-2xl border border-amber-glow/50 bg-arch-gray/45 p-4 sm:p-5 space-y-4">
                    <div class="flex items-center justify-between pb-2 border-b border-aluminum/40">
                      <div>
                        <span id="p5-order-form-title" class="text-sm font-semibold text-matte-charcoal">新增採購單（一次登錄多項設備）</span>
                        <p class="text-[11px] text-slate-warm mt-0.5">先填寫共用單號、日期與預設地點，下方可自由新增多列不同品牌／型號的設備。</p>
                      </div>
                      <button id="p5-order-cancel" type="button" class="text-xs text-slate-warm hover:text-matte-charcoal">取消</button>
                    </div>

                    <!-- Shared Order Header -->
                    <div class="bg-white rounded-xl border border-aluminum/50 p-3.5 space-y-3">
                      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label class="block text-xs font-medium mb-1">恩左單號／案件名稱</label>
                          <input id="p5-ord-no" type="text" placeholder="例：PO-20261231 台中總部" class="input-base font-mono" />
                        </div>
                        <div>
                          <label class="block text-xs font-medium mb-1">客戶採購單號（Customer PO）</label>
                          <input id="p5-ord-cpo" type="text" placeholder="例：CPO-2026-0088（選填）" class="input-base font-mono" />
                        </div>
                        <div>
                          <label class="block text-xs font-medium mb-1">電子發票號碼</label>
                          <input id="p5-ord-inv" type="text" placeholder="例：AB-12345678（選填）" class="input-base font-mono uppercase" />
                        </div>
                      </div>
                      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label class="block text-xs font-medium mb-1">採購／交機日期 <span class="text-red-500">*</span></label>
                          <input id="p5-ord-date" type="date" required class="input-base" />
                        </div>
                        <div>
                          <label class="block text-xs font-medium mb-1">預設安裝位置</label>
                          <input id="p5-ord-loc" type="text" placeholder="例：台中總部 / 會議室" class="input-base" />
                        </div>
                        <div>
                          <label class="block text-xs font-medium mb-1">預設保固期（月）</label>
                          <select id="p5-ord-months" class="input-base">
                            <option value="12">12 個月（1 年）</option>
                            <option value="24" selected>24 個月（2 年）</option>
                            <option value="36">36 個月（3 年）</option>
                            <option value="60">60 個月（5 年）</option>
                            <option value="6">6 個月</option>
                            <option value="18">18 個月</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">整單備註／補充說明（空白自由填寫，客戶可見）</label>
                        <textarea id="p5-ord-notes" rows="2" placeholder="可自由填寫本案補充說明、保固特約、驗收事項或聯絡備忘（選填）" class="input-base"></textarea>
                      </div>
                    </div>

                    <!-- Dynamic Line Items -->
                    <div class="space-y-3">
                      <div class="flex items-center justify-between">
                        <span class="text-xs font-semibold text-matte-charcoal">本單設備明細（<span id="p5-ord-row-count">1</span> 項）</span>
                        <button id="p5-ord-add-row" type="button" class="px-3.5 py-1.5 rounded-full bg-white border border-amber-glow text-amber-glow text-xs font-medium hover:bg-amber-glow hover:text-white transition-colors">＋ 再加一項設備</button>
                      </div>
                      <div id="p5-ord-rows" class="space-y-3"></div>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-aluminum/40">
                      <button id="p5-ord-add-row-bottom" type="button" class="px-3.5 py-2 rounded-full border border-dashed border-amber-glow/80 text-amber-glow text-xs font-medium hover:bg-white transition-colors">＋ 繼續加入下一台設備</button>
                      <button type="submit" id="p5-ord-submit" class="px-5 py-2.5 rounded-full bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow transition-colors">一次儲存整張採購單</button>
                    </div>
                  </form>

                  <!-- SINGLE RECORD EDIT FORM -->
                  <form id="p5-eq-form" class="hidden rounded-2xl border border-amber-glow/40 bg-arch-gray/40 p-4 sm:p-5 space-y-3">
                    <div class="flex items-center justify-between pb-2 border-b border-aluminum/40">
                      <span id="p5-eq-form-title" class="text-sm font-semibold text-matte-charcoal">編輯設備與保固紀錄</span>
                      <button id="p5-eq-cancel" type="button" class="text-xs text-slate-warm hover:text-matte-charcoal">取消</button>
                    </div>
                    <datalist id="p5-edit-model-list"></datalist>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label class="block text-xs font-medium mb-1">恩左單號／案件名稱</label>
                        <input id="p5-eq-orderno" type="text" placeholder="例：PO-20261231" class="input-base font-mono" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">客戶採購單號（Customer PO）</label>
                        <input id="p5-eq-cpo" type="text" placeholder="例：CPO-2026-0088" class="input-base font-mono" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">電子發票號碼</label>
                        <input id="p5-eq-inv" type="text" placeholder="例：AB-12345678" class="input-base font-mono uppercase" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">品牌 <span class="text-red-500">*</span></label>
                        <input id="p5-eq-brand" type="text" list="p5-brand-suggestions" required placeholder="例：Yealink" class="input-base" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">設備型號 <span class="text-red-500">*</span></label>
                        <input id="p5-eq-model" type="text" list="p5-edit-model-list" required placeholder="可搜尋官網機型或手動輸入" class="input-base" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">數量</label>
                        <input id="p5-eq-qty" type="number" min="1" max="9999" value="1" class="input-base" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">設備序號（S/N）</label>
                        <input id="p5-eq-sn" type="text" placeholder="例：YL260300188" class="input-base font-mono" />
                      </div>
                      <div class="sm:col-span-2">
                        <label class="block text-xs font-medium mb-1">安裝位置／會議室名稱</label>
                        <input id="p5-eq-loc" type="text" placeholder="例：台中總部 / 會議室" class="input-base" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">採購／交機日期 <span class="text-red-500">*</span></label>
                        <input id="p5-eq-pdate" type="date" required class="input-base" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">保固期（月）</label>
                        <select id="p5-eq-months" class="input-base">
                          <option value="12">12 個月（1 年）</option>
                          <option value="24" selected>24 個月（2 年）</option>
                          <option value="36">36 個月（3 年）</option>
                          <option value="60">60 個月（5 年）</option>
                          <option value="6">6 個月</option>
                          <option value="18">18 個月</option>
                        </select>
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">保固到期日 <span class="text-red-500">*</span></label>
                        <input id="p5-eq-edate" type="date" required class="input-base" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">官網產品頁路徑（選填，選型號自動帶入）</label>
                        <input id="p5-eq-url" type="text" placeholder="例：product-yealink-a40.html" class="input-base font-mono" />
                      </div>
                      <div class="sm:col-span-2">
                        <label class="block text-xs font-medium mb-1">單品保固條款／備註（客戶可見）</label>
                        <input id="p5-eq-notes" type="text" placeholder="例：原廠兩年保固，含 WPP30 無線簡報器與現場安裝驗收" class="input-base" />
                      </div>
                      <div class="sm:col-span-3">
                        <label class="block text-xs font-medium mb-1">整單備註／補充說明（空白自由填寫，客戶可見）</label>
                        <textarea id="p5-eq-ordernotes" rows="2" placeholder="可自由填寫本張採購單的補充說明（選填）" class="input-base"></textarea>
                      </div>
                    </div>
                    <div class="flex justify-end gap-2 pt-1">
                      <button type="submit" id="p5-eq-submit" class="px-5 py-2 rounded-full bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow transition-colors">儲存變更</button>
                    </div>
                  </form>

                  <!-- Order-Grouped Equipment List -->
                  <div id="p5-eq-list" class="space-y-4"></div>
                </div>
              </div>
            </section>
          </div>
        </div>
      `;

      const q = (id) => root.querySelector(`#${id}`);

      function populateBrandSuggestions() {
        const dl = q('p5-brand-suggestions');
        if (!dl) return;
        const brands = getCatalogBrands();
        dl.innerHTML = brands.map((b) => `<option value="${esc(b.name)}"></option>`).join('');
      }

      function populateModelDatalist(datalistEl, brandName) {
        if (!datalistEl) return;
        const prods = findCatalogProductsByBrand(brandName);
        datalistEl.innerHTML = prods
          .map((p) => `<option value="${esc(p.name)}"></option>`)
          .join('');
      }

      // ==================== MULTI-EQUIPMENT ORDER ROW BUILDER ====================
      function updateOrderRowCount() {
        const rows = q('p5-ord-rows').querySelectorAll('.p5-ord-row');
        q('p5-ord-row-count').textContent = rows.length;
        q('p5-ord-submit').textContent = `一次儲存整張採購單（共 ${rows.length} 項設備）`;
        rows.forEach((row, idx) => {
          const numEl = row.querySelector('.p5-row-num');
          if (numEl) numEl.textContent = `設備 #${idx + 1}`;
          const delBtn = row.querySelector('.p5-row-remove');
          if (delBtn) delBtn.classList.toggle('hidden', rows.length <= 1);
        });
      }

      function addOrderRow(preset = {}) {
        state.rowSeq += 1;
        const dlId = `p5-row-models-${state.rowSeq}`;
        const defaultDate = q('p5-ord-date').value || todayIso();
        const defaultMonths = Number(q('p5-ord-months').value) || 24;
        const defaultLoc = q('p5-ord-loc').value.trim();

        const rowMonths = preset.warrantyMonths ?? defaultMonths;
        const rowEnd = preset.warrantyEndDate || calcEndDate(defaultDate, rowMonths);

        const row = document.createElement('div');
        row.className = 'p5-ord-row bg-white rounded-xl border border-aluminum/60 p-3.5 space-y-2.5';
        row.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <span class="p5-row-num text-xs font-semibold text-amber-glow">設備</span>
            <div class="flex items-center gap-1.5">
              <button type="button" class="p5-row-dup px-2 py-0.5 rounded border border-aluminum text-[11px] text-slate-warm hover:text-matte-charcoal">複製此列</button>
              <button type="button" class="p5-row-remove px-2 py-0.5 rounded border border-red-200 text-[11px] text-red-600 hover:bg-red-50">移除</button>
            </div>
          </div>
          <datalist id="${dlId}"></datalist>
          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div class="sm:col-span-3">
              <label class="block text-[11px] text-slate-warm mb-1">品牌 <span class="text-red-500">*</span></label>
              <input type="text" list="p5-brand-suggestions" required value="${esc(preset.brand || '')}" placeholder="例：Yealink" class="p5-r-brand input-base" />
            </div>
            <div class="sm:col-span-4">
              <label class="block text-[11px] text-slate-warm mb-1">設備型號（可選官網型號） <span class="text-red-500">*</span></label>
              <input type="text" list="${dlId}" required value="${esc(preset.model || '')}" placeholder="例：MeetingBar A40" class="p5-r-model input-base" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[11px] text-slate-warm mb-1">數量</label>
              <input type="number" min="1" max="9999" value="${esc(preset.quantity || 1)}" class="p5-r-qty input-base" />
            </div>
            <div class="sm:col-span-3">
              <label class="block text-[11px] text-slate-warm mb-1">設備序號（S/N）</label>
              <input type="text" value="${esc(preset.serialNumber || '')}" placeholder="選填，可空白" class="p5-r-sn input-base font-mono" />
            </div>

            <div class="sm:col-span-3">
              <label class="block text-[11px] text-slate-warm mb-1">保固月數</label>
              <select class="p5-r-months input-base">
                <option value="12" ${rowMonths == 12 ? 'selected' : ''}>12 個月（1 年）</option>
                <option value="24" ${rowMonths == 24 ? 'selected' : ''}>24 個月（2 年）</option>
                <option value="36" ${rowMonths == 36 ? 'selected' : ''}>36 個月（3 年）</option>
                <option value="60" ${rowMonths == 60 ? 'selected' : ''}>60 個月（5 年）</option>
                <option value="6" ${rowMonths == 6 ? 'selected' : ''}>6 個月</option>
                <option value="18" ${rowMonths == 18 ? 'selected' : ''}>18 個月</option>
              </select>
            </div>
            <div class="sm:col-span-3">
              <label class="block text-[11px] text-slate-warm mb-1">保固到期日 <span class="text-red-500">*</span></label>
              <input type="date" required value="${esc(rowEnd)}" class="p5-r-edate input-base" />
            </div>
            <div class="sm:col-span-3">
              <label class="block text-[11px] text-slate-warm mb-1">安裝位置（留空用預設）</label>
              <input type="text" value="${esc(preset.location ?? defaultLoc)}" placeholder="${esc(defaultLoc || '例：12F 會議室')}" class="p5-r-loc input-base" />
            </div>
            <div class="sm:col-span-3">
              <label class="block text-[11px] text-slate-warm mb-1">官網產品頁（自動帶入）</label>
              <input type="text" value="${esc(preset.productUrl || '')}" placeholder="選型號自動填入" class="p5-r-url input-base font-mono" />
            </div>
            <div class="sm:col-span-12">
              <input type="text" value="${esc(preset.notes || '')}" placeholder="單品備註（選填，客戶可見，例：原廠保固、含壁掛架）" class="p5-r-notes input-base" />
            </div>
          </div>
        `;

        const brandInput = row.querySelector('.p5-r-brand');
        const modelInput = row.querySelector('.p5-r-model');
        const urlInput = row.querySelector('.p5-r-url');
        const monthsSel = row.querySelector('.p5-r-months');
        const edateInput = row.querySelector('.p5-r-edate');
        const locInput = row.querySelector('.p5-r-loc');
        const dl = row.querySelector(`#${dlId}`);

        if (preset.brand) populateModelDatalist(dl, preset.brand);

        brandInput.addEventListener('input', () => {
          populateModelDatalist(dl, brandInput.value);
          const autoUrl = matchProductUrl(brandInput.value, modelInput.value);
          if (autoUrl) urlInput.value = autoUrl;
        });

        modelInput.addEventListener('input', () => {
          const autoUrl = matchProductUrl(brandInput.value, modelInput.value);
          if (autoUrl) urlInput.value = autoUrl;
        });

        monthsSel.addEventListener('change', () => {
          row.dataset.customMonths = '1';
          const ed = calcEndDate(q('p5-ord-date').value, monthsSel.value);
          if (ed) edateInput.value = ed;
        });

        locInput.addEventListener('input', () => {
          row.dataset.customLoc = '1';
        });

        row.querySelector('.p5-row-dup').addEventListener('click', () => {
          addOrderRow({
            brand: brandInput.value,
            model: modelInput.value,
            quantity: row.querySelector('.p5-r-qty').value,
            serialNumber: '',
            warrantyMonths: Number(monthsSel.value),
            warrantyEndDate: edateInput.value,
            location: locInput.value,
            productUrl: urlInput.value,
            notes: row.querySelector('.p5-r-notes').value,
          });
        });

        row.querySelector('.p5-row-remove').addEventListener('click', () => {
          row.remove();
          updateOrderRowCount();
        });

        q('p5-ord-rows').appendChild(row);
        updateOrderRowCount();
        return row;
      }

      function openOrderForm(prefill = {}) {
        populateBrandSuggestions();
        q('p5-eq-form').classList.add('hidden');
        q('p5-csv-box').classList.add('hidden');
        q('p5-ord-no').value = prefill.orderNo ?? defaultOrderNo();
        q('p5-ord-cpo').value = prefill.customerPo || '';
        q('p5-ord-inv').value = prefill.invoiceNo || '';
        q('p5-ord-notes').value = prefill.orderNotes || '';
        q('p5-ord-date').value = prefill.purchaseDate || todayIso();
        q('p5-ord-loc').value = prefill.location || '';
        q('p5-ord-months').value = String(prefill.warrantyMonths || 24);
        q('p5-order-form-title').textContent = prefill.orderNo
          ? `補登設備至採購單「${prefill.orderNo}」`
          : '新增採購單（一次登錄多項設備）';
        q('p5-ord-rows').innerHTML = '';
        const firstRow = addOrderRow({
          brand: prefill.brand || '',
          location: prefill.location || '',
          warrantyMonths: prefill.warrantyMonths || 24,
        });
        q('p5-order-form').classList.remove('hidden');
        firstRow.querySelector('.p5-r-brand').focus();
      }

      // Sync shared order defaults into non-customized rows
      q('p5-ord-date').addEventListener('change', () => {
        const d = q('p5-ord-date').value;
        q('p5-ord-rows').querySelectorAll('.p5-ord-row').forEach((row) => {
          const m = row.querySelector('.p5-r-months').value;
          const ed = calcEndDate(d, m);
          if (ed) row.querySelector('.p5-r-edate').value = ed;
        });
      });

      q('p5-ord-months').addEventListener('change', () => {
        const m = q('p5-ord-months').value;
        const d = q('p5-ord-date').value;
        q('p5-ord-rows').querySelectorAll('.p5-ord-row').forEach((row) => {
          if (row.dataset.customMonths === '1') return;
          row.querySelector('.p5-r-months').value = m;
          const ed = calcEndDate(d, m);
          if (ed) row.querySelector('.p5-r-edate').value = ed;
        });
      });

      q('p5-ord-loc').addEventListener('input', () => {
        const loc = q('p5-ord-loc').value;
        q('p5-ord-rows').querySelectorAll('.p5-ord-row').forEach((row) => {
          if (row.dataset.customLoc === '1') return;
          row.querySelector('.p5-r-loc').value = loc;
        });
      });

      q('p5-ord-add-row').addEventListener('click', () => {
        const r = addOrderRow();
        r.querySelector('.p5-r-brand').focus();
      });
      q('p5-ord-add-row-bottom').addEventListener('click', () => {
        const r = addOrderRow();
        r.querySelector('.p5-r-brand').focus();
      });
      q('p5-order-add-toggle').addEventListener('click', () => openOrderForm());
      q('p5-order-cancel').addEventListener('click', () => q('p5-order-form').classList.add('hidden'));

      q('p5-order-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!state.selectedId) return;
        const orderNo = q('p5-ord-no').value.trim();
        const customerPo = q('p5-ord-cpo').value.trim();
        const invoiceNo = q('p5-ord-inv').value.trim().toUpperCase();
        const orderNotes = q('p5-ord-notes').value.trim();
        const purchaseDate = q('p5-ord-date').value;
        const defaultLoc = q('p5-ord-loc').value.trim();
        const rowEls = [...q('p5-ord-rows').querySelectorAll('.p5-ord-row')];
        if (!rowEls.length) {
          showToast('請至少新增一項設備', 'error');
          return;
        }
        const records = rowEls.map((row) => {
          const brand = row.querySelector('.p5-r-brand').value.trim();
          const model = row.querySelector('.p5-r-model').value.trim();
          const warrantyMonths = Number(row.querySelector('.p5-r-months').value) || 24;
          const warrantyEndDate = row.querySelector('.p5-r-edate').value || calcEndDate(purchaseDate, warrantyMonths);
          return {
            orderNo,
            customerPo,
            invoiceNo,
            orderNotes,
            brand,
            model,
            quantity: Math.max(1, Number(row.querySelector('.p5-r-qty').value) || 1),
            serialNumber: row.querySelector('.p5-r-sn').value.trim(),
            location: row.querySelector('.p5-r-loc').value.trim() || defaultLoc,
            purchaseDate,
            warrantyMonths,
            warrantyEndDate,
            productUrl: row.querySelector('.p5-r-url').value.trim() || matchProductUrl(brand, model),
            notes: row.querySelector('.p5-r-notes').value.trim(),
          };
        });

        const btn = q('p5-ord-submit');
        btn.disabled = true;
        try {
          const res = await fetch('/api/admin/member-equipment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ memberId: state.selectedId, records }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '儲存採購單失敗');
          showToast(`成功登錄採購單！共新增 ${data.inserted} 項設備保固紀錄。`);
          q('p5-order-form').classList.add('hidden');
          await loadMembers(true);
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
        }
      });

      // ==================== CREDENTIALS BANNER ====================
      function showCredsBanner(companyName, username, password, isReset = false) {
        const portalUrl = `${location.origin}/member`;
        const msg =
          `【恩左科技｜企業客戶採購與保固查詢系統開通通知】\n` +
          `貴司名稱：${companyName}\n` +
          `專屬查詢網址：${portalUrl}\n` +
          `登入帳號：${username}\n` +
          `${isReset ? '新設密碼' : '初始密碼'}：${password}\n\n` +
          `登入後可隨時查詢貴司歷年採購設備明細、序號、安裝位置與保固到期日，亦可於頁面上方自行修改密碼。如有報修或擴充需求，歡迎隨時聯繫恩左科技技術支援（support@enzo.com.tw / 02-27202377 / LINE: linchris）。`;
        state.lastIssuedCreds = msg;
        q('p5-creds-preview').textContent = msg;
        q('p5-creds-banner').classList.remove('hidden');
      }

      q('p5-creds-close').addEventListener('click', () => q('p5-creds-banner').classList.add('hidden'));
      q('p5-creds-copy').addEventListener('click', async () => {
        if (!state.lastIssuedCreds) return;
        try {
          await navigator.clipboard.writeText(state.lastIssuedCreds);
          showToast('已複製客戶開通通知文字，可直接貼到 LINE 或 Email！');
        } catch {
          showToast('複製失敗，請手動選取上方框內文字複製。', 'error');
        }
      });

      // ==================== MEMBER LIST & SELECTION ====================
      function renderMemberList() {
        const term = (q('p5-member-search').value || '').trim().toLowerCase();
        const list = state.members.filter((m) => {
          if (!term) return true;
          return [m.companyName, m.username, m.taxId, m.contactName, m.contactEmail]
            .join(' ')
            .toLowerCase()
            .includes(term);
        });

        q('p5-member-count').textContent = state.members.length;
        const totalUnits = state.members.reduce((sum, m) => sum + (m.unitCount || 0), 0);
        q('p5-total-units-badge').textContent = `共 ${totalUnits} 台設備`;

        if (!list.length) {
          q('p5-member-list').innerHTML = `<div class="p-6 text-center text-xs text-slate-warm">${state.members.length ? '無符合搜尋條件的客戶' : '尚無企業客戶帳號，請點右上角「＋ 新增客戶帳號」'}</div>`;
          return;
        }

        q('p5-member-list').innerHTML = list
          .map((m) => {
            const active = m.id === state.selectedId;
            return `
              <button type="button" data-member-id="${m.id}" class="p5-m-item w-full text-left px-4 py-3.5 transition-colors ${active ? 'bg-amber-glow/10 border-l-4 border-amber-glow' : 'hover:bg-arch-gray/70'}">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-sm font-semibold text-matte-charcoal truncate">${esc(m.companyName)}</span>
                  <span class="text-[10px] px-2 py-0.5 rounded-full shrink-0 ${m.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}">${m.isActive ? '啟用' : '停用'}</span>
                </div>
                <div class="flex items-center justify-between gap-2 mt-1 text-[11px] text-slate-warm">
                  <span class="font-mono truncate">${esc(m.username)}</span>
                  <span class="shrink-0">${m.recordCount} 項 / ${m.unitCount} 台${m.expiringCount > 0 ? ` · <strong class="text-amber-700">${m.expiringCount} 即將到期</strong>` : ''}</span>
                </div>
              </button>
            `;
          })
          .join('');

        q('p5-member-list').querySelectorAll('.p5-m-item').forEach((btn) => {
          btn.addEventListener('click', () => selectMember(Number(btn.dataset.memberId)));
        });
      }

      async function loadMembers(preserveSelected = true) {
        populateBrandSuggestions();
        if (isLocalMode()) {
          q('p5-db-banner').classList.remove('hidden');
          q('p5-member-list').innerHTML = `<div class="p-6 text-center text-xs text-slate-warm">本機預覽模式無法連線 Cloudflare D1，請於線上 /admin 後台操作。</div>`;
          return;
        }
        try {
          const res = await fetch('/api/admin/members', { cache: 'no-store' });
          const data = await res.json();
          if (!res.ok && !data.setupRequired) throw new Error(data.error || '讀取客戶清單失敗');
          state.dbConfigured = data.dbConfigured !== false;
          q('p5-db-banner').classList.toggle('hidden', state.dbConfigured);
          state.members = Array.isArray(data.members) ? data.members : [];
          state.loaded = true;
          renderMemberList();
          if (state.dbConfigured) {
            loadTickets();
          }
          if (preserveSelected && state.selectedId) {
            const exists = state.members.some((m) => m.id === state.selectedId);
            if (exists) {
              await selectMember(state.selectedId);
            } else {
              state.selectedId = null;
              q('p5-detail').classList.add('hidden');
              q('p5-empty').classList.remove('hidden');
            }
          }
        } catch (err) {
          showToast(err.message || '載入失敗', 'error');
        }
      }

      async function selectMember(id) {
        state.selectedId = id;
        const m = state.members.find((x) => x.id === id);
        if (!m) return;
        renderMemberList();

        q('p5-empty').classList.add('hidden');
        q('p5-create-form').classList.add('hidden');
        q('p5-detail').classList.remove('hidden');
        q('p5-eq-form').classList.add('hidden');
        q('p5-order-form').classList.add('hidden');
        q('p5-csv-box').classList.add('hidden');

        q('p5-d-title').textContent = m.companyName;
        q('p5-d-username').textContent = m.username;
        q('p5-d-lastlogin').textContent = m.lastLoginAt ? `${m.lastLoginAt} UTC` : '尚未登入';
        q('p5-d-status-pill').textContent = m.isActive ? '啟用中' : '已停用';
        q('p5-d-status-pill').className = m.isActive
          ? 'text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200'
          : 'text-[11px] px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200';

        q('p5-e-company').value = m.companyName;
        q('p5-e-tax').value = m.taxId || '';
        q('p5-e-contact').value = m.contactName || '';
        q('p5-e-phone').value = m.contactPhone || '';
        q('p5-e-email').value = m.contactEmail || '';
        q('p5-e-mgr').value = m.accountManager || '';
        q('p5-e-notes').value = m.notes || '';
        q('p5-e-active').checked = Boolean(m.isActive);

        await loadEquipment(id);
      }

      async function loadEquipment(memberId) {
        q('p5-eq-list').innerHTML = `<div class="p-6 text-center text-xs text-slate-warm">載入設備紀錄中...</div>`;
        try {
          const res = await fetch(`/api/admin/member-equipment?member_id=${memberId}`, { cache: 'no-store' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '載入設備失敗');
          state.equipment = Array.isArray(data.records) ? data.records : [];
          renderEquipmentList();
        } catch (err) {
          q('p5-eq-list').innerHTML = `<div class="p-4 text-xs text-red-600">${esc(err.message)}</div>`;
        }
      }

      // Group equipment by Purchase Order (orderNo + purchaseDate) so multi-device orders show together cleanly!
      function renderEquipmentList() {
        q('p5-eq-count').textContent = state.equipment.length;
        if (!state.equipment.length) {
          q('p5-eq-list').innerHTML = `
            <div class="rounded-xl border border-dashed border-aluminum/80 p-8 text-center text-xs text-slate-warm">
              此客戶尚無採購設備紀錄。請點右上方「＋ 新增採購單（多設備）」或「📥 CSV 批次匯入」。
            </div>`;
          return;
        }

        const groups = [];
        const map = new Map();
        for (const r of state.equipment) {
          const key = r.orderNo ? `ORD::${r.orderNo}` : `DATE::${r.purchaseDate}`;
          if (!map.has(key)) {
            const g = {
              key,
              orderNo: r.orderNo || '',
              customerPo: r.customerPo || '',
              invoiceNo: r.invoiceNo || '',
              orderNotes: r.orderNotes || '',
              purchaseDate: r.purchaseDate,
              defaultLocation: r.location || '',
              defaultMonths: r.warrantyMonths || 24,
              items: [],
            };
            map.set(key, g);
            groups.push(g);
          }
          const grp = map.get(key);
          if (!grp.customerPo && r.customerPo) grp.customerPo = r.customerPo;
          if (!grp.invoiceNo && r.invoiceNo) grp.invoiceNo = r.invoiceNo;
          if (!grp.orderNotes && r.orderNotes) grp.orderNotes = r.orderNotes;
          grp.items.push(r);
        }

        q('p5-eq-list').innerHTML = groups
          .map((g, gi) => {
            const totalQty = g.items.reduce((s, x) => s + (x.quantity || 1), 0);
            const heading = g.orderNo
              ? `<span class="font-mono font-semibold text-matte-charcoal">${esc(g.orderNo)}</span>`
              : `<span class="font-semibold text-matte-charcoal">${esc(g.purchaseDate)} 採購批次</span>`;
            const itemsHtml = g.items
              .map((r) => `
                <div class="p-3.5 hover:bg-arch-gray/40 transition-colors">
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div class="space-y-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="text-xs font-semibold px-2 py-0.5 rounded bg-arch-gray text-matte-charcoal">${esc(r.brand)}</span>
                        <span class="text-sm font-semibold text-matte-charcoal">${esc(r.model)}</span>
                        <span class="text-xs text-slate-warm">× ${r.quantity}</span>
                        ${statusBadge(r.warrantyStatus, r.daysRemaining)}
                      </div>
                      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-warm">
                        <span>採購日：<strong class="text-matte-charcoal font-mono">${esc(r.purchaseDate)}</strong></span>
                        <span>保固：${r.warrantyMonths} 個月（至 <strong class="text-matte-charcoal font-mono">${esc(r.warrantyEndDate)}</strong>）</span>
                        ${r.serialNumber ? `<span>S/N：<code class="font-mono bg-arch-gray px-1.5 py-0.5 rounded text-matte-charcoal">${esc(r.serialNumber)}</code></span>` : ''}
                        ${r.location ? `<span>位置：${esc(r.location)}</span>` : ''}
                      </div>
                      ${r.notes ? `<p class="text-[11px] text-slate-warm pt-0.5">備註：${esc(r.notes)}</p>` : ''}
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <button type="button" data-eq-edit="${r.id}" class="px-2.5 py-1 rounded-lg border border-aluminum text-[11px] hover:bg-white">編輯</button>
                      <button type="button" data-eq-del="${r.id}" class="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 text-[11px] hover:bg-red-50">刪除</button>
                    </div>
                  </div>
                </div>
              `)
              .join('');

            return `
              <div class="rounded-2xl border border-aluminum/60 overflow-hidden bg-white">
                <div class="px-4 py-2.5 bg-arch-gray/70 border-b border-aluminum/40 flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-2 text-xs">
                    <span class="px-2 py-0.5 rounded-full bg-amber-glow/15 text-amber-glow font-medium text-[11px]">採購單</span>
                    ${heading}
                    ${g.customerPo ? `<span class="px-2 py-0.5 rounded bg-white border border-aluminum/70 text-[11px] text-matte-charcoal">客戶單號：<code class="font-mono">${esc(g.customerPo)}</code></span>` : ''}
                    ${g.invoiceNo ? `<span class="px-2 py-0.5 rounded bg-white border border-aluminum/70 text-[11px] text-matte-charcoal">發票：<code class="font-mono">${esc(g.invoiceNo)}</code></span>` : ''}
                    <span class="text-slate-warm">· ${esc(g.purchaseDate)} · 共 ${g.items.length} 種設備 / ${totalQty} 台</span>
                  </div>
                  <button type="button" data-add-to-group="${gi}" class="px-3 py-1 rounded-full bg-white border border-amber-glow/60 text-amber-glow text-[11px] font-medium hover:bg-amber-glow hover:text-white transition-colors">＋ 補登設備到此單</button>
                </div>
                ${g.orderNotes ? `<div class="px-4 py-2 bg-amber-50/60 border-b border-aluminum/30 text-[11px] text-matte-charcoal whitespace-pre-wrap"><strong class="text-amber-glow">整單備註：</strong>${esc(g.orderNotes)}</div>` : ''}
                <div class="divide-y divide-aluminum/35">${itemsHtml}</div>
              </div>
            `;
          })
          .join('');

        q('p5-eq-list').querySelectorAll('[data-add-to-group]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const g = groups[Number(btn.dataset.addToGroup)];
            if (!g) return;
            openOrderForm({
              orderNo: g.orderNo || `PO-${g.purchaseDate.replace(/-/g, '')}`,
              customerPo: g.customerPo || '',
              invoiceNo: g.invoiceNo || '',
              orderNotes: g.orderNotes || '',
              purchaseDate: g.purchaseDate,
              location: g.defaultLocation,
              warrantyMonths: g.defaultMonths,
            });
          });
        });

        q('p5-eq-list').querySelectorAll('[data-eq-edit]').forEach((btn) => {
          btn.addEventListener('click', () => openSingleEditForm(state.equipment.find((x) => x.id === Number(btn.dataset.eqEdit))));
        });
        q('p5-eq-list').querySelectorAll('[data-eq-del]').forEach((btn) => {
          btn.addEventListener('click', () => deleteEquipment(Number(btn.dataset.eqDel)));
        });
      }

      // ==================== SINGLE EDIT FORM ====================
      function openSingleEditForm(record) {
        if (!record) return;
        populateBrandSuggestions();
        state.editingEqId = record.id;
        q('p5-order-form').classList.add('hidden');
        q('p5-csv-box').classList.add('hidden');
        q('p5-eq-orderno').value = record.orderNo || '';
        q('p5-eq-cpo').value = record.customerPo || '';
        q('p5-eq-inv').value = record.invoiceNo || '';
        q('p5-eq-ordernotes').value = record.orderNotes || '';
        q('p5-eq-brand').value = record.brand || '';
        populateModelDatalist(q('p5-edit-model-list'), record.brand || '');
        q('p5-eq-model').value = record.model || '';
        q('p5-eq-qty').value = record.quantity || 1;
        q('p5-eq-sn').value = record.serialNumber || '';
        q('p5-eq-loc').value = record.location || '';
        q('p5-eq-pdate').value = record.purchaseDate || todayIso();
        const months = String(record.warrantyMonths || 24);
        const mSel = q('p5-eq-months');
        if (![...mSel.options].some((o) => o.value === months)) {
          const opt = document.createElement('option');
          opt.value = months;
          opt.textContent = `${months} 個月`;
          mSel.appendChild(opt);
        }
        mSel.value = months;
        q('p5-eq-edate').value = record.warrantyEndDate || calcEndDate(record.purchaseDate, Number(months));
        q('p5-eq-url').value = record.productUrl || '';
        q('p5-eq-notes').value = record.notes || '';
        q('p5-eq-form').classList.remove('hidden');
        q('p5-eq-model').focus();
      }

      q('p5-eq-brand').addEventListener('input', () => {
        populateModelDatalist(q('p5-edit-model-list'), q('p5-eq-brand').value);
        const autoUrl = matchProductUrl(q('p5-eq-brand').value, q('p5-eq-model').value);
        if (autoUrl) q('p5-eq-url').value = autoUrl;
      });
      q('p5-eq-model').addEventListener('input', () => {
        const autoUrl = matchProductUrl(q('p5-eq-brand').value, q('p5-eq-model').value);
        if (autoUrl) q('p5-eq-url').value = autoUrl;
      });

      const syncEditEndDate = () => {
        const ed = calcEndDate(q('p5-eq-pdate').value, q('p5-eq-months').value);
        if (ed) q('p5-eq-edate').value = ed;
      };
      q('p5-eq-pdate').addEventListener('change', syncEditEndDate);
      q('p5-eq-months').addEventListener('change', syncEditEndDate);
      q('p5-eq-cancel').addEventListener('click', () => q('p5-eq-form').classList.add('hidden'));

      q('p5-eq-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!state.editingEqId) return;
        const btn = q('p5-eq-submit');
        btn.disabled = true;
        try {
          const brand = q('p5-eq-brand').value.trim();
          const model = q('p5-eq-model').value.trim();
          const payload = {
            id: state.editingEqId,
            memberId: state.selectedId,
            orderNo: q('p5-eq-orderno').value.trim(),
            customerPo: q('p5-eq-cpo').value.trim(),
            invoiceNo: q('p5-eq-inv').value.trim().toUpperCase(),
            orderNotes: q('p5-eq-ordernotes').value.trim(),
            brand,
            model,
            quantity: Number(q('p5-eq-qty').value) || 1,
            serialNumber: q('p5-eq-sn').value.trim(),
            location: q('p5-eq-loc').value.trim(),
            purchaseDate: q('p5-eq-pdate').value,
            warrantyMonths: Number(q('p5-eq-months').value) || 24,
            warrantyEndDate: q('p5-eq-edate').value,
            productUrl: q('p5-eq-url').value.trim() || matchProductUrl(brand, model),
            notes: q('p5-eq-notes').value.trim(),
          };
          const res = await fetch('/api/admin/member-equipment', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '更新設備失敗');
          showToast('設備紀錄已更新');
          q('p5-eq-form').classList.add('hidden');
          await loadMembers(true);
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
        }
      });

      async function deleteEquipment(eqId) {
        if (!confirm('確定要刪除此筆設備保固紀錄嗎？')) return;
        try {
          const res = await fetch(`/api/admin/member-equipment?id=${eqId}`, { method: 'DELETE' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '刪除失敗');
          showToast('已刪除設備紀錄');
          await loadMembers(true);
        } catch (err) {
          showToast(err.message, 'error');
        }
      }

      // ==================== REPAIR TICKETS INBOX ====================
      async function loadTickets() {
        try {
          const res = await fetch('/api/admin/member-tickets', { cache: 'no-store' });
          const data = await res.json();
          if (!res.ok) return;
          state.tickets = Array.isArray(data.tickets) ? data.tickets : [];
          renderTicketsInbox();
        } catch {}
      }

      function renderTicketsInbox() {
        const openCount = state.tickets.filter((t) => t.status !== 'resolved').length;
        q('p5-open-tickets-count').textContent = openCount;
        q('p5-all-tickets-count').textContent = state.tickets.length;
        const container = q('p5-tickets-list');
        if (!state.tickets.length) {
          container.innerHTML = '<div class="p-6 text-center text-xs text-slate-warm">目前尚無客戶提交線上報修單。</div>';
          return;
        }
        container.innerHTML = state.tickets
          .map((t) => {
            const stBadge =
              t.status === 'resolved'
                ? '<span class="px-2 py-0.5 rounded-full text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200">✓ 已結案</span>'
                : t.status === 'in_progress'
                ? '<span class="px-2 py-0.5 rounded-full text-[11px] bg-amber-50 text-amber-800 border border-amber-300">● 處理中</span>'
                : '<span class="px-2 py-0.5 rounded-full text-[11px] bg-red-50 text-red-700 border border-red-200">● 待處理</span>';
            return `
              <div class="rounded-xl border border-aluminum/60 p-4 space-y-2.5 bg-arch-gray/25" data-ticket-card="${t.id}">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-2 text-xs">
                    <code class="font-mono font-semibold text-amber-glow">${esc(t.ticketNo)}</code>
                    <strong class="text-matte-charcoal">${esc(t.companyName)}</strong>
                    <span class="px-2 py-0.5 rounded bg-white border border-aluminum/60">${esc(t.issueType)}</span>
                    ${t.urgency === '急件' || t.urgency === 'Urgent' ? '<span class="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-semibold">急件</span>' : ''}
                    ${stBadge}
                  </div>
                  <span class="text-[11px] text-slate-warm font-mono">${esc((t.createdAt || '').slice(0, 16))} UTC</span>
                </div>
                <div class="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-warm">
                  <span>聯絡人：<strong class="text-matte-charcoal">${esc(t.contactName)}</strong></span>
                  <span>電話：<strong class="text-matte-charcoal">${esc(t.contactPhone || '—')}</strong></span>
                  ${t.contactEmail ? `<span>Email：${esc(t.contactEmail)}</span>` : ''}
                  ${t.brand || t.model ? `<span>設備：<strong class="text-matte-charcoal">${esc(t.brand)} ${esc(t.model)}</strong>${t.serialNumber ? ` (S/N: ${esc(t.serialNumber)})` : ''}</span>` : ''}
                  ${t.location ? `<span>位置：${esc(t.location)}</span>` : ''}
                  ${t.orderNo ? `<span>單號：${esc(t.orderNo)}</span>` : ''}
                  ${t.invoiceNo ? `<span>發票：${esc(t.invoiceNo)}</span>` : ''}
                </div>
                <div class="rounded-lg bg-white border border-aluminum/45 p-3 text-xs text-matte-charcoal whitespace-pre-wrap">${esc(t.description)}</div>
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end pt-1">
                  <div class="sm:col-span-3">
                    <label class="block text-[11px] text-slate-warm mb-1">處理狀態</label>
                    <select class="p5-tk-status input-base">
                      <option value="open" ${t.status === 'open' ? 'selected' : ''}>待處理</option>
                      <option value="in_progress" ${t.status === 'in_progress' ? 'selected' : ''}>處理中</option>
                      <option value="resolved" ${t.status === 'resolved' ? 'selected' : ''}>已結案</option>
                    </select>
                  </div>
                  <div class="sm:col-span-7">
                    <label class="block text-[11px] text-slate-warm mb-1">工程師回覆（客戶可見）</label>
                    <input type="text" class="p5-tk-reply input-base" value="${esc(t.adminReply || '')}" placeholder="例：已安排工程師 1/5 上午 10:00 到場檢測" />
                  </div>
                  <div class="sm:col-span-2 flex gap-1.5">
                    <button type="button" data-tk-save="${t.id}" class="flex-1 py-2 rounded-lg bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow">更新</button>
                    <button type="button" data-tk-del="${t.id}" class="px-2.5 py-2 rounded-lg border border-red-200 text-red-600 text-xs hover:bg-red-50" title="刪除">✕</button>
                  </div>
                </div>
              </div>
            `;
          })
          .join('');

        container.querySelectorAll('[data-tk-save]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = Number(btn.dataset.tkSave);
            const card = btn.closest('[data-ticket-card]');
            const status = card.querySelector('.p5-tk-status').value;
            const adminReply = card.querySelector('.p5-tk-reply').value.trim();
            btn.disabled = true;
            try {
              const res = await fetch('/api/admin/member-tickets', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, status, adminReply }),
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error || '更新失敗');
              showToast('報修單狀態與回覆已更新！');
              await loadTickets();
            } catch (err) {
              showToast(err.message, 'error');
            } finally {
              btn.disabled = false;
            }
          });
        });

        container.querySelectorAll('[data-tk-del]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            if (!confirm('確定要刪除此筆報修紀錄嗎？')) return;
            const id = Number(btn.dataset.tkDel);
            try {
              const res = await fetch(`/api/admin/member-tickets?id=${id}`, { method: 'DELETE' });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error || '刪除失敗');
              showToast('已刪除報修單');
              await loadTickets();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        });
      }

      q('p5-tickets-toggle').addEventListener('click', () => {
        q('p5-tickets-panel').classList.toggle('hidden');
      });
      q('p5-tickets-close').addEventListener('click', () => {
        q('p5-tickets-panel').classList.add('hidden');
      });

      // ==================== OTHER EVENTS ====================
      q('p5-member-search').addEventListener('input', renderMemberList);
      q('p5-refresh-btn').addEventListener('click', () => loadMembers(true));
      q('p5-retry-btn').addEventListener('click', () => loadMembers(true));

      q('p5-new-member-btn').addEventListener('click', () => {
        if (!state.dbConfigured) {
          showToast('請先依上方步驟於 Cloudflare 綁定 MEMBER_DB 資料庫', 'error');
          return;
        }
        q('p5-empty').classList.add('hidden');
        q('p5-detail').classList.add('hidden');
        q('p5-create-form').reset();
        q('p5-create-form').classList.remove('hidden');
        q('p5-c-company').focus();
      });

      q('p5-create-cancel').addEventListener('click', () => {
        q('p5-create-form').classList.add('hidden');
        if (state.selectedId) q('p5-detail').classList.remove('hidden');
        else q('p5-empty').classList.remove('hidden');
      });

      q('p5-create-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = q('p5-create-submit');
        btn.disabled = true;
        try {
          const payload = {
            companyName: q('p5-c-company').value.trim(),
            taxId: q('p5-c-tax').value.trim(),
            username: q('p5-c-user').value.trim(),
            password: q('p5-c-pass').value.trim(),
            contactName: q('p5-c-contact').value.trim(),
            contactPhone: q('p5-c-phone').value.trim(),
            contactEmail: q('p5-c-email').value.trim(),
            accountManager: q('p5-c-mgr').value.trim(),
            notes: q('p5-c-notes').value.trim(),
          };
          const res = await fetch('/api/admin/members', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '建立失敗');
          showToast(`已建立客戶帳號：${data.username}`);
          showCredsBanner(payload.companyName, data.username, data.initialPassword, false);
          state.selectedId = data.id;
          q('p5-create-form').classList.add('hidden');
          await loadMembers(true);
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
        }
      });

      q('p5-profile-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!state.selectedId) return;
        const btn = q('p5-profile-save');
        btn.disabled = true;
        try {
          const res = await fetch('/api/admin/members', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: state.selectedId,
              companyName: q('p5-e-company').value.trim(),
              taxId: q('p5-e-tax').value.trim(),
              contactName: q('p5-e-contact').value.trim(),
              contactPhone: q('p5-e-phone').value.trim(),
              contactEmail: q('p5-e-email').value.trim(),
              accountManager: q('p5-e-mgr').value.trim(),
              notes: q('p5-e-notes').value.trim(),
              isActive: q('p5-e-active').checked,
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '更新失敗');
          showToast('客戶資料已儲存');
          await loadMembers(true);
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
        }
      });

      q('p5-reset-pwd-btn').addEventListener('click', async () => {
        const m = state.members.find((x) => x.id === state.selectedId);
        if (!m) return;
        const custom = prompt(`確定要重設「${m.companyName}」（${m.username}）的密碼嗎？\n\n可直接輸入新密碼（至少 6 碼），或留空按確定由系統自動產生 10 碼強密碼：`, '');
        if (custom === null) return;
        try {
          const res = await fetch('/api/admin/members', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: m.id, resetPassword: true, newPassword: custom.trim() }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '重設密碼失敗');
          showToast('密碼已重設，舊登入工作階段已立即失效');
          showCredsBanner(m.companyName, m.username, data.newPassword, true);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      q('p5-delete-member-btn').addEventListener('click', async () => {
        const m = state.members.find((x) => x.id === state.selectedId);
        if (!m) return;
        if (!confirm(`警告：確定要永久刪除「${m.companyName}」及其全部 ${m.recordCount} 項設備保固紀錄嗎？此動作無法復原。`)) return;
        try {
          const res = await fetch(`/api/admin/members?id=${m.id}`, { method: 'DELETE' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '刪除失敗');
          showToast(`已刪除客戶「${m.companyName}」`);
          state.selectedId = null;
          await loadMembers(false);
          q('p5-detail').classList.add('hidden');
          q('p5-empty').classList.remove('hidden');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      // CSV Batch Import
      q('p5-eq-csv-toggle').addEventListener('click', () => {
        q('p5-eq-form').classList.add('hidden');
        q('p5-order-form').classList.add('hidden');
        q('p5-csv-box').classList.toggle('hidden');
      });
      q('p5-csv-cancel').addEventListener('click', () => q('p5-csv-box').classList.add('hidden'));

      q('p5-csv-template-btn').addEventListener('click', () => {
        const csv =
          '\uFEFF恩左單號,客戶採購單號,電子發票號碼,整單備註,品牌,型號,數量,序號,安裝位置,採購日期,保固月數,保固到期日,產品頁網址,單品備註\n' +
          'PO-20261231,CPO-2026-0088,AB-12345678,含現場安裝與教育訓練,Yealink,MeetingBar A40,1,YL26010001,台中總部會議室,2026-12-31,24,,product-yealink-a40.html,視訊主機\n' +
          'PO-20261231,CPO-2026-0088,AB-12345678,含現場安裝與教育訓練,Yealink,VCM36-W,2,YL26010002,台中總部會議室,2026-12-31,24,,product-yealink-vcm36-w.html,無線擴充麥克風\n' +
          'PO-20261231,CPO-2026-0088,AB-12345678,含現場安裝與教育訓練,Yealink,WPP30,1,YL26010003,台中總部會議室,2026-12-31,24,,product-yealink-wpp30.html,無線簡報器\n';
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'enzo-equipment-import-template.csv';
        a.click();
      });

      q('p5-csv-file').addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          q('p5-csv-text').value = String(reader.result || '');
          const parsed = parseCsvRows(q('p5-csv-text').value);
          q('p5-csv-preview').textContent = `已解析 ${parsed.length} 筆設備紀錄，按「確認批次匯入」寫入資料庫。`;
        };
        reader.readAsText(file, 'UTF-8');
      });

      q('p5-csv-text').addEventListener('input', () => {
        const parsed = parseCsvRows(q('p5-csv-text').value);
        q('p5-csv-preview').textContent = parsed.length
          ? `已解析 ${parsed.length} 筆設備紀錄`
          : '請貼上至少一筆有效的逗號分隔紀錄';
      });

      q('p5-csv-submit').addEventListener('click', async () => {
        if (!state.selectedId) return;
        const records = parseCsvRows(q('p5-csv-text').value);
        if (!records.length) {
          showToast('沒有解析到有效的設備資料', 'error');
          return;
        }
        const btn = q('p5-csv-submit');
        btn.disabled = true;
        try {
          const res = await fetch('/api/admin/member-equipment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ memberId: state.selectedId, records }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '批次匯入失敗');
          showToast(`成功批次匯入 ${data.inserted} 筆設備保固紀錄！`);
          q('p5-csv-text').value = '';
          q('p5-csv-file').value = '';
          q('p5-csv-box').classList.add('hidden');
          await loadMembers(true);
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
        }
      });
    },
    onActivate() {
      const root = document.getElementById('tab-members');
      if (!root) return;
      const refreshBtn = root.querySelector('#p5-refresh-btn');
      if (!state.loaded && refreshBtn) refreshBtn.click();
    },
  });
})();
