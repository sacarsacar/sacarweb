#!/usr/bin/env node
/** Google can change its page at any time: this pins what we read from it. */
import assert from 'node:assert/strict'
import { parseListing, packageOf } from './play.mjs'
import { slugOf, hasPage } from '../src/data/shared.js'

const html = `<script type="application/ld+json" nonce="x">{"@type":"SoftwareApplication","name":"A &amp; B: Notes","description":"It&#39;s small.","applicationCategory":"TOOLS","author":{"name":"Studio"},"offers":[{"price":"0"}]}</script>
<img src="https://play-lh.googleusercontent.com/icon=w48" alt="Icon image" />
<img src="https://play-lh.googleusercontent.com/one=w526-h296" srcset="x 2x" class="a" alt="Screenshot 1 of 2" />
<img src="https://play-lh.googleusercontent.com/two=w526-h296" alt="Screenshot 2 of 2" />
<a class="b" href="https://example.com/p?a=1&amp;b=2" target="_blank" aria-label="Privacy Policy https://example.com will open">`

assert.deepEqual(parseListing(html), {
  title: 'A & B: Notes', publisher: 'Studio', category: 'TOOLS', free: true, privacy: 'https://example.com/p?a=1&b=2', description: "It's small.",
  screenshots: ['https://play-lh.googleusercontent.com/one', 'https://play-lh.googleusercontent.com/two'],
})
assert.equal(parseListing('<html>not found</html>'), null)
assert.equal(packageOf('https://play.google.com/store/apps/details?id=a.b.c&hl=en'), 'a.b.c')
assert.equal(slugOf({ id: 'Multi_Cloud' }), 'multi-cloud')
assert.equal(slugOf({ id: 'x', slug: 'own' }), 'own')
assert.equal(hasPage({ details: ['Heading', 'Too short.'] }), false)
assert.equal(hasPage({ details: ['word '.repeat(120) + '.'] }), true)
assert.equal(hasPage({ placeholder: true, details: ['word '.repeat(120) + '.'] }), false)
console.log('✓ store page parsing and page rules: 8 assertions passed')
