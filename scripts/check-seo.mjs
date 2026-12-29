#!/usr/bin/env node
/**
 * Reads a site the way a crawler without JavaScript does and reports what is wrong.
 *   npm run check:seo -- https://www.sakarc.com.np
 *   npm run check:seo -- http://localhost:3000        a local build, before it goes live
 * Starts from sitemap.xml, follows every link inside the site. Exit code 1 on problems.
 */
const base = process.argv[2]?.replace(/\/$/, '')
if (!base) { console.error('check-seo: give the address of the site'); process.exit(1) }

const problems = []
const bad = (where, what) => problems.push(`${where}: ${what}`)
const get = async (url) => {
  const res = await fetch(url, { redirect: 'manual' })
  return { status: res.status, html: await res.text() }
}
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map((m) => [m[1].toLowerCase(), decode(m[2])]))
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((m) => attrs(m[0]))

const robots = await get(`${base}/robots.txt`)
if (robots.status !== 200) bad('/robots.txt', `answers ${robots.status}`)
if (/^disallow:\s*\/\s*$/im.test(robots.html)) bad('/robots.txt', 'blocks the whole site')
if (!/^sitemap:/im.test(robots.html)) bad('/robots.txt', 'does not name the sitemap')

const sitemap = await get(`${base}/sitemap.xml`)
const listed = [...sitemap.html.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
if (!listed.length) { console.error(`✗ no sitemap at ${base}/sitemap.xml`); process.exit(1) }
const live = new URL(listed[0]).origin // the pages always name the live address, even in a local build
const local = (url) => base + url.slice(live.length)
const same = (a, b) => a.replace(/\/$/, '') === b.replace(/\/$/, '')

const seen = { title: new Map(), description: new Map() }
const links = new Map() // path -> a page that links to it
for (const url of listed) {
  const at = new URL(url).pathname
  const { status, html } = await get(local(url))
  if (status !== 200) { bad(at, `is in the sitemap but answers ${status}`); continue }

  const metas = tags(html, 'meta')
  const meta = (n) => metas.find((m) => m.name === n || m.property === n)?.content
  const title = decode(html.match(/<title[^>]*>([^<]*)<\/title>/)?.[1] ?? '')
  const description = meta('description') ?? ''
  if (title.length < 10 || title.length > 70) bad(at, `title has ${title.length} characters: "${title}"`)
  if (description.length < 50 || description.length > 160) bad(at, `description has ${description.length} characters`)
  for (const [k, v] of [['title', title], ['description', description]]) {
    if (seen[k].has(v)) bad(at, `same ${k} as ${seen[k].get(v)}`)
    seen[k].set(v, at)
  }

  const canonicals = tags(html, 'link').filter((l) => l.rel === 'canonical').map((l) => l.href)
  if (canonicals.length !== 1 || !same(canonicals[0], url)) bad(at, `canonical is ${canonicals.join(', ') || 'missing'}`)
  if (metas.some((m) => /robots|googlebot/.test(m.name) && /noindex/.test(m.content))) bad(at, 'is in the sitemap but says noindex')
  for (const p of ['og:title', 'og:description', 'og:url', 'og:image']) if (!meta(p)) bad(at, `no ${p}`)
  if (meta('og:image')?.startsWith(live)) links.set(meta('og:image').slice(live.length), at)

  const text = html.replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/gi, ' ')
  const h1 = text.match(/<h1\b/gi)?.length ?? 0
  if (h1 !== 1) bad(at, `${h1} h1 headings`)
  const words = text.replace(/^[\s\S]*<body/i, '<body').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length
  if (words < 40) bad(at, `only ${words} words without JavaScript`)
  for (const img of text.match(/<img\b[^>]*>/gi) ?? []) if (!/\salt(=|\s|>)/i.test(img)) bad(at, `image without alt: ${attrs(img).src}`)

  const blocks = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1])
  if (!blocks.length) bad(at, 'no structured data')
  for (const b of blocks) {
    try { if (!JSON.parse(b)['@context']) bad(at, 'structured data without @context') } catch { bad(at, 'structured data is not valid JSON') }
  }

  for (const { href } of tags(text, 'a')) {
    if (!href) continue
    const to = new URL(href, url)
    if (to.origin === live) links.set(to.pathname, at)
  }
}

const sitemapPaths = new Set(listed.map((u) => new URL(u).pathname))
for (const [path, from] of links) {
  if (sitemapPaths.has(path)) continue
  const { status } = await get(base + path)
  if (status !== 200) bad(from, `links to ${path}, which answers ${status}`)
}
for (const path of sitemapPaths) if (path !== '/' && !links.has(path)) bad(path, 'no page links to it')

const missing = await get(`${base}/no-such-page-${Date.now()}`)
// GitHub Pages answers with 404.html; `vite preview` answers with nothing, so read the file.
if (missing.status === 404 && !missing.html) missing.html = (await get(`${base}/404.html`)).html
if (missing.status !== 404) bad('404 page', `an unknown address answers ${missing.status}`)
if (!/<h1\b/i.test(missing.html) || !/<a\b[^>]*href="[^"]*\/[^"]*"/i.test(missing.html)) bad('404 page', 'needs a heading and a link back')

if (problems.length) {
  console.error(`✗ ${base}: ${problems.length} problem(s) on ${listed.length} page(s)\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
console.log(`✓ ${base}: ${listed.length} page(s), ${links.size} internal links, no problems`)
