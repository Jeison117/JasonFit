/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0B0B0C',
        surface: '#141416',
        subtle: '#1C1C20',
        hairline: '#26262B',
        ink: '#F4F4F5',
        stone: '#9A9AA3',
        terracotta: '#E8613C',
        protein: '#4E8CC2',
        carbs: '#DCA048',
        fat: '#9A7EC2',
        success: '#3EA363',
        danger: '#E05A4F',
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        card: '14px',
        sheet: '20px',
      },
      boxShadow: {
        sheet: '0 -8px 30px rgba(0, 0, 0, 0.55)',
        nav: '0 -1px 0 #26262B, 0 -4px 16px rgba(0, 0, 0, 0.4)',
      },
    },
  },
  plugins: [],
};
