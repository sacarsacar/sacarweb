#!/usr/bin/env node
/**
 * Starts a portfolio entry from a live Google Play listing.
 *   npm run add-app -- com.himalayancodeworks.powerkit [id]
 * Fills in only what the listing proves: link, store facts, screenshots. The entry is a
 * placeholder ("Case study soon", no page on the main site) until someone writes the text.
 * Next steps: docs/UPDATING.md. Needs cwebp (brew install webp).
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { fetchListing, packageOf } from './play.mjs'

const root = join(import.meta.dirname, '..')
const path = (f) => join(root, 'src/data', f)
const read = (f) => JSON.parse(readFileSync(path(f), 'utf8'))
const save = (f, v) => writeFileSync(path(f), JSON.stringify(v, null, 1) + '\n')
const stop = (msg) => { console.error(`add-app: ${msg}`); process.exit(1) }

const [arg, givenId] = process.argv.slice(2)
if (!arg) stop('give a package name or a Google Play link')
const pkg = arg.startsWith('http') ? packageOf(arg) : arg
if (!/^\w+(\.\w+)+$/.test(pkg ?? '')) stop(`"${arg}" is not a package name or a Google Play link`)

const id = givenId ?? pkg.split('.').pop().toLowerCase().replace(/_/g, '-')
if (!/^[a-z0-9-]+$/.test(id)) stop(`id "${id}" may only hold a-z, 0-9 and -`)
const projects = read('projects.json')
const shots = read('shots.json')
if (projects.some((p) => packageOf(p.play) === pkg)) stop(`${pkg} is already in projects.json`)
if (projects.some((p) => p.id === id) || shots[id]) stop(`the id "${id}" is taken; pass another one as the second argument`)

const app = await fetchListing(pkg)
if (!app) stop(`${pkg} has no public Google Play listing`)

const names = []
for (const [i, url] of app.screenshots.slice(0, 8).entries()) {
  const name = `screen-${i + 1}`
  const res = await fetch(`${url}=w1800`)
  if (!res.ok) stop(`screenshot ${i + 1} answered ${res.status}`)
  const png = join(root, `.${id}.png`)
  writeFileSync(png, Buffer.from(await res.arrayBuffer()))
  for (const [size, width] of [['tex', 512], ['full', 900]]) {
    const dir = join(root, 'public/shots', size, id)
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    execFileSync('cwebp', ['-quiet', '-q', '80', '-resize', String(width), '0', png, '-o', join(dir, `${name}.webp`)])
  }
  rmSync(png)
  names.push(name)
}

const { title, publisher, category, free, privacy } = app
const today = new Date().toISOString().slice(0, 10)
projects.push({
  id,
  title: title.split(':')[0].trim(),
  category: app.description.replace(/\.$/, ''),
  status: 'completed',
  placeholder: true,
  ...(names.length && { image: `/assets/projects-screenshots/${id}/${names[0]}.webp` }),
  play: `https://play.google.com/store/apps/details?id=${pkg}`,
  frontend: [],
  backend: [],
  summary: '',
  details: [],
  platforms: ['mobile'],
  context: 'personal',
  contextAssumed: true,
  store: { title, publisher, category, free, privacy, verified: today },
})
if (names.length) shots[id] = names
save('projects.json', projects)
save('shots.json', shots)

console.log(`✓ added "${id}" (${title}, by ${publisher}) with ${names.length} screenshots.
Still to do in src/data/projects.json (see docs/UPDATING.md):
  - category: shorten to two or three words, like "Task manager"
  - context: "personal" or "work", then remove "contextAssumed"
  - frontend, summary, details: from the app's own document, then remove "placeholder"`)
