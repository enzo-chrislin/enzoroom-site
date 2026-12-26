// Enzo Technology — Day / Night Mode + Bilingual (zh-Hant / EN) Navigation Controller
// Persists visitor theme preference across all pages via localStorage.
// Default theme: "dark" (eye-friendly night mode tailored for IT professionals).
(function () {
  const STORAGE_KEY = 'enzo-theme';
  const IS_EN = /(?:^|\/)en(?:\/|$)/i.test(window.location.pathname || '');

  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch (e) {}
    return 'dark';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {}
    updateToggleButtons(theme);
  }

  // Apply immediately in <head> to prevent theme flash
  const initialTheme = getSavedTheme();
  document.documentElement.setAttribute('data-theme', initialTheme);

  const SUN_ICON =
    '<svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="4.2"></circle>' +
    '<path stroke-linecap="round" d="M12 2.5v2.2M12 19.3v2.2M4.7 4.7l1.6 1.6M17.7 17.7l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.7 19.3l1.6-1.6M17.7 6.3l1.6-1.6"></path>' +
    '</svg>';

  const MOON_ICON =
    '<svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path stroke-linecap="round" stroke-linejoin="round" d="M21 12.8A8.5 8.5 0 1111.2 3a6.8 6.8 0 009.8 9.8z"></path>' +
    '</svg>';

  const GLOBE_ICON =
    '<svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="9"></circle>' +
    '<path stroke-linecap="round" stroke-linejoin="round" d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"></path>' +
    '</svg>';

  function getAlternateLangUrl() {
    const path = window.location.pathname || '/';
    const search = window.location.search || '';
    const hash = window.location.hash || '';
    if (window.location.protocol === 'file:') {
      const file = path.split('/').pop() || 'index.html';
      return (IS_EN ? '../' + file : 'en/' + file) + search + hash;
    }
    if (IS_EN) {
      const stripped = path.replace(/^\/en(?=\/|$)/i, '') || '/';
      return stripped + search + hash;
    }
    if (path === '/' || /^\/index(?:\.html)?$/i.test(path)) {
      return '/en/' + search + hash;
    }
    return '/en' + (path.startsWith('/') ? path : '/' + path) + search + hash;
  }

  function createLangSwitcher(isCompact) {
    const link = document.createElement('a');
    link.href = getAlternateLangUrl();
    link.className = 'lang-switch-btn' + (isCompact ? ' lg:hidden' : '');
    link.setAttribute('data-lang-switch', isCompact ? 'mobile' : 'desktop');
    link.setAttribute('hreflang', IS_EN ? 'zh-Hant' : 'en');
    link.setAttribute('aria-label', IS_EN ? '切換至繁體中文版' : 'Switch to English version');
    link.setAttribute('title', IS_EN ? '切換至繁體中文版' : 'Switch to English');
    link.innerHTML = GLOBE_ICON + '<span>' + (IS_EN ? '繁中' : 'EN') + '</span>';
    return link;
  }

  function createToggleButton(isCompact) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-toggle-btn' + (isCompact ? ' lg:hidden' : '');
    btn.setAttribute('data-theme-toggle', isCompact ? 'mobile' : 'desktop');
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
    return btn;
  }

  function updateToggleButtons(theme) {
    const isDark = theme === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      const isCompact = btn.getAttribute('data-theme-toggle') === 'mobile';
      const aria = IS_EN
        ? (isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode')
        : (isDark ? '切換為白天模式' : '切換為護眼模式');
      btn.setAttribute('aria-label', aria);
      btn.setAttribute('title', aria);
      btn.setAttribute('aria-pressed', String(isDark));
      if (IS_EN) {
        btn.innerHTML = (isDark ? SUN_ICON : MOON_ICON) + '<span>' + (isDark ? 'Light' : 'Dark') + '</span>';
      } else if (isCompact) {
        btn.innerHTML = (isDark ? SUN_ICON : MOON_ICON) + '<span>' + (isDark ? '白天' : '護眼') + '</span>';
      } else {
        btn.innerHTML = (isDark ? SUN_ICON : MOON_ICON) + '<span>' + (isDark ? '白天模式' : '護眼模式') + '</span>';
      }
    });
  }

  const DEFAULT_PARTNER_CONFIG = IS_EN
    ? {
        label: 'Partners',
        heading: 'Strategic & Partner Links',
        pageUrl: 'partners.html',
        pageLabel: 'View All Strategic Partners',
        links: [
          {
            name: 'ERPKing System Integration',
            url: 'https://www.erpking.com.tw/',
            description: 'Enterprise ERP & Digital Transformation Partner',
            category: 'IT & ERP Integration'
          },
          {
            name: 'SGC International Enterprise',
            url: 'https://sgc-system.com.tw/',
            description: 'LED Displays & Commercial AV Engineering Partner',
            category: 'AV & LED Engineering'
          },
          {
            name: 'Fuzhan Energy-Saving Tech (Shanghai)',
            url: 'https://fuzhan-tech.com/',
            description: 'Industrial Ventilation & Energy-Saving Cooling Partner',
            category: 'Industrial Ventilation'
          },
          {
            name: 'KOLOWA Ventilation Enterprise',
            url: 'https://www.kolowa.com.tw/',
            description: 'Leading Taiwan Factory & Agricultural Ventilation Brand',
            category: 'Industrial Ventilation'
          },
          {
            name: 'Wan Jia Land Administration Office',
            url: 'https://wanjialand.com/',
            description: 'Real Estate Transfer, Financing & Tax Advisory',
            category: 'Real Estate Advisory'
          }
        ]
      }
    : {
        label: '友站連結',
        heading: '策略合作與友站夥伴',
        pageUrl: 'partners.html',
        pageLabel: '檢視友站完整介紹總覽',
        links: [
          {
            name: '鈞陽系統整合有限公司',
            url: 'https://www.erpking.com.tw/',
            description: '企業 ERP 系統整合與數位轉型夥伴',
            category: '資訊系統整合'
          },
          {
            name: '新晶成國際企業有限公司',
            url: 'https://sgc-system.com.tw/',
            description: 'LED 顯示屏與商用視聽工程夥伴',
            category: '視聽顯示工程'
          },
          {
            name: '福站節能科技（上海）有限公司',
            url: 'https://fuzhan-tech.com/',
            description: '大型廠房通風與節能降溫方案夥伴',
            category: '廠房通風節能'
          },
          {
            name: '九龍灣通風企業有限公司',
            url: 'https://www.kolowa.com.tw/',
            description: '台灣廠房與畜牧通風降溫領導品牌',
            category: '廠房通風節能'
          },
          {
            name: '萬甲代書地政士事務所',
            url: 'https://wanjialand.com/',
            description: '不動產過戶、融資與稅務地政顧問',
            category: '不動產地政顧問'
          }
        ]
      };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderDesktopPartnerItems(container, config) {
    const links = Array.isArray(config.links) ? config.links : [];
    const heading = escapeHtml(config.heading || (IS_EN ? 'Strategic & Partner Links' : '策略合作與友站夥伴'));
    const itemsHtml = links.map((item) => {
      const name = escapeHtml(item.name);
      const url = escapeHtml(item.url);
      const desc = item.description ? '<span class="partner-link-desc block text-[11px] mt-0.5 leading-snug">' + escapeHtml(item.description) + '</span>' : '';
      return (
        '<a href="' + url + '" target="_blank" rel="noopener noreferrer" ' +
        'class="partner-link-item group/item block px-5 py-3 text-sm text-slate-warm hover:text-matte-charcoal hover:bg-arch-gray transition-colors">' +
          '<span class="flex items-center justify-between gap-3 font-medium">' +
            '<span>' + name + '</span>' +
            '<svg class="w-3.5 h-3.5 shrink-0 opacity-60 group-hover/item:opacity-100 transition-opacity" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">' +
              '<path stroke-linecap="round" stroke-linejoin="round" d="M7 17L17 7M9 7h8v8" />' +
            '</svg>' +
          '</span>' +
          desc +
        '</a>'
      );
    }).join('');
    const pageUrl = escapeHtml(config.pageUrl || 'partners.html');
    const pageLabel = escapeHtml(config.pageLabel || (IS_EN ? 'View All Strategic Partners' : '檢視友站完整介紹總覽'));
    const overviewHtml =
      '<div class="partner-dropdown-footer mt-1 pt-1 border-t border-aluminum/40">' +
        '<a href="' + pageUrl + '" class="partner-overview-link flex items-center justify-between px-5 py-3 text-xs font-medium text-amber-glow hover:bg-arch-gray transition-colors">' +
          '<span>' + pageLabel + '</span>' +
          '<span aria-hidden="true">&rarr;</span>' +
        '</a>' +
      '</div>';
    container.innerHTML =
      '<div class="partner-dropdown-heading px-5 pt-2.5 pb-1.5 text-[11px] uppercase tracking-[0.14em] font-medium">' + heading + '</div>' +
      itemsHtml +
      overviewHtml;
  }

  function renderMobilePartnerItems(container, config) {
    const links = Array.isArray(config.links) ? config.links : [];
    const pageUrl = escapeHtml(config.pageUrl || 'partners.html');
    const pageLabel = escapeHtml(config.pageLabel || (IS_EN ? 'View All Strategic Partners' : '檢視友站完整介紹總覽'));
    const overviewHtml =
      '<a href="' + pageUrl + '" class="mobile-link block py-1.5 font-medium text-amber-glow hover:underline">' +
        pageLabel + ' &rarr;' +
      '</a>';
    container.innerHTML = overviewHtml + links.map((item) => {
      const name = escapeHtml(item.name);
      const url = escapeHtml(item.url);
      const desc = item.description ? '<span class="partner-link-desc block text-[11px] mt-0.5">' + escapeHtml(item.description) + '</span>' : '';
      return (
        '<a href="' + url + '" target="_blank" rel="noopener noreferrer" ' +
        'class="mobile-link block py-1.5 hover:text-matte-charcoal transition-colors">' +
          '<span class="inline-flex items-center gap-1.5 font-medium">' +
            '<span>' + name + '</span>' +
            '<svg class="w-3.5 h-3.5 opacity-65" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">' +
              '<path stroke-linecap="round" stroke-linejoin="round" d="M7 17L17 7M9 7h8v8" />' +
            '</svg>' +
          '</span>' +
          desc +
        '</a>'
      );
    }).join('');
  }

  function injectPartnerLinks(header, config) {
    const label = escapeHtml(config.label || (IS_EN ? 'Partners' : '友站連結'));
    const desktopNav = header.querySelector('nav.hidden');
    let desktopPanel = null;
    if (desktopNav && !desktopNav.querySelector('[data-partner-links="desktop"]')) {
      desktopNav.classList.add('has-partner-links');
      const wrapper = document.createElement('div');
      wrapper.className = 'relative group py-2 partner-nav-dropdown';
      wrapper.setAttribute('data-partner-links', 'desktop');
      const isPartnersPage = /\/partners(?:\.html)?$/i.test(window.location.pathname || '');
      wrapper.innerHTML =
        '<button type="button" class="inline-flex items-center gap-1 hover:text-matte-charcoal transition-colors focus:outline-none' +
        (isPartnersPage ? ' text-matte-charcoal font-medium relative py-1 after:content-[\'\'] after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1.5px] after:bg-amber-glow' : '') +
        '" aria-haspopup="true" aria-expanded="false"' + (isPartnersPage ? ' aria-current="page"' : '') + '>' +
          '<span>' + label + '</span>' +
          '<svg class="w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-180" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">' +
            '<path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />' +
          '</svg>' +
        '</button>' +
        '<div class="partner-dropdown-wrap absolute right-0 top-full pt-2 w-72 opacity-0 invisible translate-y-2 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-200 z-50">' +
          '<div class="partner-dropdown-panel bg-white/95 backdrop-blur-md border border-aluminum/50 rounded-2xl shadow-[0_18px_40px_-12px_rgba(28,28,30,0.12)] py-2 overflow-hidden"></div>' +
        '</div>';

      desktopPanel = wrapper.querySelector('.partner-dropdown-panel');
      renderDesktopPartnerItems(desktopPanel, config);

      const triggerBtn = wrapper.querySelector('button');
      triggerBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelectorAll('.partner-nav-dropdown.is-open').forEach((el) => {
          if (el !== wrapper) {
            el.classList.remove('is-open');
            const b = el.querySelector('button');
            if (b) b.setAttribute('aria-expanded', 'false');
          }
        });
        const isOpen = wrapper.classList.toggle('is-open');
        triggerBtn.setAttribute('aria-expanded', String(isOpen));
      });
      document.addEventListener('click', (e) => {
        if (!wrapper.contains(e.target) && wrapper.classList.contains('is-open')) {
          wrapper.classList.remove('is-open');
          triggerBtn.setAttribute('aria-expanded', 'false');
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && wrapper.classList.contains('is-open')) {
          wrapper.classList.remove('is-open');
          triggerBtn.setAttribute('aria-expanded', 'false');
        }
      });

      // Place at the far right of the top navigation bar (to the right of Utilities)
      desktopNav.appendChild(wrapper);
    }

    const mobileNav = header.querySelector('#mobile-menu nav');
    let mobilePanel = null;
    if (mobileNav && !mobileNav.querySelector('[data-partner-links="mobile"]')) {
      const mobileWrap = document.createElement('div');
      mobileWrap.setAttribute('data-partner-links', 'mobile');
      mobileWrap.innerHTML =
        '<button type="button" class="w-full flex items-center justify-between py-1.5 hover:text-matte-charcoal transition-colors" aria-expanded="false">' +
          '<span>' + label + '</span>' +
          '<svg class="partner-mobile-arrow w-4 h-4 text-slate-warm transition-transform duration-200" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">' +
            '<path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />' +
          '</svg>' +
        '</button>' +
        '<div class="partner-mobile-list hidden flex-col pl-4 mt-1 space-y-2 border-l border-aluminum/50 text-[13px]"></div>';

      const mobileBtn = mobileWrap.querySelector('button');
      const mobileArrow = mobileWrap.querySelector('.partner-mobile-arrow');
      mobilePanel = mobileWrap.querySelector('.partner-mobile-list');
      renderMobilePartnerItems(mobilePanel, config);

      mobileBtn.addEventListener('click', () => {
        const isHidden = mobilePanel.classList.toggle('hidden');
        mobilePanel.classList.toggle('flex', !isHidden);
        mobileArrow.classList.toggle('rotate-180', !isHidden);
        mobileBtn.setAttribute('aria-expanded', String(!isHidden));
      });

      const mobileCta = mobileNav.querySelector('a.rounded-full, a.bg-matte-charcoal, a.bg-enzo-dark');
      if (mobileCta) {
        mobileNav.insertBefore(mobileWrap, mobileCta);
      } else {
        mobileNav.appendChild(mobileWrap);
      }
    }

    if ((desktopPanel || mobilePanel) && typeof fetch === 'function' && window.location.protocol !== 'file:') {
      const jsonUrl = IS_EN ? '/data/en/partner-links.json' : '/data/partner-links.json';
      fetch(jsonUrl, { cache: 'no-cache' })
        .then((res) => (res.ok ? res.json() : null))
        .then((remote) => {
          if (!remote || !Array.isArray(remote.links) || !remote.links.length) return;
          if (desktopPanel) renderDesktopPartnerItems(desktopPanel, remote);
          if (mobilePanel) renderMobilePartnerItems(mobilePanel, remote);
        })
        .catch(() => {});
    }
  }

  const SOLUTION_ITEMS = IS_EN
    ? [
        { name: 'Video Conferencing Design', url: 'video-conferencing-solution.html' },
        { name: 'Microsoft Teams Rooms (MTR)', url: 'mtr-solution.html' },
        { name: 'Commercial Displays & Projectors', url: 'display-projection-solution.html' },
        { name: 'LED Video Walls', url: 'led-wall-solution.html' },
        { name: 'Enterprise Wi-Fi Planning', url: 'wifi-solution.html' },
        { name: 'IP-PBX Communications', url: 'ippbx-solution.html' },
        { name: 'ERP Business Solutions', url: 'erp-solution.html' },
        { name: 'Technical Support', url: 'support.html', isSupport: true }
      ]
    : [
        { name: '視訊會議規劃設計', url: 'video-conferencing-solution.html' },
        { name: 'MTR視訊會議解決方案', url: 'mtr-solution.html' },
        { name: '商用顯示器投影機', url: 'display-projection-solution.html' },
        { name: 'LED電視牆', url: 'led-wall-solution.html' },
        { name: '無線網路規劃', url: 'wifi-solution.html' },
        { name: 'IPPBX解決方案', url: 'ippbx-solution.html' },
        { name: 'ERP解決方案', url: 'erp-solution.html' },
        { name: '技術支援', url: 'support.html', isSupport: true }
      ];

  function relocateSupportIntoSolutions(header) {
    const isSupportPage = /\/support(?:\.html)?$/i.test(window.location.pathname || '');
    const supportLabel = IS_EN ? 'Technical Support' : '技術支援';
    const solutionsLabel = IS_EN ? 'Solutions' : '解決方案';
    const desktopNav = header.querySelector('nav.hidden');

    if (desktopNav) {
      let solutionLink = desktopNav.querySelector('a[href="erp-solution.html"], a[href="video-conferencing-solution.html"]');
      let solutionPanel = solutionLink ? solutionLink.parentElement : null;
      let solutionGroup = solutionPanel ? solutionPanel.closest('.relative.group') : null;

      if (!solutionPanel) {
        const wrapper = document.createElement('div');
        wrapper.className = 'relative group py-2';
        wrapper.innerHTML =
          '<button type="button" class="inline-flex items-center gap-1 hover:text-matte-charcoal transition-colors focus:outline-none">' +
            '<span>' + solutionsLabel + '</span>' +
            '<svg class="w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-180" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">' +
              '<path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />' +
            '</svg>' +
          '</button>' +
          '<div class="absolute left-0 top-full pt-2 w-60 opacity-0 invisible translate-y-2 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-200 z-50">' +
            '<div class="bg-white/95 backdrop-blur-md border border-aluminum/50 rounded-2xl shadow-lg py-2 overflow-hidden">' +
              SOLUTION_ITEMS.map((item) =>
                '<a href="' + item.url + '" class="block px-5 py-3 text-sm text-slate-warm hover:text-matte-charcoal hover:bg-arch-gray transition-colors' +
                (item.isSupport ? ' solution-support-item border-t border-aluminum/40 mt-1 pt-3' : '') + '">' + item.name + '</a>'
              ).join('') +
            '</div>' +
          '</div>';
        const newsLink = desktopNav.querySelector('a[href="news.html"]');
        if (newsLink && newsLink.nextSibling) {
          desktopNav.insertBefore(wrapper, newsLink.nextSibling);
        } else {
          desktopNav.insertBefore(wrapper, desktopNav.firstChild);
        }
        solutionGroup = wrapper;
        solutionPanel = wrapper.querySelector('.overflow-hidden');
      }

      if (solutionPanel && !solutionPanel.querySelector('a[href="support.html"]')) {
        const supLink = document.createElement('a');
        supLink.href = 'support.html';
        supLink.className =
          'solution-support-item block px-5 py-3 text-sm border-t border-aluminum/40 mt-1 pt-3 transition-colors ' +
          (isSupportPage
            ? 'text-matte-charcoal font-medium bg-arch-gray/70'
            : 'text-slate-warm hover:text-matte-charcoal hover:bg-arch-gray');
        supLink.textContent = supportLabel;
        if (isSupportPage) supLink.setAttribute('aria-current', 'page');
        solutionPanel.appendChild(supLink);
      }

      if (isSupportPage && solutionGroup) {
        const solBtn = solutionGroup.querySelector('button');
        if (solBtn && !solBtn.hasAttribute('aria-current')) {
          solBtn.setAttribute('aria-current', 'page');
          solBtn.className =
            'inline-flex items-center gap-1 text-matte-charcoal font-medium relative py-1 after:content-[\'\'] after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1.5px] after:bg-amber-glow focus:outline-none';
        }
      }

      Array.from(desktopNav.children).forEach((child) => {
        if (child.tagName === 'A' && child.getAttribute('href') === 'support.html') {
          child.remove();
        }
      });
    }

    const mobileNav = header.querySelector('#mobile-menu nav');
    if (mobileNav) {
      let mobileSolMenu = mobileNav.querySelector('#mobile-solutions-menu');
      if (!mobileSolMenu) {
        const mobileSolWrap = document.createElement('div');
        mobileSolWrap.setAttribute('data-mobile-solutions', 'injected');
        mobileSolWrap.innerHTML =
          '<button type="button" class="w-full flex items-center justify-between py-1.5 hover:text-matte-charcoal transition-colors" aria-expanded="false">' +
            '<span>' + solutionsLabel + '</span>' +
            '<svg class="mobile-sol-arrow w-4 h-4 text-slate-warm transition-transform duration-200" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">' +
              '<path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />' +
            '</svg>' +
          '</button>' +
          '<div class="mobile-sol-list hidden flex-col pl-4 mt-1 space-y-2 border-l border-aluminum/50 text-[13px]">' +
            SOLUTION_ITEMS.map((item) =>
              '<a href="' + item.url + '" class="mobile-link block py-1 hover:text-matte-charcoal transition-colors' +
              (item.isSupport ? ' solution-support-item border-t border-aluminum/40 mt-1 pt-2' : '') + '">' + item.name + '</a>'
            ).join('') +
          '</div>';
        const solBtn = mobileSolWrap.querySelector('button');
        const solArrow = mobileSolWrap.querySelector('.mobile-sol-arrow');
        mobileSolMenu = mobileSolWrap.querySelector('.mobile-sol-list');
        solBtn.addEventListener('click', () => {
          const isHidden = mobileSolMenu.classList.toggle('hidden');
          mobileSolMenu.classList.toggle('flex', !isHidden);
          solArrow.classList.toggle('rotate-180', !isHidden);
          solBtn.setAttribute('aria-expanded', String(!isHidden));
        });
        const mNews = mobileNav.querySelector('a[href="news.html"]');
        if (mNews && mNews.nextSibling) {
          mobileNav.insertBefore(mobileSolWrap, mNews.nextSibling);
        } else {
          mobileNav.insertBefore(mobileSolWrap, mobileNav.firstChild);
        }
      } else if (!mobileSolMenu.querySelector('a[href="support.html"]')) {
        const mSup = document.createElement('a');
        mSup.href = 'support.html';
        mSup.className =
          'mobile-link solution-support-item block py-1 border-t border-aluminum/40 mt-1 pt-2 transition-colors ' +
          (isSupportPage ? 'text-matte-charcoal font-medium' : 'hover:text-matte-charcoal');
        mSup.textContent = supportLabel;
        if (isSupportPage) mSup.setAttribute('aria-current', 'page');
        mobileSolMenu.appendChild(mSup);
      }

      Array.from(mobileNav.children).forEach((child) => {
        if (child.tagName === 'A' && child.getAttribute('href') === 'support.html') {
          child.remove();
        }
      });
    }
  }

  const UTILITY_TOOLS_CONFIG = IS_EN
    ? {
        label: 'Tools',
        heading: 'AV & Room Planning Calculators',
        pageUrl: 'tools.html',
        pageLabel: 'Open All AV Planning Tools',
        items: [
          {
            name: 'Display Size & Viewing Distance',
            url: 'tools.html#screen-size',
            description: 'AVIXA 4/6/8 rule & inch-to-cm screen converter'
          },
          {
            name: 'Projector Throw Ratio Calculator',
            url: 'tools.html#projector-throw',
            description: 'Ultra-short & standard throw distance estimator'
          },
          {
            name: 'Meeting Room VC System Advisor',
            url: 'tools.html#room-advisor',
            description: 'Match room capacity & depth to flagship VC gear'
          },
          {
            name: 'LED Video Wall Calculator',
            url: 'tools.html#led-wall',
            description: 'Pixel pitch, cabinets, resolution & power estimator'
          },
          {
            name: 'Live Currency Converter (TWD)',
            url: 'tools.html#currency',
            description: 'Real-time TWD ↔ CNY / JPY / USD / VND rates'
          }
        ]
      }
    : {
        label: '實用小工具',
        heading: '視聽與空間規劃計算工具',
        pageUrl: 'tools.html',
        pageLabel: '開啟實用小工具總覽',
        items: [
          {
            name: '螢幕尺寸與最佳視距計算機',
            url: 'tools.html#screen-size',
            description: 'AVIXA 4/6/8 法則、吋數與長寬 cm 雙向換算'
          },
          {
            name: '投影機投射比與距離換算器',
            url: 'tools.html#projector-throw',
            description: '超短焦／標準焦吊掛距離與布幕尺寸試算'
          },
          {
            name: '會議室人數與視訊選型估算器',
            url: 'tools.html#room-advisor',
            description: '依人數與深度快速配對主力視訊與收音方案'
          },
          {
            name: '商用顯示／LED 電視牆換算',
            url: 'tools.html#led-wall',
            description: '點距、箱體尺寸、總解析度與功耗即時計算'
          },
          {
            name: '即時匯率換算（台幣主導）',
            url: 'tools.html#currency',
            description: '台幣對人民幣、日幣、美金、越盾即時雙向試算'
          }
        ]
      };

  function injectUtilitiesMenu(header, config) {
    const label = escapeHtml(config.label || (IS_EN ? 'Tools' : '實用小工具'));
    const heading = escapeHtml(config.heading || (IS_EN ? 'AV & Room Planning Calculators' : '視聽與空間規劃計算工具'));
    const pageUrl = escapeHtml(config.pageUrl || 'tools.html');
    const pageLabel = escapeHtml(config.pageLabel || (IS_EN ? 'Open All AV Planning Tools' : '開啟實用小工具總覽'));
    const items = Array.isArray(config.items) ? config.items : [];
    const isToolsPage = /\/tools(?:\.html)?$/i.test(window.location.pathname || '');

    const desktopNav = header.querySelector('nav.hidden');
    if (desktopNav && !desktopNav.querySelector('[data-utility-tools="desktop"]')) {
      desktopNav.classList.add('has-utility-tools');
      const wrapper = document.createElement('div');
      wrapper.className = 'relative group py-2 partner-nav-dropdown utility-nav-dropdown';
      wrapper.setAttribute('data-utility-tools', 'desktop');

      const itemsHtml = items.map((item) =>
        '<a href="' + escapeHtml(item.url) + '" ' +
        'class="partner-link-item block px-5 py-3 text-sm text-slate-warm hover:text-matte-charcoal hover:bg-arch-gray transition-colors">' +
          '<span class="block font-medium">' + escapeHtml(item.name) + '</span>' +
          '<span class="partner-link-desc block text-[11px] mt-0.5 leading-snug">' + escapeHtml(item.description) + '</span>' +
        '</a>'
      ).join('');

      wrapper.innerHTML =
        '<button type="button" class="inline-flex items-center gap-1 hover:text-matte-charcoal transition-colors focus:outline-none' +
        (isToolsPage ? ' text-matte-charcoal font-medium relative py-1 after:content-[\'\'] after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1.5px] after:bg-amber-glow' : '') +
        '" aria-haspopup="true" aria-expanded="false"' + (isToolsPage ? ' aria-current="page"' : '') + '>' +
          '<span>' + label + '</span>' +
          '<svg class="w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-180" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">' +
            '<path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />' +
          '</svg>' +
        '</button>' +
        '<div class="partner-dropdown-wrap absolute right-0 top-full pt-2 w-72 opacity-0 invisible translate-y-2 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-200 z-50">' +
          '<div class="partner-dropdown-panel bg-white/95 backdrop-blur-md border border-aluminum/50 rounded-2xl shadow-[0_18px_40px_-12px_rgba(28,28,30,0.12)] py-2 overflow-hidden">' +
            '<div class="partner-dropdown-heading px-5 pt-2.5 pb-1.5 text-[11px] uppercase tracking-[0.14em] font-medium">' + heading + '</div>' +
            itemsHtml +
            '<div class="partner-dropdown-footer mt-1 pt-1 border-t border-aluminum/40">' +
              '<a href="' + pageUrl + '" class="partner-overview-link flex items-center justify-between px-5 py-3 text-xs font-medium text-amber-glow hover:bg-arch-gray transition-colors">' +
                '<span>' + pageLabel + '</span><span aria-hidden="true">&rarr;</span>' +
              '</a>' +
            '</div>' +
          '</div>' +
        '</div>';

      const triggerBtn = wrapper.querySelector('button');
      triggerBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelectorAll('.partner-nav-dropdown.is-open').forEach((el) => {
          if (el !== wrapper) {
            el.classList.remove('is-open');
            const b = el.querySelector('button');
            if (b) b.setAttribute('aria-expanded', 'false');
          }
        });
        const isOpen = wrapper.classList.toggle('is-open');
        triggerBtn.setAttribute('aria-expanded', String(isOpen));
      });
      document.addEventListener('click', (e) => {
        if (!wrapper.contains(e.target) && wrapper.classList.contains('is-open')) {
          wrapper.classList.remove('is-open');
          triggerBtn.setAttribute('aria-expanded', 'false');
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && wrapper.classList.contains('is-open')) {
          wrapper.classList.remove('is-open');
          triggerBtn.setAttribute('aria-expanded', 'false');
        }
      });

      desktopNav.appendChild(wrapper);
    }

    const mobileNav = header.querySelector('#mobile-menu nav');
    if (mobileNav && !mobileNav.querySelector('[data-utility-tools="mobile"]')) {
      const mobileWrap = document.createElement('div');
      mobileWrap.setAttribute('data-utility-tools', 'mobile');
      mobileWrap.innerHTML =
        '<button type="button" class="w-full flex items-center justify-between py-1.5 hover:text-matte-charcoal transition-colors" aria-expanded="false">' +
          '<span>' + label + '</span>' +
          '<svg class="utility-mobile-arrow w-4 h-4 text-slate-warm transition-transform duration-200" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">' +
            '<path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />' +
          '</svg>' +
        '</button>' +
        '<div class="utility-mobile-list hidden flex-col pl-4 mt-1 space-y-2 border-l border-aluminum/50 text-[13px]">' +
          items.map((item) =>
            '<a href="' + escapeHtml(item.url) + '" class="mobile-link block py-1 hover:text-matte-charcoal transition-colors">' + escapeHtml(item.name) + '</a>'
          ).join('') +
        '</div>';

      const mobileBtn = mobileWrap.querySelector('button');
      const mobileArrow = mobileWrap.querySelector('.utility-mobile-arrow');
      const mobileList = mobileWrap.querySelector('.utility-mobile-list');
      mobileBtn.addEventListener('click', () => {
        const isHidden = mobileList.classList.toggle('hidden');
        mobileList.classList.toggle('flex', !isHidden);
        mobileArrow.classList.toggle('rotate-180', !isHidden);
        mobileBtn.setAttribute('aria-expanded', String(!isHidden));
      });

      const mobileCta = mobileNav.querySelector('a.rounded-full, a.bg-matte-charcoal, a.bg-enzo-dark');
      if (mobileCta) {
        mobileNav.insertBefore(mobileWrap, mobileCta);
      } else {
        mobileNav.appendChild(mobileWrap);
      }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('header');
    if (header) {
      // Move Technical Support into the bottom of Solutions dropdown (desktop + mobile)
      relocateSupportIntoSolutions(header);

      const desktopNav = header.querySelector('nav.hidden');
      if (desktopNav && !desktopNav.querySelector('[data-lang-switch="desktop"]')) {
        desktopNav.appendChild(createLangSwitcher(false));
      }

      // Utility tools dropdown (desktop + mobile)
      injectUtilitiesMenu(header, UTILITY_TOOLS_CONFIG);

      // Partner / friendly site links dropdown after Utilities (desktop + mobile)
      injectPartnerLinks(header, DEFAULT_PARTNER_CONFIG);

      // Place Day / Night mode toggle at the far right of desktop top navigation bar
      if (desktopNav && !desktopNav.querySelector('[data-theme-toggle="desktop"]')) {
        desktopNav.appendChild(createToggleButton(false));
      }

      // Mobile bar controls (Language Switcher + Theme Toggle + Hamburger)
      const mobileMenuBtn = document.getElementById('mobile-menu-btn');
      if (mobileMenuBtn && mobileMenuBtn.parentElement && !header.querySelector('[data-theme-toggle="mobile"]')) {
        const mobileWrapper = document.createElement('div');
        mobileWrapper.className = 'flex items-center gap-2 lg:hidden';
        const mobileLang = createLangSwitcher(true);
        const mobileBtn = createToggleButton(true);
        mobileMenuBtn.parentElement.insertBefore(mobileWrapper, mobileMenuBtn);
        mobileWrapper.appendChild(mobileLang);
        mobileWrapper.appendChild(mobileBtn);
        mobileWrapper.appendChild(mobileMenuBtn);
      }
    }

    updateToggleButtons(document.documentElement.getAttribute('data-theme') || initialTheme);
    requestAnimationFrame(() => {
      document.documentElement.classList.add('theme-ready');
    });
  });
})();
