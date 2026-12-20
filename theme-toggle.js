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

  document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('header');
    if (header) {
      // Desktop nav toggle (next to 線上表單 CTA)
      const desktopNav = header.querySelector('nav.hidden');
      if (desktopNav && !desktopNav.querySelector('[data-theme-toggle="desktop"]')) {
        const desktopBtn = createToggleButton(false);
        desktopNav.appendChild(desktopBtn);
      }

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
