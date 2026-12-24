/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        royal: '#0047AB',
        navy: '#002E6E',
        midnight: '#001A40',
        gold: '#FFD700',
        ink: '#0F172A',
        muted: '#475569',
        paper: '#F8FAFC',
        mist: '#EAF2FF',
        haze: '#F0F6FF',
        line: '#DCE4EF',
        rule: '#E3EAF2',
        field: '#CBD5E1',
        thead: '#EEF3F9'
      },
      fontFamily: {
        display: ['"Archivo Display"', 'Impact', 'sans-serif'],
        sans: ['Archivo', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      // The same easing as --t-ease in transitions.css, for every transition-* class.
      transitionDuration: { DEFAULT: '200ms' },
      transitionTimingFunction: { DEFAULT: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    }
  },
  plugins: []
}
