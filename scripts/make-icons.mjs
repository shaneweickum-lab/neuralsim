// Regenerates the PNG icons and social card from public/favicon.svg. Needs Playwright (not a project dependency):
//   npx --yes -p playwright node scripts/make-icons.mjs
import { chromium } from 'playwright'
import fs from 'node:fs'

const svg = fs.readFileSync('public/favicon.svg', 'utf8')
const browser = await chromium.launch()
const shot = async (file, w, h, html) => {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.setContent(`<body style="margin:0;background:#090d13">${html}</body>`)
  await page.screenshot({ path: `public/${file}` })
  await page.close()
}
const icon = (s, pad) => `<div style="width:${s}px;height:${s}px;display:grid;place-items:center;background:#090d13"><div style="width:${s - 2 * pad}px">${svg.replace('<svg ', `<svg width="${s - 2 * pad}" `)}</div></div>`
await shot('icon-192.png', 192, 192, icon(192, 20))
await shot('icon-512.png', 512, 512, icon(512, 56))
await shot('apple-touch-icon.png', 180, 180, icon(180, 0))
await shot('og.png', 1200, 630, `<div style="width:1200px;height:630px;display:flex;align-items:center;gap:56px;padding:0 90px;box-sizing:border-box;font-family:system-ui,sans-serif;color:#e2eaf3;background:radial-gradient(ellipse at top left,#16283a,#090d13 65%)"><div style="width:280px">${svg.replace('<svg ', '<svg width="280" ')}</div><div><div style="font:600 22px ui-monospace,monospace;letter-spacing:4px;color:#72e9c9">NEURAL NETWORK LABS</div><div style="font-size:96px;font-weight:700;line-height:1.05;margin-top:14px">NeuralSim</div><div style="font-size:34px;color:#93a5b7;margin-top:18px;max-width:640px">See a network think. Touch it. Break it.</div></div></div>`)
await browser.close()
