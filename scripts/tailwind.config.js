/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./*.html",
    "./en/*.html",
    "./theme-toggle.js",
    "./admin-modules/*.js"
  ],
  theme: {
    extend: {
      colors: {
        'arch-gray': '#F6F6F4',
        'matte-charcoal': '#1C1C1E',
        'slate-warm': '#6E6E73',
        'aluminum': '#C7C7CC',
        'amber-glow': '#B88A5A',
        enzo: {
          white: '#FFFFFF',
          bg: '#F6F6F4',
          dark: '#1C1C1E',
          slate: '#6E6E73',
          silver: '#C7C7CC',
          border: '#E5E5E7',
          amber: '#B88A5A',
        }
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', '"PingFang TC"', '"Noto Sans CJK TC"', '"Microsoft JhengHei"', 'Roboto', 'sans-serif'],
      },
      letterSpacing: {
        logo: '0.18em',
      }
    }
  },
  plugins: []
};
