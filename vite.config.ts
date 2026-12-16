import { defineConfig, type Plugin } from 'vite'

// Canonical site URL for social-share tags. On Vercel the production domain is
// provided automatically; set SITE_URL to override (e.g. a custom domain).
const site = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
).replace(/\/$/, '')

const siteUrl = (): Plugin => ({
  name: 'site-url',
  transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', site),
})

export default defineConfig({
  plugins: [siteUrl()],
  worker: { format: 'es' },
  build: { target: 'es2022', sourcemap: false },
})
