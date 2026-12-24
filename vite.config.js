import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Link previews need the picture's full address, which Vercel provides during a build.
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL
const fullImageAddress = {
  name: 'full-image-address',
  transformIndexHtml: html =>
    site
      ? html.replace('content="/images/share.png"', `content="https://${site}/images/share.png"`)
      : html
}

export default defineConfig({
  plugins: [react(), fullImageAddress],
  server: { port: 5173, open: true }
})
