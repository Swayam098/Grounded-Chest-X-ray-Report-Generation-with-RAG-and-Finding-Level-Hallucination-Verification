import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ['class', ':root.dark'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        'surface-2': 'var(--surface-2)',
        border: 'var(--border)',
        text: 'var(--text)',
        'text-muted': 'var(--text-muted)',
        primary: {
          DEFAULT: 'var(--primary)',
          hover: 'var(--primary-hover)',
          soft: 'var(--primary-soft)',
        },
        'focus-ring': 'var(--focus-ring)',
        status: {
          supported: {
            fg: 'var(--status-supported-fg)',
            bg: 'var(--status-supported-bg)',
            border: 'var(--status-supported-border)',
          },
          uncertain: {
            fg: 'var(--status-uncertain-fg)',
            bg: 'var(--status-uncertain-bg)',
            border: 'var(--status-uncertain-border)',
          },
          removed: {
            fg: 'var(--status-removed-fg)',
            bg: 'var(--status-removed-bg)',
            border: 'var(--status-removed-border)',
          },
          info: {
            fg: 'var(--status-info-fg)',
            bg: 'var(--status-info-bg)',
            border: 'var(--status-info-border)',
          },
        },
      },
      borderRadius: {
        control: '6px',
        card: '10px',
        modal: '14px',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      fontSize: {
        '12': '12px',
        '13': '13px',
        '14': '14px',
        '15': '15px',
        '16': '16px',
        '20': '20px',
        '24': '24px',
        '32': '32px',
      },
    },
  },
  plugins: [],
}

export default config