/** Reads public Google Play pages. Shared by check-stores.mjs and add-app.mjs. */
import puppeteer from 'puppeteer-core'

/** The studio's developer page: every app it has published. */
export const STUDIO_PAGE = 'https://play.google.com/store/apps/dev?id=6189216047639456670&hl=en&gl=US'
const UA = { 'User-Agent': 'Mozilla/5.0' }

export const packageOf = (url) => (url ? new URL(url).searchParams.get('id') : null)

const decode = (s) => s
  .replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

/** Listing HTML → the facts we store. Null when the page holds no app. */
export function parseListing(html) {
  const app = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)]
    .map((m) => { try { return JSON.parse(m[1]) } catch { return null } })
    .find((j) => j?.['@type'] === 'SoftwareApplication')
  if (!app) return null
  const privacy = html.match(/<a [^>]*href="([^"]+)"[^>]*aria-label="Privacy Policy /)?.[1]
  return {
    title: decode(app.name),
    publisher: decode(app.author?.name ?? ''),
    category: app.applicationCategory,
    free: Number(app.offers?.[0]?.price) === 0,
    privacy: privacy ? decode(privacy) : null,
    description: decode(app.description ?? ''),
    screenshots: [...new Set(
      [...html.matchAll(/<img src="(https:\/\/play-lh[^"=]+)=[^>]*alt="Screenshot /g)].map((m) => m[1])
    )],
  }
}

export async function fetchListing(pkg) {
  const res = await fetch(`https://play.google.com/store/apps/details?id=${pkg}&hl=en&gl=US`, { headers: UA })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Google Play answered ${res.status} for ${pkg}`)
  return parseListing(await res.text())
}

/** Package ids on the studio page. The list grows while scrolling, so it needs a real browser. */
export async function studioApps() {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
  })
  try {
    const page = await browser.newPage()
    await page.setViewport({ width: 1400, height: 12000 })
    await page.goto(STUDIO_PAGE, { waitUntil: 'networkidle2', timeout: 60000 })
    return await page.$$eval('a[href*="/store/apps/details?id="]', (as) =>
      [...new Set(as.map((a) => new URL(a.href).searchParams.get('id')))].sort())
  } finally {
    await browser.close()
  }
}
