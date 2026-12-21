import {
  jsonResponse,
  verifySession,
  githubGetFile,
  githubPutFile,
  utf8ToBase64,
  base64ToUtf8,
  escapeHtml,
} from './_utils.js';

function buildProductPageHtml(p) {
  const slug = p.slug;
  const canonical = `https://enzo.com.tw/product-${slug}`;
  const title = `${p.name} — ${p.subtitle} | 恩左科技`;
  const heroImg = p.image || 'assets/brands/enzo-logo.png';
  const dmImg = p.dmImage || '';
  const brandLogo = p.brandLogo || 'assets/brands/enzo-logo.png';
  const hubUrl = p.hubUrl || 'products.html';
  const hubName = p.hubName || `${p.brandName} 品牌專館`;

  const imagesJson = dmImg
    ? [`https://enzo.com.tw/${heroImg}`, `https://enzo.com.tw/${dmImg}`]
    : [`https://enzo.com.tw/${heroImg}`];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemPage',
        name: p.name,
        description: p.description,
        url: canonical,
        inLanguage: 'zh-Hant',
        image: imagesJson,
        about: { '@type': 'Brand', name: p.brandName },
        keywords: p.categoryLabel || p.subtitle,
        publisher: {
          '@type': 'Organization',
          name: '恩左科技有限公司 Enzo Technology',
          url: 'https://enzo.com.tw/',
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首頁', item: 'https://enzo.com.tw/' },
          { '@type': 'ListItem', position: 2, name: '產品介紹', item: 'https://enzo.com.tw/products' },
          { '@type': 'ListItem', position: 3, name: p.name, item: canonical },
        ],
      },
    ],
  };

  const tagsHtml = p.tags
    .map(
      (t) =>
        `<span class="text-xs px-3 py-1 rounded-full bg-white border border-aluminum/70 text-matte-charcoal">${escapeHtml(t)}</span>`
    )
    .join('\n              ');

  const highlightsHtml = p.highlights
    .map(
      (h) => `            <div class="p-6 rounded-2xl bg-arch-gray/70 border border-aluminum/50">
              <h3 class="text-base font-medium text-matte-charcoal mb-2">${escapeHtml(h.title)}</h3>
              <p class="text-sm text-slate-warm leading-relaxed">${escapeHtml(h.body)}</p>
            </div>`
    )
    .join('\n');

  const specsHtml = p.specs
    .map(
      (s) =>
        `                <tr class="border-b border-aluminum/40"><th class="py-4 px-5 text-left text-xs font-medium text-slate-warm bg-arch-gray/60 w-1/3">${escapeHtml(s.label)}</th><td class="py-4 px-5 text-sm text-matte-charcoal">${escapeHtml(s.value)}</td></tr>`
    )
    .join('\n');

  const dmBtnHtml = dmImg
    ? `\n              <a href="#brochure" class="px-6 py-3 bg-white border border-amber-glow/60 text-amber-glow rounded-full text-sm font-medium hover:bg-amber-glow hover:text-white transition-colors">檢視產品電子型錄</a>`
    : '';

  const dmSectionHtml = dmImg
    ? `
        <div id="brochure" class="scroll-mt-28">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p class="text-xs uppercase tracking-[0.2em] text-amber-glow font-medium mb-2">Official Brochure</p>
              <h2 class="text-2xl sm:text-3xl font-medium text-matte-charcoal">產品官方電子型錄</h2>
            </div>
            <div class="flex flex-wrap gap-3">
              <a href="${escapeHtml(dmImg)}" target="_blank" rel="noopener" class="px-5 py-2.5 bg-white border border-aluminum text-matte-charcoal rounded-full text-xs font-medium hover:border-matte-charcoal transition-colors">另開高解析原圖檢視</a>
              <a href="${escapeHtml(dmImg)}" download="${escapeHtml(slug)}-DM.jpg" class="px-5 py-2.5 bg-matte-charcoal text-white rounded-full text-xs font-medium hover:bg-amber-glow transition-colors">下載產品型錄</a>
            </div>
          </div>
          <div class="rounded-3xl border border-aluminum/60 bg-arch-gray/40 p-4 sm:p-6 overflow-hidden">
            <a href="${escapeHtml(dmImg)}" target="_blank" rel="noopener" class="block">
              <img src="${escapeHtml(dmImg)}" alt="${escapeHtml(p.name)} 官方電子型錄" class="w-full max-w-4xl mx-auto h-auto rounded-2xl shadow-sm" loading="lazy" />
            </a>
          </div>
        </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="zh-Hant" class="scroll-smooth">
<head>
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-1DP50S83RT"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-1DP50S83RT');
  </script>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(p.description)}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${canonical}" />
  <meta property="og:locale" content="zh_TW" />
  <meta property="og:type" content="product" />
  <meta property="og:site_name" content="恩左科技 Enzo Technology" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(p.description)}" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:image" content="https://enzo.com.tw/${escapeHtml(heroImg)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">
  ${JSON.stringify(jsonLd, null, 2).replace(/</g, '\\u003c')}
  </script>
  <link rel="icon" type="image/png" href="assets/brands/enzo-logo.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Noto+Sans+TC:wght@300;400;500;700&display=swap" rel="stylesheet" />
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = { theme: { extend: { colors: { 'arch-gray': '#F6F6F4', 'matte-charcoal': '#1C1C1E', 'slate-warm': '#6E6E73', 'aluminum': '#C7C7CC', 'amber-glow': '#B88A5A' }, fontFamily: { sans: ['"Inter"', '"Noto Sans TC"', 'sans-serif'] }, letterSpacing: { 'logo': '0.18em' } } } };
  </script>
  <style>
    body { background-color: #FFFFFF; color: #1C1C1E; line-height: 1.7; -webkit-font-smoothing: antialiased; }
    .brand-logo-pill { background-color: #FFFFFF; border: 1px solid rgba(199, 199, 204, 0.7); }
    .product-thumb-light, .product-studio-stage { background: radial-gradient(circle at 50% 45%, #FFFFFF 0%, #EFEFEB 100%); }
    html[data-theme="dark"] .product-thumb-light, html[data-theme="dark"] .product-studio-stage { background: radial-gradient(circle at 50% 45%, #F4F4F0 0%, #E2E2DC 100%) !important; }
  </style>
  <link rel="stylesheet" href="dark-theme.css" />
  <script src="theme-toggle.js"></script>
</head>
<body class="bg-white text-matte-charcoal font-sans overflow-x-hidden flex flex-col min-h-screen">
  <header id="site-header" class="fixed top-0 left-0 right-0 z-40 bg-white/90 backdrop-blur-md border-b border-aluminum/40">
    <div class="max-w-7xl mx-auto px-6 md:px-10 h-20 flex items-center justify-between">
      <a href="index.html" class="flex items-center gap-2.5 group" aria-label="恩左科技 首頁"><img src="assets/brands/enzo-logo.png" alt="Enzo" class="h-8 md:h-9 w-auto object-contain shrink-0 transition-opacity group-hover:opacity-80" /></a>
      <nav class="hidden lg:flex items-center space-x-5 xl:space-x-7 text-sm text-slate-warm whitespace-nowrap">
        <a href="about.html" class="hover:text-matte-charcoal">關於我們</a><a href="news.html" class="hover:text-matte-charcoal">新聞中心</a>
        <div class="relative group py-2">
          <button type="button" class="inline-flex items-center gap-1 hover:text-matte-charcoal"><span>解決方案</span><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" /></svg></button>
          <div class="absolute left-0 top-full pt-2 w-60 opacity-0 invisible translate-y-2 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-200 z-50"><div class="bg-white/95 backdrop-blur-md border border-aluminum/50 rounded-2xl shadow-lg py-2 overflow-hidden"><a href="video-conferencing-solution.html" class="block px-5 py-3 text-sm text-slate-warm hover:text-matte-charcoal hover:bg-arch-gray">視訊會議規劃設計</a><a href="mtr-solution.html" class="block px-5 py-3 text-sm text-slate-warm hover:text-matte-charcoal hover:bg-arch-gray">MTR視訊會議解決方案</a><a href="display-projection-solution.html" class="block px-5 py-3 text-sm text-slate-warm hover:text-matte-charcoal hover:bg-arch-gray">商用顯示器投影機</a><a href="led-wall-solution.html" class="block px-5 py-3 text-sm text-slate-warm hover:text-matte-charcoal hover:bg-arch-gray">LED電視牆</a><a href="wifi-solution.html" class="block px-5 py-3 text-sm text-slate-warm hover:text-matte-charcoal hover:bg-arch-gray">無線網路規劃</a><a href="ippbx-solution.html" class="block px-5 py-3 text-sm text-slate-warm hover:text-matte-charcoal hover:bg-arch-gray">IPPBX解決方案</a><a href="erp-solution.html" class="block px-5 py-3 text-sm text-slate-warm hover:text-matte-charcoal hover:bg-arch-gray">ERP解決方案</a></div></div>
        </div>
        <a href="products.html" aria-current="page" class="text-matte-charcoal font-medium relative py-1 after:content-[''] after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1.5px] after:bg-amber-glow">產品介紹</a>
        <a href="showcase.html" class="hover:text-matte-charcoal">成功案例</a>
        <a href="support.html" class="hover:text-matte-charcoal">技術支援</a>
        <a href="contact.html" class="hover:text-matte-charcoal">聯絡我們</a>
        <a href="contact.html" class="ml-2 px-5 py-2.5 bg-matte-charcoal text-white rounded-full text-xs font-medium">線上諮詢</a>
      </nav>
      <button id="mobile-menu-btn" type="button" class="lg:hidden p-2 rounded-lg text-matte-charcoal" aria-label="開啟選單"><svg id="menu-icon-open" class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M4 12h16M4 17h16" /></svg><svg id="menu-icon-close" class="w-6 h-6 hidden" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg></button>
    </div>
    <div id="mobile-menu" class="lg:hidden hidden bg-white border-b border-aluminum/40 px-6 pb-6 pt-2">
      <nav class="flex flex-col space-y-4 text-sm text-slate-warm"><a href="about.html" class="mobile-link py-1.5">關於我們</a><a href="news.html" class="mobile-link py-1.5">新聞中心</a><a href="products.html" class="mobile-link py-1.5 text-matte-charcoal font-medium">產品介紹</a><a href="showcase.html" class="mobile-link py-1.5">成功案例</a><a href="support.html" class="mobile-link py-1.5">技術支援</a><a href="contact.html" class="mobile-link py-1.5">聯絡我們</a></nav>
    </div>
  </header>

  <main class="flex-grow pt-20">
    <section class="bg-arch-gray border-b border-aluminum/40 py-10 sm:py-16">
      <div class="max-w-7xl mx-auto px-6 md:px-10">
        <nav aria-label="麵包屑導覽" class="flex flex-wrap items-center gap-2 text-xs text-slate-warm mb-8">
          <a href="index.html" class="hover:text-matte-charcoal">首頁</a><span class="opacity-50">/</span>
          <a href="products.html" class="hover:text-matte-charcoal">產品介紹</a><span class="opacity-50">/</span>
          <a href="${escapeHtml(hubUrl)}" class="hover:text-matte-charcoal">${escapeHtml(hubName)}</a><span class="opacity-50">/</span>
          <span class="text-matte-charcoal font-medium">${escapeHtml(p.name)}</span>
        </nav>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div class="lg:col-span-6 space-y-5">
            <div class="flex flex-wrap items-center gap-2.5">
              <div class="brand-logo-pill inline-flex items-center justify-center h-9 px-3.5 rounded-xl">
                <img src="${escapeHtml(brandLogo)}" alt="${escapeHtml(p.brandName)} Logo" class="h-5 w-auto object-contain" />
              </div>
              <span class="text-xs px-3 py-1 rounded-full bg-white border border-aluminum/60 text-amber-glow font-medium">${escapeHtml(p.categoryLabel || '企業解決方案')}</span>
              ${p.roomLabel ? `<span class="text-xs px-3 py-1 rounded-full bg-white border border-aluminum/60 text-slate-warm">${escapeHtml(p.roomLabel)}</span>` : ''}
            </div>
            <h1 class="text-3xl sm:text-4xl font-medium tracking-tight text-matte-charcoal leading-tight">${escapeHtml(p.name)}</h1>
            <p class="text-base text-amber-glow font-medium">${escapeHtml(p.subtitle)}</p>
            <p class="text-sm sm:text-[15px] text-slate-warm leading-relaxed">${escapeHtml(p.description)}</p>
            ${tagsHtml ? `<div class="flex flex-wrap gap-2 pt-1">\n              ${tagsHtml}\n            </div>` : ''}
            <div class="flex flex-wrap gap-3 pt-4">
              <a href="contact.html?brand=${encodeURIComponent(p.brandName)}&amp;item=${encodeURIComponent(p.name)}" class="px-7 py-3 bg-matte-charcoal text-white rounded-full text-sm font-medium hover:bg-amber-glow transition-colors">預約規劃與專案報價</a>${dmBtnHtml}
              <a href="${escapeHtml(hubUrl)}" class="px-6 py-3 bg-white border border-aluminum text-matte-charcoal rounded-full text-sm font-medium hover:border-matte-charcoal transition-colors">返回 ${escapeHtml(hubName)}</a>
            </div>
          </div>

          <div class="lg:col-span-6">
            <div class="product-studio-stage rounded-3xl border border-aluminum/50 p-8 sm:p-12 flex items-center justify-center min-h-[300px] sm:min-h-[380px]">
              <img src="${escapeHtml(heroImg)}" alt="${escapeHtml(p.name)}" class="max-h-[320px] w-auto object-contain rounded-xl mix-blend-multiply" />
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="py-14 sm:py-20">
      <div class="max-w-7xl mx-auto px-6 md:px-10 space-y-16">
        ${highlightsHtml ? `<div>
          <p class="text-xs uppercase tracking-[0.2em] text-amber-glow font-medium mb-2">Key Highlights</p>
          <h2 class="text-2xl sm:text-3xl font-medium text-matte-charcoal mb-8">核心規格與應用優勢</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
${highlightsHtml}
          </div>
        </div>` : ''}

        ${specsHtml ? `<div>
          <p class="text-xs uppercase tracking-[0.2em] text-amber-glow font-medium mb-2">Technical Specifications</p>
          <h2 class="text-2xl sm:text-3xl font-medium text-matte-charcoal mb-6">主要技術規格總覽</h2>
          <div class="rounded-2xl border border-aluminum/60 overflow-hidden bg-white">
            <table class="w-full border-collapse">
              <tbody>
${specsHtml}
              </tbody>
            </table>
          </div>
        </div>` : ''}${dmSectionHtml}
      </div>
    </section>
  </main>

  <footer class="bg-matte-charcoal text-white py-14 border-t border-white/10">
    <div class="max-w-7xl mx-auto px-6 md:px-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
      <div>
        <a href="index.html" class="inline-flex items-center" aria-label="恩左科技 首頁"><img src="assets/brands/enzo-logo.png" alt="Enzo" class="h-7 w-auto object-contain shrink-0" /></a>
        <p class="text-xs text-white/50 mt-2">恩左科技有限公司 &bull; 視訊會議與空間聲學系統整合專家</p>
      </div>
      <div class="flex flex-wrap gap-5 text-xs text-white/60">
        <a href="products.html" class="hover:text-white">產品介紹</a>
        <a href="yealink.html" class="hover:text-white">Yealink</a>
        <a href="poly.html" class="hover:text-white">Poly</a>
        <a href="cisco.html" class="hover:text-white">Cisco</a>
        <a href="logitech.html" class="hover:text-white">Logitech</a>
        <a href="jabra.html" class="hover:text-white">Jabra</a>
        <a href="contact.html" class="hover:text-white">聯絡我們</a>
      </div>
    </div>
  </footer>
  <script>
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    const menuIconOpen = document.getElementById('menu-icon-open');
    const menuIconClose = document.getElementById('menu-icon-close');
    if (mobileMenuBtn) {
      mobileMenuBtn.addEventListener('click', () => {
        const hidden = mobileMenu.classList.toggle('hidden');
        menuIconOpen.classList.toggle('hidden', !hidden);
        menuIconClose.classList.toggle('hidden', hidden);
      });
    }
  </script>
</body>
</html>
`;
}

export async function onRequestPost({ request, env }) {
  if (!(await verifySession(request, env))) {
    return jsonResponse({ error: '尚未登入或登入已逾時' }, 401);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '無效的 JSON 格式' }, 400);
  }

  const rawSlug = String(body?.slug || '')
    .trim()
    .toLowerCase()
    .replace(/^product-/, '')
    .replace(/\.html$/, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!/^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/.test(rawSlug)) {
    return jsonResponse({ error: '網址代稱（slug）需為 3–80 字元的小寫英數字與連字號，例如 yealink-cp50' }, 400);
  }

  const name = String(body?.name || '').trim();
  const brandName = String(body?.brandName || '').trim();
  const subtitle = String(body?.subtitle || '').trim();
  const description = String(body?.description || '').trim();
  if (!name || !brandName || !subtitle || !description) {
    return jsonResponse({ error: '請填寫完整的產品名稱、品牌名稱、副標題與產品簡介' }, 400);
  }

  const tags = Array.isArray(body?.tags)
    ? body.tags.map((t) => String(t || '').trim()).filter(Boolean)
    : String(body?.tags || '')
        .split(/[,，、]/)
        .map((t) => t.trim())
        .filter(Boolean);

  const highlights = Array.isArray(body?.highlights)
    ? body.highlights
        .map((h) => ({ title: String(h?.title || '').trim(), body: String(h?.body || '').trim() }))
        .filter((h) => h.title && h.body)
    : [];

  const specs = Array.isArray(body?.specs)
    ? body.specs
        .map((s) => ({ label: String(s?.label || '').trim(), value: String(s?.value || '').trim() }))
        .filter((s) => s.label && s.value)
    : [];

  const filename = `product-${rawSlug}.html`;
  const html = buildProductPageHtml({
    slug: rawSlug,
    name,
    brandName,
    brandLogo: String(body?.brandLogo || 'assets/brands/enzo-logo.png').trim(),
    categoryLabel: String(body?.categoryLabel || '企業視訊與協作').trim(),
    roomLabel: String(body?.roomLabel || '').trim(),
    subtitle,
    description,
    image: String(body?.image || 'assets/brands/enzo-logo.png').trim(),
    dmImage: String(body?.dmImage || '').trim(),
    hubUrl: String(body?.hubUrl || 'products.html').trim(),
    hubName: String(body?.hubName || `${brandName} 品牌專館`).trim(),
    tags,
    highlights,
    specs,
  });

  try {
    const existing = await githubGetFile(env, filename);
    const pageRes = await githubPutFile(
      env,
      filename,
      utf8ToBase64(html),
      `feat(admin): ${existing ? 'update' : 'create'} standalone product page ${filename}`,
      existing?.sha
    );

    // Optionally add to sitemap.xml if not already listed
    let sitemapUpdated = false;
    if (body?.addToSitemap !== false) {
      const smFile = await githubGetFile(env, 'sitemap.xml');
      if (smFile) {
        const smText = base64ToUtf8(smFile.content);
        const locUrl = `https://enzo.com.tw/product-${rawSlug}`;
        if (!smText.includes(`<loc>${locUrl}</loc>`)) {
          const today = new Date().toISOString().slice(0, 10);
          const entry = `  <url>\n    <loc>${locUrl}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>\n</urlset>`;
          const newSm = smText.replace('</urlset>', entry);
          await githubPutFile(
            env,
            'sitemap.xml',
            utf8ToBase64(newSm),
            `chore(admin): add ${locUrl} to sitemap.xml`,
            smFile.sha
          );
          sitemapUpdated = true;
        }
      }
    }

    return jsonResponse({
      ok: true,
      filename,
      url: `https://enzo.com.tw/product-${rawSlug}`,
      sitemapUpdated,
      commitSha: pageRes?.commit?.sha || '',
    });
  } catch (err) {
    return jsonResponse({ error: err.message || '建立獨立產品頁失敗' }, 500);
  }
}
