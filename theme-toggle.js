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
      let partnerFetched = false;
      const loadRemotePartners = () => {
        if (partnerFetched) return;
        partnerFetched = true;
        fetch(jsonUrl, { cache: 'no-cache' })
          .then((res) => (res.ok ? res.json() : null))
          .then((remote) => {
            if (!remote || !Array.isArray(remote.links) || !remote.links.length) return;
            if (desktopPanel) renderDesktopPartnerItems(desktopPanel, remote);
            if (mobilePanel) renderMobilePartnerItems(mobilePanel, remote);
          })
          .catch(() => {});
      };
      const desktopWrap = header.querySelector('[data-partner-links="desktop"]');
      if (desktopWrap) {
        desktopWrap.addEventListener('mouseenter', loadRemotePartners, { once: true });
        desktopWrap.addEventListener('focusin', loadRemotePartners, { once: true });
        desktopWrap.addEventListener('click', loadRemotePartners, { once: true });
      }
      const mobileWrapEl = header.querySelector('[data-partner-links="mobile"]');
      if (mobileWrapEl) {
        mobileWrapEl.addEventListener('click', loadRemotePartners, { once: true });
      }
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

      if (solutionPanel && !solutionPanel.querySelector('a[href="member.html"]')) {
        const isMemberPage = /\/member(?:\.html)?$/i.test(window.location.pathname || '');
        const memLink = document.createElement('a');
        memLink.href = 'member.html';
        memLink.className =
          'solution-member-item block px-5 py-3 text-sm transition-colors ' +
          (isMemberPage
            ? 'text-matte-charcoal font-medium bg-arch-gray/70'
            : 'text-amber-glow font-medium hover:text-matte-charcoal hover:bg-arch-gray');
        memLink.textContent = IS_EN ? 'Client Warranty Portal' : '客戶保固查詢（會員）';
        if (isMemberPage) memLink.setAttribute('aria-current', 'page');
        solutionPanel.appendChild(memLink);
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

      if (mobileSolMenu && !mobileSolMenu.querySelector('a[href="member.html"]')) {
        const isMemberPage = /\/member(?:\.html)?$/i.test(window.location.pathname || '');
        const mMem = document.createElement('a');
        mMem.href = 'member.html';
        mMem.className =
          'mobile-link solution-member-item block py-1 transition-colors ' +
          (isMemberPage ? 'text-matte-charcoal font-medium' : 'text-amber-glow font-medium hover:text-matte-charcoal');
        mMem.textContent = IS_EN ? 'Client Warranty Portal' : '客戶保固查詢（會員）';
        if (isMemberPage) mMem.setAttribute('aria-current', 'page');
        mobileSolMenu.appendChild(mMem);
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
            name: 'AI Video Room Simulator',
            url: 'av-simulator.html',
            description: 'Interactive AI speaker tracking, mic coverage & room configurator'
          },
          {
            name: '3D Virtual Product Showroom',
            url: '3d-showroom.html',
            description: '360° interactive 3D hardware rotation & rear I/O port explorer'
          },
          {
            name: 'Room Acoustics & RT60 Simulator',
            url: 'acoustics-simulator.html',
            description: 'Sabine RT60 reverb, glass echo waves & live audio audition'
          },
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
            name: '互動式 AI 會議室模擬器',
            url: 'av-simulator.html',
            description: '即時測試 AI 追蹤鏡頭、收音覆蓋與設備預算試算'
          },
          {
            name: '3D 產品虛擬展間（360°）',
            url: '3d-showroom.html',
            description: '360° 旋轉檢視主力視訊設備與背板接孔熱點'
          },
          {
            name: '會議室聲學與 RT60 模擬器',
            url: 'acoustics-simulator.html',
            description: '殘響公式計算、聲波反射動畫與實聽回音對比'
          },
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

  // Enzo Brand 4-Color 3D Orbital Comet + Wordmark Shimmer (inspired by dual-canvas depth orbit)
  function initEnzoLogoAnimation(target, isFooter) {
    if (!target) return;
    const img = target.tagName === 'IMG' ? target : target.querySelector('a img[src*="enzo-logo"], img[src*="enzo-logo"]');
    if (!img || img.closest('.enzo-logo-stage')) return;
    const onFooter = typeof isFooter === 'boolean' ? isFooter : Boolean(img.closest('footer'));

    const reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    if (reduceQuery && reduceQuery.matches) return;

    // Self-contained style guard so stale/cached CSS can NEVER break canvas layout or show legacy pill
    if (!document.getElementById('enzo-logo-anim-guard')) {
      const guard = document.createElement('style');
      guard.id = 'enzo-logo-anim-guard';
      guard.textContent =
        'header a[href="#hero"],header a[href="index.html"],header a:has(img[src*="enzo-logo"]),' +
        'footer a:has(img[src*="enzo-logo"]),footer div:has(> .enzo-logo-stage),footer div:has(> img[src*="enzo-logo"]){' +
          'position:relative !important;display:inline-flex !important;align-items:center !important;justify-content:center !important;' +
          'padding:2px 4px !important;border-radius:0 !important;background:transparent !important;box-shadow:none !important;' +
          'overflow:visible !important;isolation:isolate !important;' +
        '}' +
        'header a[href="#hero"]::before,header a[href="#hero"]::after,' +
        'header a[href="index.html"]::before,header a[href="index.html"]::after,' +
        'header a:has(img[src*="enzo-logo"])::before,header a:has(img[src*="enzo-logo"])::after,' +
        'footer a:has(img[src*="enzo-logo"])::before,footer a:has(img[src*="enzo-logo"])::after{' +
          'content:none !important;display:none !important;' +
        '}' +
        '.enzo-logo-stage{' +
          'position:relative !important;display:inline-block !important;width:fit-content !important;height:auto !important;' +
          'line-height:0 !important;overflow:visible !important;vertical-align:middle !important;' +
        '}' +
        '.enzo-logo-stage img[src*="enzo-logo"]{' +
          'position:relative !important;z-index:1 !important;display:block !important;' +
        '}' +
        '.enzo-logo-stage .enzo-logo-canvas{' +
          'display:none;position:absolute !important;pointer-events:none !important;' +
          'top:-23.853211% !important;left:-15% !important;width:130% !important;height:147.706422% !important;' +
          'max-width:none !important;max-height:none !important;margin:0 !important;padding:0 !important;border:0 !important;' +
        '}' +
        '.enzo-logo-stage .enzo-logo-canvas-back{z-index:0 !important;}' +
        '.enzo-logo-stage .enzo-logo-canvas-front{z-index:2 !important;}' +
        '@media screen and (prefers-reduced-motion:no-preference){' +
          '.enzo-logo-stage.enzo-orb-moving .enzo-logo-canvas{display:block !important;}' +
        '}';
      (document.head || document.documentElement).appendChild(guard);
    }

    const stage = document.createElement('span');
    stage.className = 'enzo-logo-stage';
    stage.style.cssText = 'position:relative;display:inline-block;width:fit-content;line-height:0;overflow:visible;vertical-align:middle;';

    const canvasInlineStyle = 'position:absolute;pointer-events:none;top:-23.853211%;left:-15%;width:130%;height:147.706422%;max-width:none;max-height:none;';

    const backCanvas = document.createElement('canvas');
    backCanvas.width = 624;
    backCanvas.height = 322;
    backCanvas.className = 'enzo-logo-canvas enzo-logo-canvas-back';
    backCanvas.style.cssText = canvasInlineStyle + 'z-index:0;';
    backCanvas.setAttribute('aria-hidden', 'true');

    const frontCanvas = document.createElement('canvas');
    frontCanvas.width = 624;
    frontCanvas.height = 322;
    frontCanvas.className = 'enzo-logo-canvas enzo-logo-canvas-front';
    frontCanvas.style.cssText = canvasInlineStyle + 'z-index:2;';
    frontCanvas.setAttribute('aria-hidden', 'true');

    img.parentNode.insertBefore(stage, img);
    stage.appendChild(backCanvas);
    stage.appendChild(img);
    stage.appendChild(frontCanvas);

    const bCtx = backCanvas.getContext('2d');
    const fCtx = frontCanvas.getContext('2d');
    if (!bCtx || !fCtx) return;

    // Offscreen shimmer buffer at 2x logo logical space (240x109 -> 480x218)
    const shimCanvas = document.createElement('canvas');
    shimCanvas.width = 480;
    shimCanvas.height = 218;
    const sCtx = shimCanvas.getContext('2d');

    const SCALE = 2;
    const PAD_X = 36;
    const PAD_Y = 26;
    const LW = 240;
    const LH = 109;
    const PERIOD = 4800;

    // Tilted 3D ellipse matching Enzo's signature blue orbital swoosh
    const CX = 122;
    const CY = 67;
    const RX = 117;
    const RY = 33;
    const ROT = 0.075;
    const COS_R = Math.cos(ROT);
    const SIN_R = Math.sin(ROT);
    const TAIL_DOTS = 136;
    const TAIL_ARC = 2.62;

    // Smooth Enzo 4-color gradient stops for Dark vs Light mode readability
    const TRAIL_STOPS_DARK = [
      [255, 255, 255], // 0.00 head glow
      [56, 189, 248],  // 0.22 tech cyan-blue
      [132, 204, 22],  // 0.56 Enzo lime green
      [245, 158, 11]   // 1.00 warm amber orange
    ];
    const TRAIL_STOPS_LIGHT = [
      [14, 165, 233],  // 0.00 vivid sky head
      [2, 132, 199],   // 0.25 deep Enzo sky blue
      [101, 163, 13],  // 0.58 crisp Enzo lime green
      [217, 119, 6]    // 1.00 rich amber orange
    ];
    function sampleColor(u, stops) {
      const scaled = u * (stops.length - 1);
      const idx = Math.min(stops.length - 2, Math.floor(scaled));
      const frac = scaled - idx;
      const c0 = stops[idx];
      const c1 = stops[idx + 1];
      const r = Math.round(c0[0] + (c1[0] - c0[0]) * frac);
      const g = Math.round(c0[1] + (c1[1] - c0[1]) * frac);
      const b = Math.round(c0[2] + (c1[2] - c0[2]) * frac);
      return r + ',' + g + ',' + b;
    }

    function orbitPoint(theta) {
      const lx = RX * Math.cos(theta);
      const ly = RY * Math.sin(theta);
      const x = CX + lx * COS_R - ly * SIN_R;
      const y = CY + lx * SIN_R + ly * COS_R;
      const z = Math.sin(theta); // > 0 = lower front swoosh, <= 0 = upper back behind letters
      return { x: x, y: y, z: z, scale: 0.80 + z * 0.22 };
    }

    let inView = true;
    let rafId = 0;
    let lastTick = 0;

    function drawFrame(now) {
      rafId = 0;
      if (!inView || document.hidden || (reduceQuery && reduceQuery.matches)) {
        stage.classList.remove('enzo-orb-moving');
        return;
      }
      if (now - lastTick >= 32) {
        lastTick = now;
        const isDark = onFooter || document.documentElement.getAttribute('data-theme') === 'dark';
        const stops = isDark ? TRAIL_STOPS_DARK : TRAIL_STOPS_LIGHT;
        const cycle = (now % PERIOD) / PERIOD;
        const headTheta = cycle * Math.PI * 2;

        bCtx.setTransform(SCALE, 0, 0, SCALE, PAD_X * SCALE, PAD_Y * SCALE);
        fCtx.setTransform(SCALE, 0, 0, SCALE, PAD_X * SCALE, PAD_Y * SCALE);
        bCtx.clearRect(-PAD_X, -PAD_Y, LW + PAD_X * 2, LH + PAD_Y * 2);
        fCtx.clearRect(-PAD_X, -PAD_Y, LW + PAD_X * 2, LH + PAD_Y * 2);

        // 1. Wordmark & swoosh glossy light sweep (only on opaque pixels of enzo-logo.png)
        if (sCtx && img.complete && img.naturalWidth > 0) {
          const sweepProgress = (cycle + 0.12) % 1;
          if (sweepProgress < 0.56) {
            const t = sweepProgress / 0.56;
            const sx = -90 + t * (LW + 180);
            sCtx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
            sCtx.globalCompositeOperation = 'source-over';
            sCtx.clearRect(0, 0, LW, LH);
            sCtx.drawImage(img, 0, 0, LW, LH);
            sCtx.globalCompositeOperation = 'source-in';
            const grad = sCtx.createLinearGradient(sx - 68, 0, sx + 68, 36);
            grad.addColorStop(0.0, 'rgba(132, 204, 22, 0)');
            grad.addColorStop(0.24, 'rgba(132, 204, 22, 0.42)');
            grad.addColorStop(0.48, 'rgba(255, 255, 255, 0.88)');
            grad.addColorStop(0.72, 'rgba(56, 189, 248, 0.52)');
            grad.addColorStop(0.88, 'rgba(245, 158, 11, 0.38)');
            grad.addColorStop(1.0, 'rgba(245, 158, 11, 0)');
            sCtx.fillStyle = grad;
            sCtx.fillRect(0, 0, LW, LH);
            fCtx.save();
            fCtx.globalAlpha = isDark ? 0.85 : 0.72;
            fCtx.drawImage(shimCanvas, 0, 0, LW, LH);
            fCtx.restore();
          }
        }

        // 2. Tapering 3D comet tail split between back (z <= 0) and front (z > 0)
        for (let i = TAIL_DOTS; i >= 1; i--) {
          const u = i / TAIL_DOTS; // 1 = far tail, 0 = head
          const pt = orbitPoint(headTheta - u * TAIL_ARC);
          const ctx = pt.z > 0 ? fCtx : bCtx;
          const fade = Math.pow(1 - u, 1.85);
          const radius = (0.7 + 4.3 * Math.pow(1 - u, 1.35)) * pt.scale;
          const alpha = fade * (pt.z > 0 ? 0.92 : 0.62);
          if (alpha < 0.015) continue;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(' + sampleColor(u, stops) + ',' + alpha.toFixed(3) + ')';
          ctx.fill();
        }

        // 3. Specular glowing orb head
        const head = orbitPoint(headTheta);
        const hCtx = head.z > 0 ? fCtx : bCtx;
        const orbR = 6.2 * head.scale;
        const aura = hCtx.createRadialGradient(head.x, head.y, 0.5, head.x, head.y, orbR * 3.1);
        if (isDark) {
          aura.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
          aura.addColorStop(0.28, 'rgba(125, 211, 252, 0.72)');
          aura.addColorStop(0.62, 'rgba(132, 204, 22, 0.28)');
          aura.addColorStop(1.0, 'rgba(245, 158, 11, 0)');
        } else {
          aura.addColorStop(0.0, 'rgba(56, 189, 248, 0.90)');
          aura.addColorStop(0.32, 'rgba(14, 165, 233, 0.52)');
          aura.addColorStop(0.65, 'rgba(101, 163, 13, 0.24)');
          aura.addColorStop(1.0, 'rgba(217, 119, 6, 0)');
        }
        hCtx.beginPath();
        hCtx.arc(head.x, head.y, orbR * 3.1, 0, Math.PI * 2);
        hCtx.fillStyle = aura;
        hCtx.fill();

        const core = hCtx.createRadialGradient(head.x - orbR * 0.25, head.y - orbR * 0.25, 0.4, head.x, head.y, orbR);
        core.addColorStop(0.0, '#FFFFFF');
        core.addColorStop(0.50, isDark ? '#E0F2FE' : '#7DD3FC');
        core.addColorStop(0.85, isDark ? '#38BDF8' : '#0284C7');
        core.addColorStop(1.0, 'rgba(56, 189, 248, 0)');
        hCtx.beginPath();
        hCtx.arc(head.x, head.y, orbR, 0, Math.PI * 2);
        hCtx.fillStyle = core;
        hCtx.fill();
      }
      rafId = requestAnimationFrame(drawFrame);
    }

    function syncRun() {
      const shouldRun = inView && !document.hidden && !(reduceQuery && reduceQuery.matches);
      stage.classList.toggle('enzo-orb-moving', shouldRun);
      if (shouldRun && !rafId) {
        rafId = requestAnimationFrame(drawFrame);
      } else if (!shouldRun && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        inView = entries.some((e) => e.isIntersecting);
        syncRun();
      }, { threshold: 0.05 });
      io.observe(stage);
    }
    document.addEventListener('visibilitychange', syncRun);
    if (reduceQuery && reduceQuery.addEventListener) {
      reduceQuery.addEventListener('change', syncRun);
    }

    if (img.complete) {
      syncRun();
    } else {
      img.addEventListener('load', syncRun, { once: true });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('header');
    if (header) {
      // Animate Enzo brand logo with 3D orbital comet & 4-color shimmer
      header.querySelectorAll('img[src*="enzo-logo"]').forEach((logoImg) => initEnzoLogoAnimation(logoImg, false));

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

    document.querySelectorAll('footer img[src*="enzo-logo"]').forEach((logoImg) => {
      initEnzoLogoAnimation(logoImg, true);
    });

    // Inject discreet Enterprise Client Warranty Portal link into sitewide Footer menu
    const footer = document.querySelector('footer');
    if (footer && !footer.querySelector('a[href="member.html"], a[href="/member"], a[href="/en/member"]')) {
      const memberLabel = IS_EN ? 'Client Warranty Portal' : '客戶保固查詢';
      const isMemberPage = /\/member(?:\.html)?$/i.test(window.location.pathname || '');
      const quickGrid = footer.querySelector('.grid-cols-2');
      if (quickGrid) {
        const a = document.createElement('a');
        a.href = 'member.html';
        a.className = isMemberPage ? 'text-white font-medium' : 'hover:text-white transition-colors';
        a.textContent = memberLabel;
        quickGrid.appendChild(a);
      } else {
        const bottomRow = footer.querySelector('div:last-child');
        if (bottomRow) {
          const a = document.createElement('a');
          a.href = 'member.html';
          a.className = 'hover:text-white transition-colors underline underline-offset-4';
          a.textContent = memberLabel;
          bottomRow.appendChild(a);
        }
      }
    }

    updateToggleButtons(document.documentElement.getAttribute('data-theme') || initialTheme);
    requestAnimationFrame(() => {
      document.documentElement.classList.add('theme-ready');
    });
  });
})();
