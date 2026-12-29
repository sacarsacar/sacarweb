#!/usr/bin/env node
/**
 * Puts this repo's content into the main site's repo:  npm run sync [-- ../sakar_website]
 * package.json runs verify and export first. Copies data, project images and the CV;
 * commits nothing. The main site keeps its own portrait (me.webp).
 */
import { cpSync, existsSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const from = join(import.meta.dirname, '../portfolio-export')
const to = resolve(import.meta.dirname, '..', process.argv[2] ?? '../sakar_website')
if (!existsSync(join(to, 'src/data/projects.json'))) {
  console.error(`sync: ${to} doesn't look like the sakar_website repo`)
  process.exit(1)
}

for (const f of ['projects.json', 'profile.json']) cpSync(join(from, f), join(to, 'src/data', f))
rmSync(join(to, 'public/assets/projects'), { recursive: true })
cpSync(join(from, 'projects'), join(to, 'public/assets/projects'), { recursive: true })
cpSync(join(from, 'profile/cv.pdf'), join(to, 'public/assets/cv.pdf'))
console.log(`✓ content copied to ${to}. Next, there: npm run build`)
