#!/usr/bin/env node
/**
 * Second half of `npm run build`, after Vite. Writes into dist/:
 *   index.html          the app's first screen as HTML, so it can be read before (or without) JavaScript
 *   notes/<slug>/       one page per content/notes/*.md, and /notes/ once there is one
 *   404.html            shown by GitHub Pages for any unknown address
 *   sitemap.xml
 * Titles, descriptions, share previews and structured data for all of them are here.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { marked } from 'marked'

const root = join(import.meta.dirname, '..')
const dist = join(root, 'dist')
const SITE = 'https://sakarchaulagain.com.np'
const stop = (msg) => { console.error(`build-pages: ${msg}`); process.exit(1) }

// What the app asks the browser for while rendering, answered as a typical visitor's would:
// WebGL works, no preference saved. index.css and the <noscript> style cover the rest.
globalThis.document = {
  documentElement: { dataset: {} },
  createElement: () => ({ getContext: () => ({}) }),
}
globalThis.matchMedia = () => ({ matches: false })
globalThis.localStorage = { getItem: () => null }

const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { default: App } = await vite.ssrLoadModule('/src/App.jsx')
const data = await vite.ssrLoadModule('/src/data/index.js')
const appHtml = renderToString(createElement(App))
await vite.close()

const { profile, experience, socials, liveSites, miniProjects, kindCounts, MAIN_SITE } = data
const job = experience.find((e) => /present/i.test(e.period))
const person = { '@id': `${MAIN_SITE}/#person` } // the same id on both sites: one person
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

const template = readFileSync(join(dist, 'index.html'), 'utf8')
for (const part of ['<title>', '<!--head', '<div id="root"></div>']) if (!template.includes(part)) stop(`dist/index.html has no ${part}`)

/** One page: the template's head with this page's tags, and its body. Only the home page runs the app. */
function page({ path, title, description, type = 'website', index = true, graph, body }) {
  const url = SITE + path
  const tags = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    index ? `<link rel="canonical" href="${url}" />` : '<meta name="robots" content="noindex" />',
    ...(index ? Object.entries({
      'og:type': type, 'og:site_name': profile.name, 'og:locale': 'en_US', 'og:url': url,
      'og:title': title, 'og:description': description,
      // Rendered by scripts/brand-assets.mjs. JPEG, because LinkedIn ignores WebP.
      'og:image': `${SITE}/og.jpg`, 'og:image:width': '1200', 'og:image:height': '630',
      'og:image:alt': `${profile.name}: app screenshots over a night-sky mountain range`,
    }).map(([k, v]) => `<meta property="${k}" content="${esc(v)}" />`) : []),
    '<meta name="twitter:card" content="summary_large_image" />',
    '<meta name="twitter:site" content="@SacarSakar" />',
    graph && `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean).join('\n    ')

  // Functions as replacements: "$&" in someone's text must stay text.
  let html = template
    .replace(/<title>[^<]*<\/title>\s*<!--head[\s\S]*?-->/, () => tags)
    // email_off: Cloudflare otherwise turns mailto links into ones that need JavaScript and answer 404 to crawlers.
    .replace('<div id="root"></div>', () => `<!--email_off-->${path === '/' ? `<div id="root">${body}</div>` : body}<!--/email_off-->`)
  if (path !== '/') html = html.replace(/\s*<script type="module"[^>]*><\/script>|\s*<link rel="modulepreload"[^>]*>/g, '')
  return html
}

const write = (file, html) => {
  mkdirSync(join(dist, file, '..'), { recursive: true })
  writeFileSync(join(dist, file), html)
}

// --- home ----------------------------------------------------------------------------
const games = liveSites.filter((p) => p.kind === 'game')
write('index.html', page({
  path: '/',
  title: `${profile.name} — Games, Flutter packages, experiments`,
  description: `The playground of ${profile.name}, a Flutter developer in Kathmandu: ${games.length} browser games, ${kindCounts.package} Flutter packages, live web apps and early work from 2022.`,
  graph: [
    {
      '@type': 'Person', ...person,
      name: profile.name, jobTitle: profile.role, url: MAIN_SITE, image: `${SITE}/me-avatar.webp`,
      address: { '@type': 'PostalAddress', addressLocality: 'Kathmandu', addressCountry: 'NP' },
      ...(job && { worksFor: { '@type': 'Organization', name: job.company, url: job.website } }),
      sameAs: [`${SITE}/`, ...socials.map((s) => s.url)],
    },
    { '@type': 'WebSite', '@id': `${SITE}/#website`, name: profile.name, url: `${SITE}/`, inLanguage: 'en', publisher: person },
    {
      '@type': 'ItemList', name: 'Games to play in the browser',
      itemListElement: games.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.title, url: p.live })),
    },
  ],
  body: appHtml,
}))

// --- pages without the app ---------------------------------------------------------------
const shell = (main) => `
    <header class="wrap flex items-center justify-between border-b border-line py-4">
      <a href="/" class="label py-2 text-fg hover:text-accent">${esc(profile.name)}</a>
      <a href="${MAIN_SITE}" class="label py-2 hover:text-accent">Portfolio ↗</a>
    </header>
    <main class="wrap min-h-[70dvh] py-16 md:py-24">${main}</main>
    <footer class="wrap border-t border-line py-8"><p class="label">© ${new Date().getFullYear()} ${esc(profile.name)}</p></footer>`
const H1 = 'class="max-w-3xl font-display text-[clamp(2rem,6vw,4rem)] leading-[0.98]"'

// --- notes -----------------------------------------------------------------------------
const dir = join(root, 'content/notes')
const DATE = /^\d{4}-\d\d-\d\d$/
const notes = readdirSync(dir).filter((f) => /^[^_].*\.md$/.test(f)).map((file) => {
  const [, head, text] = readFileSync(join(dir, file), 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? stop(`${file} needs the lines between --- at the top, see _template.md`)
  const meta = Object.fromEntries(head.split('\n').map((l) => l.match(/^(\w+):\s*(.*)$/)?.slice(1)).filter(Boolean))
  const slug = file.slice(0, -3)
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) stop(`${file}: the name may only hold a-z, 0-9 and single dashes`)
  if (!meta.title || !meta.description) stop(`${file} needs a title and a description`)
  if (!DATE.test(meta.date) || (meta.updated && !DATE.test(meta.updated))) stop(`${file}: dates are written YYYY-MM-DD`)
  return { ...meta, slug, path: `/notes/${slug}/`, html: marked.parse(text) }
}).sort((a, b) => b.date.localeCompare(a.date))

const time = (d) => `<time datetime="${d}">${new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time>`
for (const n of notes) {
  write(`${n.path.slice(1)}index.html`, page({
    path: n.path, title: `${n.title} | ${profile.name}`, description: n.description, type: 'article',
    graph: [{
      '@type': 'BlogPosting', headline: n.title, description: n.description, url: SITE + n.path,
      datePublished: n.date, dateModified: n.updated ?? n.date, author: { '@type': 'Person', ...person, name: profile.name, url: MAIN_SITE },
    }],
    body: shell(`<p class="label mb-4"><a href="/notes/" class="hover:text-accent">Notes</a> · ${time(n.date)}${n.updated ? ` · updated ${time(n.updated)}` : ''}</p>
      <h1 ${H1}>${esc(n.title)}</h1>
      <article class="note mt-10">${n.html}</article>`),
  }))
}
if (notes.length) {
  write('notes/index.html', page({
    path: '/notes/', title: `Notes | ${profile.name}`,
    description: `Development notes by ${profile.name}, Flutter developer in Kathmandu: ${notes.length === 1 ? 'one note' : `${notes.length} notes`} so far, newest first.`,
    graph: [{ '@type': 'Blog', name: `Notes by ${profile.name}`, url: `${SITE}/notes/`, author: person }],
    body: shell(`<h1 ${H1}>Notes</h1><ul class="mt-10 max-w-2xl divide-y divide-line">${notes.map((n) => `
      <li><a href="${n.path}" class="block py-6 hover:text-accent"><span class="block font-display text-2xl">${esc(n.title)}</span>
        <span class="mt-2 block text-muted">${esc(n.description)}</span><span class="label mt-3 block">${time(n.date)}</span></a></li>`).join('')}</ul>`),
  }))
}

// --- 404 and sitemap ----------------------------------------------------------------------
write('404.html', page({
  path: '/404', title: `Page not found | ${profile.name}`, description: 'This address does not exist.', index: false,
  body: shell(`<p class="label">404</p>
      <h1 ${H1.replace('class="', 'class="mt-3 ')}>Nothing lives at this address.</h1>
      <p class="mt-6 max-w-xl text-muted">It may have moved, or the link has a typo. The games and experiments are on the start page; every app has its own page on the portfolio.</p>
      <p class="mt-8 flex flex-wrap gap-3"><a href="/" class="chip">Start page</a><a href="${MAIN_SITE}/projects" class="chip">All apps, on sakarc.com.np ↗</a></p>`),
}))

const urls = [['/'], ['/legacy/mini-projects/'], ...(notes.length ? [['/notes/']] : []), ...notes.map((n) => [n.path, n.updated ?? n.date])]
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([path, date]) => `  <url><loc>${SITE}${path}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`)

// The point of all this: the text is in the file. An empty page here would go live unnoticed.
const built = readFileSync(join(dist, 'index.html'), 'utf8')
if (!/<h1/.test(built) || !built.includes(data.orderedProjects[0].title)) stop('the home page was rendered without its content')
console.log(`✓ pages: home (${Math.round(built.length / 1024)} KB), ${notes.length} note(s), 404, sitemap with ${urls.length} address(es)`)
