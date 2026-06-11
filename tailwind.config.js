/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,html}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Custom branding colors for Pioneer companies
        openai: '#000000',
        anthropic: '#cc9966', // warm tone
        google: '#4285F4',
        meta: '#0668E1',
        microsoft: '#00A4EF',
        perplexity: '#13C2C2',
        xai: '#1A1A1A',
        mistral: '#F15A24',
        cohere: '#3A2E2B',
        huggingface: '#FFD21E',
      }
    },
  },
  plugins: [],
}
