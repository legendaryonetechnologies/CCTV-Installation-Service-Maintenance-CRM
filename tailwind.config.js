/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['"Manrope"', '"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        background: 'var(--bg-main)',
        surface: 'var(--bg-surface)',
        'surface-secondary': 'var(--bg-secondary)',
        'surface-elevated': 'var(--bg-elevated)',
        sidebar: 'var(--bg-sidebar)',
        border: 'var(--border-color)',
        foreground: 'var(--text-primary)',
        'foreground-secondary': 'var(--text-secondary)',
        muted: 'var(--text-muted)',
        primary: {
          DEFAULT: 'var(--color-primary)',
          foreground: '#FFFFFF',
          soft: 'var(--bg-highlight)',
        },
        navy: '#101C32',
        steel: '#536B89',
        cyan: {
          DEFAULT: 'var(--color-cyan)',
          soft: 'var(--color-cyan-soft)',
        },
        success: {
          DEFAULT: 'var(--color-success)',
          soft: 'var(--color-success-soft)',
        },
        warning: {
          DEFAULT: 'var(--color-warning)',
          soft: 'var(--color-warning-soft)',
        },
        critical: {
          DEFAULT: 'var(--color-critical)',
          soft: 'var(--color-critical-soft)',
        },
        info: {
          DEFAULT: 'var(--color-info)',
          soft: 'var(--color-info-soft)',
        },
        pending: {
          DEFAULT: 'var(--color-pending)',
          soft: 'var(--color-pending-soft)',
        },
        inactive: {
          DEFAULT: 'var(--color-inactive)',
          soft: 'var(--color-inactive-soft)',
        },
      },
      borderRadius: {
        lg: '12px',
        md: '8px',
        sm: '6px',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(16, 28, 50, 0.05)',
        elevated: '0 4px 16px -2px rgba(16, 28, 50, 0.08), 0 2px 4px -2px rgba(16, 28, 50, 0.04)',
      },
    },
  },
  plugins: [],
};
