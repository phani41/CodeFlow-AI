/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F8FAFC',
        surface: '#FFFFFF',
        primary: {
          DEFAULT: '#635BDB',
          hover: '#5249C9',
          soft: '#EEF0FF',
        },
        secondary: {
          DEFAULT: '#8B7CF6',
          soft: '#F3F1FF',
        },
        ink: '#172033',
        slate: {
          muted: '#64748B',
        },
        border: {
          DEFAULT: '#E5E7EB',
        },
        success: {
          DEFAULT: '#16A37A',
          soft: '#ECFDF5',
        },
        editor: {
          DEFAULT: '#111827',
          surface: '#1E293B',
          border: '#1F2937',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        card: '12px',
        panel: '14px',
        control: '10px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 14px rgba(15, 23, 42, 0.03)',
        elevated: '0 8px 28px rgba(15, 23, 42, 0.08), 0 2px 6px rgba(15, 23, 42, 0.04)',
      },
    },
  },
  plugins: [],
};
