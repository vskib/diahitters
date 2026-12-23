/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        royal: '#0047AB',
        navy: '#002E6E',
        midnight: '#001A40',
        arena: '#020F28',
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
        display: ['"Barlow Semi Condensed"', 'Impact', 'sans-serif'],
        // -apple-system is San Francisco. Only Apple devices know that name; the rest use Inter.
        sans: ['-apple-system', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
}
