// Enzo Technology — Day / Night Mode Controller
// Persists visitor preference across all pages via localStorage.
// Default: "dark" (eye-friendly night mode tailored for IT professionals).
(function () {
  const STORAGE_KEY = 'enzo-theme';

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
      btn.setAttribute('aria-label', isDark ? '切換為白天模式' : '切換為護眼模式');
      btn.setAttribute('title', isDark ? '切換為白天模式' : '切換為護眼模式');
      btn.setAttribute('aria-pressed', String(isDark));
      if (isCompact) {
        btn.innerHTML = (isDark ? SUN_ICON : MOON_ICON) + '<span>' + (isDark ? '白天' : '護眼') + '</span>';
      } else {
        btn.innerHTML = (isDark ? SUN_ICON : MOON_ICON) + '<span>' + (isDark ? '白天模式' : '護眼模式') + '</span>';
      }
    });
  }

  const DEFAULT_PARTNER_CONFIG = {
    label: '友站連結',
    heading: '策略合作與友站夥伴',
    links: [
      {
        name: '鈞陽系統整合有限公司',
        url: 'https://www.erpking.com.tw/',
        description: '企業 ERP 系統整合與數位轉型夥伴',
        category: '合作夥伴'
      },
      {
        name: '萬甲代書地政士事務所',
        url: 'https://wanjialand.com/',
        description: '不動產過戶、登記與專業代書服務',
        category: '合作夥伴'
      },
      {
        name: '新晶成國際企業有限公司',
        url: 'https://sgc-system.com.tw/',
        description: 'LED 顯示屏與商用視聽工程夥伴',
        category: '合作夥伴'
      },
      {
        name: '福站節能科技（上海）有限公司',
        url: 'https://fuzhan-tech.com/',
        description: '智慧節能科技與綠色能源方案夥伴',
        category: '合作夥伴'
      },
      {
        name: '九龍灣通風企業有限公司',
        url: 'https://www.kolowa.com.tw/',
        description: '工業與商用通風降溫系統夥伴',
        category: '合作夥伴'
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
    const heading = escapeHtml(config.heading || '策略合作與友站夥伴');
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
    container.innerHTML =
      '<div class="partner-dropdown-heading px-5 pt-2.5 pb-1.5 text-[11px] uppercase tracking-[0.14em] font-medium">' + heading + '</div>' +
      itemsHtml;
  }

  function renderMobilePartnerItems(container, config) {
    const links = Array.isArray(config.links) ? config.links : [];
    container.innerHTML = links.map((item) => {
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
    const label = escapeHtml(config.label || '友站連結');
    const desktopNav = header.querySelector('nav.hidden');
    let desktopPanel = null;
    if (desktopNav && !desktopNav.querySelector('[data-partner-links="desktop"]')) {
      desktopNav.classList.add('has-partner-links');
      const wrapper = document.createElement('div');
      wrapper.className = 'relative group py-2 partner-nav-dropdown';
      wrapper.setAttribute('data-partner-links', 'desktop');
      wrapper.innerHTML =
        '<button type="button" class="inline-flex items-center gap-1 hover:text-matte-charcoal transition-colors focus:outline-none" aria-haspopup="true" aria-expanded="false">' +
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

      const ctaLink = desktopNav.querySelector('a.rounded-full, a.bg-matte-charcoal, a.bg-enzo-dark');
      const themeBtn = desktopNav.querySelector('[data-theme-toggle="desktop"]');
      const insertBeforeEl = ctaLink || themeBtn || null;
      if (insertBeforeEl) {
        desktopNav.insertBefore(wrapper, insertBeforeEl);
      } else {
        desktopNav.appendChild(wrapper);
      }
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
      fetch('/data/partner-links.json', { cache: 'no-cache' })
        .then((res) => (res.ok ? res.json() : null))
        .then((remote) => {
          if (!remote || !Array.isArray(remote.links) || !remote.links.length) return;
          if (desktopPanel) renderDesktopPartnerItems(desktopPanel, remote);
          if (mobilePanel) renderMobilePartnerItems(mobilePanel, remote);
        })
        .catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('header');
    if (header) {
      // Desktop nav toggle (next to 線上表單 CTA)
      const desktopNav = header.querySelector('nav.hidden');
      if (desktopNav && !desktopNav.querySelector('[data-theme-toggle="desktop"]')) {
        const desktopBtn = createToggleButton(false);
        desktopNav.appendChild(desktopBtn);
      }

      // Partner / friendly site links dropdown (desktop + mobile)
      injectPartnerLinks(header, DEFAULT_PARTNER_CONFIG);

      // Mobile bar toggle (next to hamburger button)
      const mobileMenuBtn = document.getElementById('mobile-menu-btn');
      if (mobileMenuBtn && mobileMenuBtn.parentElement && !header.querySelector('[data-theme-toggle="mobile"]')) {
        const mobileWrapper = document.createElement('div');
        mobileWrapper.className = 'flex items-center gap-2 lg:hidden';
        const mobileBtn = createToggleButton(true);
        mobileMenuBtn.parentElement.insertBefore(mobileWrapper, mobileMenuBtn);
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
