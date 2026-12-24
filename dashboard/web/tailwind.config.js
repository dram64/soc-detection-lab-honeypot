/** @type {import('tailwindcss').Config} */
// Colors are CSS variables (src/styles/index.css) so both themes share classes.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        page: 'var(--page)',
        panel: 'var(--panel)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        line: 'var(--line)',
        link: 'var(--link)',
        mark: 'var(--mark)',
      },
      fontFamily: {
        display: ['Archivo', 'Arial Black', 'Arial', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
