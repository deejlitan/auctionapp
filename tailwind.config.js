/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        bg: '#ffffff',
        surface: '#f7f8fa',
        'surface-2': '#eef1f5',
        border: '#e2e6ec',
        'border-strong': '#c9d0d9',
        text: '#1a1f29',
        'text-muted': '#5b6573',
        'text-faint': '#8a93a1',
        brand: {
          DEFAULT: '#1f5eab',
          hover: '#174a89',
          tint: '#eaf1fb',
        },
        success: '#0f7a3a',
        danger: '#b1361c',
        warning: '#a06410',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 24, 40, 0.04), 0 1px 3px rgba(16, 24, 40, 0.04)',
        focus: '0 0 0 3px rgba(31, 94, 171, 0.18)',
      },
    },
  },
  plugins: [],
};
