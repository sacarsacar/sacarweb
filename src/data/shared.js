/**
 * Facts and rules used by the site (src/data/index.js) and by the Node scripts.
 * No JSON imports here, so both Vite and plain Node can load it.
 */

export const profile = {
  name: 'Sakar Chaulagain',
  role: 'Flutter Developer',
  place: 'Kathmandu, Nepal',
  email: 'info@sakarc.com.np', // forwarded by Cloudflare Email Routing; the private inbox is never named here
  formId: '9cd6fe97124d920bdfe944153997655d', // FormSubmit's alias for the private inbox; both contact forms post to it
  thesis: 'Apps that keep working when the network doesn’t.',
  cv: '/cv.pdf',
}

/** The professional portfolio. It owns the case-study pages and the full work history. */
export const MAIN_SITE = 'https://www.sakarc.com.np'

/** Source data uses short keys; a few have no skills.json entry (and one is misspelled). */
const LABEL = {
  sqlite: 'SQLite', node: 'Node.js', postgres: 'PostgreSQL', hive: 'Hive',
  auth0: 'Auth0', go: 'Go', sockerio: 'Socket.io', js: 'JavaScript',
  ts: 'TypeScript', next: 'Next.js', tailwind: 'Tailwind CSS', spline: 'Spline',
  mongo: 'MongoDB', vite: 'Vite', openai: 'OpenAI', css: 'CSS', html: 'HTML',
  flutter: 'Flutter', dart: 'Dart', react: 'React', python: 'Python',
  django: 'Django', docker: 'Docker', express: 'Express', fastapi: 'FastAPI',
  figma: 'Figma', firebase: 'Firebase',
  bloc: 'BLoC', provider: 'Provider', justaudio: 'just_audio', kotlin: 'Kotlin',
  isar: 'Isar', ffmpeg: 'FFmpeg', flame: 'Flame', forge2d: 'Forge2D (Box2D)',
  openrouter: 'OpenRouter', cloudflare: 'Cloudflare', compose: 'Jetpack Compose',
  indexeddb: 'IndexedDB', onesignal: 'OneSignal', drift: 'Drift',
  swift: 'Swift', webrtc: 'WebRTC', s3: 'AWS S3', fastlane: 'fastlane',
  gitlab: 'GitLab CI', riverpod: 'Riverpod',
}
export const label = (k) => LABEL[k] ?? k.charAt(0).toUpperCase() + k.slice(1)

/** "/assets/projects-screenshots/x/y.png" -> folder "x". */
export const folderOf = (image) => image?.split('/').filter(Boolean)[2] ?? null

/**
 * details[] interleaves headings and paragraphs — headings came from separate
 * JSX elements in the source bundle and lost their tagging on extraction.
 * ponytail: heuristic split (short, no terminal punctuation = heading).
 * Retag by hand only if a real heading starts getting rendered as body text.
 */
export const isHeading = (s) => s.length < 44 && !/[.!?:]$/.test(s.trim())

/** Outbound links of a project, in the order they are shown. */
export const linksOf = (p) => [
  p.live && { label: p.kind === 'game' ? 'Play in browser' : 'Open site', url: p.live },
  p.play && { label: 'Google Play', url: p.play },
  p.appStore && { label: 'App Store', url: p.appStore },
  p.pub && { label: 'pub.dev', url: p.pub },
  p.github && { label: 'Source code', url: p.github },
].filter(Boolean)

/** The project's address on the main site: /projects/<slug>. Never change one that is live. */
export const slugOf = (p) => p.slug ?? p.id.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** Below this a page would say nothing the project card doesn't: no page, just the card. */
export const MIN_PAGE_WORDS = 100
export const hasPage = (p) =>
  !p.placeholder &&
  (p.details ?? []).filter((t) => !isHeading(t)).join(' ').split(/\s+/).length >= MIN_PAGE_WORDS

export const caseStudyUrl = (p) => (hasPage(p) ? `${MAIN_SITE}/projects/${slugOf(p)}` : null)
