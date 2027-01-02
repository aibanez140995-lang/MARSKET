/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './index.html',
    './js/**/*.js'
  ],
  safelist: [
    {
      pattern: /(bg|text|border)-(mars-(cyan|magenta|pink|pink-soft|yellow|green|bg|card|border)|amber-400|red-400|red-500|red-600|slate-(200|300|400|500|600|700|800|900|950))/
    },
    {
      pattern: /(bg|border)-(mars-(cyan|magenta|pink|pink-soft|yellow|green|border)|red-950)\/(10|20|30|40|50|60|70|80|90)/
    },
    'tab-active',
    'company-header-title',
    'glow-cyan',
    'terminal-border',
    'break-words',
    'truncate-line',
    'table-responsive-container',
    'overflow-x-auto',
    'whitespace-nowrap',
    'min-h-[44px]',
    'min-w-[44px]'
  ],
  theme: {
    extend: {
      colors: {
        'mars-bg': '#05070f',
        'mars-card': '#0b1120',
        'mars-border': '#1e293b',
        'mars-cyan': '#00f0ff',
        'mars-magenta': '#ff0055',
        'mars-pink': '#ff2a85',
        'mars-pink-soft': '#ff66a8',
        'mars-yellow': '#ffb703',
        'mars-green': '#00ff66'
      },
      fontSize: {
        'xs': ['0.8125rem', { lineHeight: '1.35rem' }]
      },
      fontFamily: {
        'orbitron': ['Orbitron', 'Segoe UI', 'Roboto', 'sans-serif'],
        'sans': ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        'mono': ['Cascadia Mono', 'Consolas', 'SF Mono', 'Segoe UI Mono', 'Roboto Mono', 'Courier New', 'monospace']
      },
      boxShadow: {
        'neon-cyan': '0 0 15px rgba(0, 240, 255, 0.4)',
        'neon-magenta': '0 0 15px rgba(255, 0, 85, 0.4)',
        'neon-pink': '0 0 15px rgba(255, 42, 133, 0.35)',
        'neon-green': '0 0 15px rgba(0, 255, 102, 0.4)'
      }
    }
  },
  plugins: []
};
