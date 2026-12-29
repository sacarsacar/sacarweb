#!/usr/bin/env node
/**
 * Is what the portfolio says about the stores still true? Changes nothing on the web.
 *   npm run check:stores             every project and mini-project link opens; live apps missing from the portfolio
 *   npm run check:stores -- --write  also saves the Play facts as "store" in projects.json
 * Exits 1 on a dead link. Apps missing from the portfolio are listed, not an error.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { linksOf } from '../src/data/shared.js'
import { fetchListing, packageOf, studioApps } from './play.mjs'

const file = join(import.meta.dirname, '../src/data/projects.json')
const projects = JSON.parse(readFileSync(file, 'utf8'))
const mini = JSON.parse(readFileSync(join(file, '../mini-projects.json'), 'utf8'))
const write = process.argv.includes('--write')
const today = new Date().toISOString().slice(0, 10)
const dead = []

/** Bot walls (403, 429, 999) and server errors say nothing about the link: reported, not counted as dead. */
async function opens(url) {
  const apple = url.match(/apps\.apple\.com\/(\w\w)\/.*id(\d+)/)
  if (apple) {
    const res = await fetch(`https://itunes.apple.com/lookup?id=${apple[2]}&country=${apple[1]}`)
    return (await res.json()).resultCount > 0
  }
  const { status } = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })
  if (status >= 400 && ![404, 410].includes(status)) console.warn(`? ${status} (couldn't tell) ${url}`)
  return ![404, 410].includes(status)
}

for (const p of projects) {
  for (const { label, url } of [...linksOf(p), p.store?.privacy && { label: 'Privacy policy', url: p.store.privacy }].filter(Boolean)) {
    try {
      if (label === 'Google Play') {
        const app = await fetchListing(packageOf(url))
        if (!app) { dead.push(`${p.id}: ${label} ${url}`); continue }
        const { title, publisher, category, free, privacy } = app
        for (const [k, v] of Object.entries({ title, publisher, category, free, privacy })) {
          if (p.store && p.store[k] !== v) console.log(`~ ${p.id}: ${k} on Google Play is now "${v}" (saved: "${p.store[k]}")`)
        }
        if (write) p.store = { title, publisher, category, free, privacy, verified: today }
      } else if (!(await opens(url))) dead.push(`${p.id}: ${label} ${url}`)
    } catch (e) {
      console.warn(`? ${p.id}: ${label} couldn't be checked (${e.message})`)
    }
  }
}

for (const { title, url } of mini) {
  if (!(await opens(url).catch(() => true))) dead.push(`mini project ${title}: ${url}`)
}

if (write) {
  writeFileSync(file, JSON.stringify(projects, null, 1) + '\n')
  console.log(`Saved store facts for ${projects.filter((p) => p.store).length} apps.`)
}

// On the studio's page, but not part of this portfolio.
const NOT_HERE = ['com.himalayancodeworks.expertmobilesolutions']
const known = new Set([...projects.map((p) => packageOf(p.play)), ...NOT_HERE])
const missing = (await studioApps()).filter((id) => !known.has(id))
if (missing.length) {
  console.log(`\n${missing.length} live on Google Play but not in the portfolio:`)
  for (const id of missing) console.log(`  npm run add-app -- ${id.padEnd(48)} # ${(await fetchListing(id))?.title}`)
}

if (dead.length) {
  console.error(`\n✗ ${dead.length} dead link(s):\n  ${dead.join('\n  ')}`)
  process.exit(1)
}
console.log('\n✓ every project link opens')
