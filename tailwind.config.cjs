/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html","./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          300: '#8FD2FF',
          400: '#46A7FF',
          500: '#0A7BFF'
        },
        smoke: {
          300: '#BFC7CE',
          500: '#88939E'
        },
        silver: {
          100: '#F6F7F9',
          200: '#E6E9EE'
        }
      },
      boxShadow: {
        'brand-lg': '0 10px 30px rgba(10,123,255,0.18)'
      }
    }
  },
  plugins: []
}
