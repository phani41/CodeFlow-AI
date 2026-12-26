/** @type {import('tailwindcss').Config} */
export default { content: ['./index.html', './src/**/*.{ts,tsx}'], theme: { extend: { colors: { ink: '#111318', panel: '#191c23', line: '#292d37', muted: '#9aa0ae', brand: '#a8e66a', sky: '#7bc9e8' }, fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui'] }, boxShadow: { soft: '0 16px 55px rgba(12,15,20,.14)' } } }, plugins: [] };
