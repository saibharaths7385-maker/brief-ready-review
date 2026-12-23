/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#17212f',
        muted: '#627084',
        canvas: '#f7f8fa',
        line: '#e3e8ef',
        brand: '#3657c8',
        'brand-dark': '#2443a7',
        mint: '#dff4ec',
        amber: '#fff2cf'
      },
      boxShadow: {
        card: '0 8px 30px rgba(31, 47, 71, .06)'
      }
    }
  },
  plugins: []
};

