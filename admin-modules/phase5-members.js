// Enzo Admin Phase 5 — Enterprise Client Accounts & Equipment Warranty Management (Cloudflare D1)
(() => {
  const Admin = window.EnzoAdmin;
  if (!Admin) return;
  const { showToast, escapeAttr, registerTab, isLocalMode } = Admin;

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
    // Skip header line if first column looks like a header label
    const first = (rows[0][0] || '').toLowerCase();
    const startIdx = (first === 'brand' || first === '品牌' || first === '設備品牌') ? 1 : 0;

    const records = [];
    for (let i = startIdx; i < rows.length; i++) {
      const r = rows[i];
      if (r.length < 2 || (!r[0] && !r[1])) continue;
      const purchaseDate = (r[5] || todayIso()).replace(/\//g, '-');
      const warrantyMonths = Number(r[6]) || 12;
      const warrantyEndDate = (r[7] || '').replace(/\//g, '-') || calcEndDate(purchaseDate, warrantyMonths);
      records.push({
        brand: r[0] || '',
        model: r[1] || '',
        quantity: Math.max(1, Number(r[2]) || 1),
        serialNumber: r[3] || '',
        location: r[4] || '',
        purchaseDate,
        warrantyMonths,
        warrantyEndDate,
        productUrl: r[8] || '',
        notes: r[9] || '',
      });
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
    selectedId: null,
    equipment: [],
    editingEqId: null,
    lastIssuedCreds: null, // { companyName, username, password }
  };

  registerTab({
    id: 'members',
    label: '客戶保固管理',
    mount(root) {
      root.innerHTML = `
        <div class="space-y-5">
          <!-- D1 Setup Notice Banner (hidden when MEMBER_DB is bound) -->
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
              <p class="text-xs text-slate-warm mt-0.5">在此建立已採購客戶專屬帳密並維護設備保固紀錄，客戶登入 <a href="member.html" target="_blank" rel="noopener" class="text-amber-glow underline font-medium">/member</a> 即可即時查詢自家設備與保固期限。</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <a href="member.html" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-full border border-aluminum text-xs text-slate-warm hover:text-matte-charcoal">開啟客戶前台 /member &nearr;</a>
              <button id="p5-refresh-btn" type="button" class="px-3.5 py-2 rounded-full border border-aluminum text-xs text-slate-warm hover:text-matte-charcoal">重新整理</button>
              <button id="p5-new-member-btn" type="button" class="px-4 py-2 rounded-full bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow transition-colors">＋ 新增客戶帳號</button>
            </div>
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
                <input id="p5-member-search" type="search" placeholder="搜尋公司名稱、帳號、統編、聯絡人..." class="input-base text-xs" />
              </div>
              <div id="p5-member-list" class="divide-y divide-aluminum/30 max-h-[72vh] overflow-y-auto">
                <div class="p-6 text-center text-xs text-slate-warm">載入中...</div>
              </div>
            </aside>

            <!-- Right Panel: Create Form OR Selected Member + Equipment -->
            <section class="lg:col-span-8 space-y-5">
              <!-- Welcome Credentials Copy Banner (shown after create / password reset) -->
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
                    <input id="p5-c-company" type="text" required placeholder="例：英達科技有限公司" class="input-base text-xs" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">統一編號</label>
                    <input id="p5-c-tax" type="text" placeholder="例：83440172" class="input-base text-xs font-mono" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">登入帳號（英數字或 Email） <span class="text-red-500">*</span></label>
                    <input id="p5-c-user" type="text" required placeholder="例：alatech 或 it@company.com" class="input-base text-xs font-mono" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">初始密碼（留空自動產生 10 碼強密碼）</label>
                    <input id="p5-c-pass" type="text" placeholder="留空將自動產生安全密碼" class="input-base text-xs font-mono" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">客戶聯絡人</label>
                    <input id="p5-c-contact" type="text" placeholder="例：林經理" class="input-base text-xs" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">聯絡電話</label>
                    <input id="p5-c-phone" type="text" placeholder="例：02-27202377" class="input-base text-xs" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">聯絡 Email</label>
                    <input id="p5-c-email" type="email" placeholder="name@company.com" class="input-base text-xs" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium mb-1">恩左負責業務／工程師</label>
                    <input id="p5-c-mgr" type="text" placeholder="例：Chris Lin" class="input-base text-xs" />
                  </div>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">內部備註（僅管理員可見）</label>
                  <input id="p5-c-notes" type="text" placeholder="例：VIP 企業合約客戶、含年度巡檢" class="input-base text-xs" />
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
                        <input id="p5-e-company" type="text" required class="input-base text-xs" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">統一編號</label>
                        <input id="p5-e-tax" type="text" class="input-base text-xs font-mono" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">聯絡人</label>
                        <input id="p5-e-contact" type="text" class="input-base text-xs" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">聯絡電話</label>
                        <input id="p5-e-phone" type="text" class="input-base text-xs" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">聯絡 Email</label>
                        <input id="p5-e-email" type="email" class="input-base text-xs" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">負責業務／工程師</label>
                        <input id="p5-e-mgr" type="text" class="input-base text-xs" />
                      </div>
                      <div class="sm:col-span-2">
                        <label class="block text-xs font-medium mb-1">內部備註</label>
                        <input id="p5-e-notes" type="text" class="input-base text-xs" />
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

                <!-- Equipment & Warranty Card -->
                <div class="bg-white rounded-2xl border border-aluminum/60 p-6 space-y-4">
                  <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-aluminum/40">
                    <div>
                      <h3 class="text-base font-semibold text-matte-charcoal">採購設備與保固紀錄（<span id="p5-eq-count">0</span> 筆）</h3>
                      <p class="text-[11px] text-slate-warm mt-0.5">系統會依「採購日期＋保固月數」自動計算到期日與剩餘天數。</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <button id="p5-eq-csv-toggle" type="button" class="px-3 py-1.5 rounded-full border border-aluminum text-xs text-slate-warm hover:text-matte-charcoal">📥 CSV 批次匯入</button>
                      <button id="p5-eq-add-toggle" type="button" class="px-3.5 py-1.5 rounded-full bg-amber-glow text-white text-xs font-medium hover:opacity-90">＋ 新增設備紀錄</button>
                    </div>
                  </div>

                  <!-- CSV Batch Import Drawer -->
                  <div id="p5-csv-box" class="hidden rounded-xl border border-aluminum/60 bg-arch-gray/50 p-4 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="text-xs font-semibold text-matte-charcoal">CSV 批次匯入設備紀錄</span>
                      <button id="p5-csv-template-btn" type="button" class="text-[11px] text-amber-glow underline font-medium">下載 CSV 範本檔</button>
                    </div>
                    <p class="text-[11px] text-slate-warm leading-relaxed">
                      欄位順序：<code class="bg-white px-1 rounded">品牌,型號,數量,序號,安裝位置,採購日期(YYYY-MM-DD),保固月數,保固到期日(可留空),產品頁網址(可留空),備註</code>
                    </p>
                    <div class="flex flex-wrap items-center gap-2">
                      <input id="p5-csv-file" type="file" accept=".csv,text/csv" class="text-xs" />
                    </div>
                    <textarea id="p5-csv-text" rows="5" placeholder="Yealink,MeetingBar A40,2,YL2026A40001,台北總部 12F 大會議室,2026-03-15,24,,product-yealink-a40.html,含 VCM36-W 與 WPP30" class="input-base text-xs font-mono"></textarea>
                    <div class="flex items-center justify-between gap-2">
                      <span id="p5-csv-preview" class="text-[11px] text-slate-warm">可上傳 CSV 檔或直接貼上 Excel 逗號分隔資料</span>
                      <div class="flex gap-2">
                        <button id="p5-csv-cancel" type="button" class="px-3 py-1.5 rounded-lg border border-aluminum text-xs">收合</button>
                        <button id="p5-csv-submit" type="button" class="px-4 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800">確認批次匯入</button>
                      </div>
                    </div>
                  </div>

                  <!-- Single Add / Edit Equipment Form -->
                  <form id="p5-eq-form" class="hidden rounded-xl border border-amber-glow/40 bg-arch-gray/40 p-4 space-y-3">
                    <div class="flex items-center justify-between">
                      <span id="p5-eq-form-title" class="text-xs font-semibold text-matte-charcoal">新增單筆設備紀錄</span>
                      <button id="p5-eq-cancel" type="button" class="text-xs text-slate-warm hover:text-matte-charcoal">取消</button>
                    </div>
                    <datalist id="p5-brand-suggestions">
                      <option value="Yealink"></option>
                      <option value="Poly"></option>
                      <option value="AVer"></option>
                      <option value="Logitech"></option>
                      <option value="Samsung"></option>
                      <option value="LG"></option>
                      <option value="BenQ"></option>
                      <option value="Epson"></option>
                      <option value="Jabra"></option>
                      <option value="EPOS"></option>
                      <option value="Crestron"></option>
                      <option value="Cisco"></option>
                      <option value="MAXHUB"></option>
                      <option value="QSC"></option>
                      <option value="Shure"></option>
                      <option value="Yeastar"></option>
                    </datalist>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label class="block text-xs font-medium mb-1">品牌 <span class="text-red-500">*</span></label>
                        <input id="p5-eq-brand" type="text" list="p5-brand-suggestions" required placeholder="例：Yealink" class="input-base text-xs" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">設備型號 <span class="text-red-500">*</span></label>
                        <input id="p5-eq-model" type="text" required placeholder="例：MeetingBar A40" class="input-base text-xs" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">數量</label>
                        <input id="p5-eq-qty" type="number" min="1" max="9999" value="1" class="input-base text-xs" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">設備序號（S/N）</label>
                        <input id="p5-eq-sn" type="text" placeholder="例：YL260300188" class="input-base text-xs font-mono" />
                      </div>
                      <div class="sm:col-span-2">
                        <label class="block text-xs font-medium mb-1">安裝位置／會議室名稱</label>
                        <input id="p5-eq-loc" type="text" placeholder="例：台北總部 12F 董事會會議室" class="input-base text-xs" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">採購／交機日期 <span class="text-red-500">*</span></label>
                        <input id="p5-eq-pdate" type="date" required class="input-base text-xs" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">保固期（月）</label>
                        <select id="p5-eq-months" class="input-base text-xs">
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
                        <input id="p5-eq-edate" type="date" required class="input-base text-xs" />
                      </div>
                      <div>
                        <label class="block text-xs font-medium mb-1">官網產品頁路徑（選填）</label>
                        <input id="p5-eq-url" type="text" placeholder="例：product-yealink-a40.html" class="input-base text-xs font-mono" />
                      </div>
                      <div class="sm:col-span-2">
                        <label class="block text-xs font-medium mb-1">保固條款／備註（客戶可見）</label>
                        <input id="p5-eq-notes" type="text" placeholder="例：原廠兩年保固，含 WPP30 無線簡報器與現場安裝驗收" class="input-base text-xs" />
                      </div>
                    </div>
                    <div class="flex justify-end gap-2 pt-1">
                      <button type="submit" id="p5-eq-submit" class="px-4 py-2 rounded-full bg-matte-charcoal text-white text-xs font-medium hover:bg-amber-glow transition-colors">儲存設備紀錄</button>
                    </div>
                  </form>

                  <!-- Equipment List -->
                  <div id="p5-eq-list" class="space-y-2.5"></div>
                </div>
              </div>
            </section>
          </div>
        </div>
      `;

      const q = (id) => root.querySelector(`#${id}`);

      function showCredsBanner(companyName, username, password, isReset = false) {
        const portalUrl = `${location.origin}/member`;
        const msg =
          `【恩左科技｜企業客戶採購與保固查詢系統開通通知】\n` +
          `貴司名稱：${companyName}\n` +
          `專屬查詢網址：${portalUrl}\n` +
          `登入帳號：${username}\n` +
          `${isReset ? '新設密碼' : '初始密碼'}：${password}\n\n` +
          `登入後可隨時查詢貴司歷年採購設備明細、序號、安裝位置與保固到期日，亦可於頁面上方自行修改密碼。如有報修或擴充需求，歡迎隨時聯繫恩左科技（02-27202377 / LINE: linchris）。`;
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
                  <span class="shrink-0">${m.recordCount} 筆 / ${m.unitCount} 台${m.expiringCount > 0 ? ` · <strong class="text-amber-700">${m.expiringCount} 即將到期</strong>` : ''}</span>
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

      function renderEquipmentList() {
        q('p5-eq-count').textContent = state.equipment.length;
        if (!state.equipment.length) {
          q('p5-eq-list').innerHTML = `
            <div class="rounded-xl border border-dashed border-aluminum/80 p-8 text-center text-xs text-slate-warm">
              此客戶尚無採購設備紀錄。請點右上方「＋ 新增設備紀錄」或「📥 CSV 批次匯入」。
            </div>`;
          return;
        }
        q('p5-eq-list').innerHTML = state.equipment
          .map((r) => `
            <div class="rounded-xl border border-aluminum/60 p-4 hover:border-matte-charcoal/40 transition-colors">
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
                    <span>保固期：${r.warrantyMonths} 個月</span>
                    <span>保固到期：<strong class="text-matte-charcoal font-mono">${esc(r.warrantyEndDate)}</strong></span>
                    ${r.serialNumber ? `<span>S/N：<code class="font-mono bg-arch-gray px-1.5 py-0.5 rounded text-matte-charcoal">${esc(r.serialNumber)}</code></span>` : ''}
                    ${r.location ? `<span>位置：${esc(r.location)}</span>` : ''}
                  </div>
                  ${r.notes ? `<p class="text-[11px] text-slate-warm pt-0.5">備註：${esc(r.notes)}</p>` : ''}
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button type="button" data-eq-edit="${r.id}" class="px-2.5 py-1 rounded-lg border border-aluminum text-[11px] hover:bg-arch-gray">編輯</button>
                  <button type="button" data-eq-dup="${r.id}" class="px-2.5 py-1 rounded-lg border border-aluminum text-[11px] hover:bg-arch-gray">複製新增</button>
                  <button type="button" data-eq-del="${r.id}" class="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 text-[11px] hover:bg-red-50">刪除</button>
                </div>
              </div>
            </div>
          `)
          .join('');

        q('p5-eq-list').querySelectorAll('[data-eq-edit]').forEach((btn) => {
          btn.addEventListener('click', () => openEqForm(state.equipment.find((x) => x.id === Number(btn.dataset.eqEdit)), false));
        });
        q('p5-eq-list').querySelectorAll('[data-eq-dup]').forEach((btn) => {
          btn.addEventListener('click', () => openEqForm(state.equipment.find((x) => x.id === Number(btn.dataset.eqDup)), true));
        });
        q('p5-eq-list').querySelectorAll('[data-eq-del]').forEach((btn) => {
          btn.addEventListener('click', () => deleteEquipment(Number(btn.dataset.eqDel)));
        });
      }

      function openEqForm(record = null, isDuplicate = false) {
        state.editingEqId = record && !isDuplicate ? record.id : null;
        q('p5-eq-form-title').textContent = state.editingEqId ? '編輯設備與保固紀錄' : isDuplicate ? '複製並新增設備紀錄' : '新增單筆設備紀錄';
        const pDate = record?.purchaseDate || todayIso();
        const months = String(record?.warrantyMonths || 24);
        q('p5-eq-brand').value = record?.brand || '';
        q('p5-eq-model').value = record?.model || '';
        q('p5-eq-qty').value = record?.quantity || 1;
        q('p5-eq-sn').value = isDuplicate ? '' : (record?.serialNumber || '');
        q('p5-eq-loc').value = record?.location || '';
        q('p5-eq-pdate').value = pDate;
        const mSel = q('p5-eq-months');
        if ([...mSel.options].some((o) => o.value === months)) {
          mSel.value = months;
        } else {
          const opt = document.createElement('option');
          opt.value = months;
          opt.textContent = `${months} 個月`;
          mSel.appendChild(opt);
          mSel.value = months;
        }
        q('p5-eq-edate').value = record?.warrantyEndDate || calcEndDate(pDate, Number(months));
        q('p5-eq-url').value = record?.productUrl || '';
        q('p5-eq-notes').value = record?.notes || '';
        q('p5-csv-box').classList.add('hidden');
        q('p5-eq-form').classList.remove('hidden');
        q('p5-eq-brand').focus();
      }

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

      // Wire events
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
        if (!confirm(`警告：確定要永久刪除「${m.companyName}」及其全部 ${m.recordCount} 筆設備保固紀錄嗎？此動作無法復原。`)) return;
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

      // Auto-recompute warranty end date when purchase date or months change
      const syncEndDate = () => {
        const ed = calcEndDate(q('p5-eq-pdate').value, q('p5-eq-months').value);
        if (ed) q('p5-eq-edate').value = ed;
      };
      q('p5-eq-pdate').addEventListener('change', syncEndDate);
      q('p5-eq-months').addEventListener('change', syncEndDate);

      q('p5-eq-add-toggle').addEventListener('click', () => openEqForm(null, false));
      q('p5-eq-cancel').addEventListener('click', () => q('p5-eq-form').classList.add('hidden'));

      q('p5-eq-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!state.selectedId) return;
        const btn = q('p5-eq-submit');
        btn.disabled = true;
        try {
          const payload = {
            id: state.editingEqId || undefined,
            memberId: state.selectedId,
            brand: q('p5-eq-brand').value.trim(),
            model: q('p5-eq-model').value.trim(),
            quantity: Number(q('p5-eq-qty').value) || 1,
            serialNumber: q('p5-eq-sn').value.trim(),
            location: q('p5-eq-loc').value.trim(),
            purchaseDate: q('p5-eq-pdate').value,
            warrantyMonths: Number(q('p5-eq-months').value) || 12,
            warrantyEndDate: q('p5-eq-edate').value,
            productUrl: q('p5-eq-url').value.trim(),
            notes: q('p5-eq-notes').value.trim(),
          };
          const res = await fetch('/api/admin/member-equipment', {
            method: state.editingEqId ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '儲存設備失敗');
          showToast(state.editingEqId ? '設備紀錄已更新' : '設備紀錄已新增');
          q('p5-eq-form').classList.add('hidden');
          await loadMembers(true);
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
        }
      });

      // CSV Batch Import
      q('p5-eq-csv-toggle').addEventListener('click', () => {
        q('p5-eq-form').classList.add('hidden');
        q('p5-csv-box').classList.toggle('hidden');
      });
      q('p5-csv-cancel').addEventListener('click', () => q('p5-csv-box').classList.add('hidden'));

      q('p5-csv-template-btn').addEventListener('click', () => {
        const csv =
          '\uFEFF品牌,型號,數量,序號,安裝位置,採購日期,保固月數,保固到期日,產品頁網址,備註\n' +
          'Yealink,MeetingBar A40,1,YL26010001,台北總部 12F 大會議室,2026-03-15,24,,product-yealink-a40.html,含 VCM36-W 與 WPP30 無線簡報器\n' +
          'Yealink,RoomPanel E2,1,YL26010002,台北總部 12F 門口,2026-03-15,24,,product-yealink-roompanel-e2.html,會議室預約面板\n';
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
