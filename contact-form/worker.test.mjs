import assert from 'node:assert/strict'
import worker from './worker.mjs'

const SITE = 'https://www.sakarc.com.np'
const good = { name: 'Ann Lee', email: 'ann@example.com', subject: 'Hello', message: 'First line\nSecond line' }

async function post(fields, { origin = SITE, method = 'POST', limited = false, fails = false, body } = {}) {
  const sent = []
  const env = {
    SITES: `${SITE} https://sakarchaulagain.com.np`, SENDER: 'form@example.com', INBOX: 'inbox@example.com',
    LIMIT: { limit: async () => ({ success: !limited }) },
    EMAIL: { send: async (mail) => { if (fails) throw new Error('inbox@example.com is not verified'); sent.push(mail) } },
  }
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  const res = await worker.fetch(new Request('https://form.example/', {
    method, headers: origin ? { Origin: origin } : {}, body: method === 'POST' ? body ?? form : undefined,
  }), env)
  return { status: res.status, text: await res.text(), cors: res.headers.get('Access-Control-Allow-Origin'), sent }
}

let n = 0
console.error = () => {} // the failing mail service below is meant to fail
const check = (actual, expected, what) => { assert.deepEqual(actual, expected, what); n++ }

const ok = await post(good)
check([ok.status, ok.cors, ok.sent.length], [200, SITE, 1], 'a good message is sent')
check(ok.sent[0].to, 'inbox@example.com', 'to the inbox')
check(ok.sent[0].replyTo, { name: 'Ann Lee', email: 'ann@example.com' }, 'answers go to the visitor')
check(ok.sent[0].text.startsWith('First line\nSecond line\n'), true, 'line breaks stay')
check((await post({ ...good, message: 'x\n'.repeat(2500) })).status, 200, 'a line break counts once')
check((await post(good, { body: new URLSearchParams(good) })).status, 200, 'works without JavaScript')
check((await post({ ...good, subject: '' })).sent[0].subject, 'Portfolio: message from Ann Lee', 'the subject is optional')
check((await post({ ...good, subject: 'Hi\r\nBcc: x@example.com' })).sent[0].subject, 'Portfolio: Hi Bcc: x@example.com', 'no extra headers')

const refused = async (what, status, ...args) => {
  const r = await post(...args)
  check([r.status, r.sent.length], [status, 0], what)
  return r
}
check((await refused('another website', 403, good, { origin: 'https://evil.example' })).cors, null, 'no access for other websites')
await refused('no origin', 403, good, { origin: null })
await refused('opened in a browser', 405, {}, { method: 'GET' })
await refused('too many', 429, good, { limited: true })
await refused('a bot is told it worked', 200, { ...good, _honey: 'x' })
await refused('no message', 400, { ...good, message: 'short' })
await refused('bad address', 400, { ...good, email: 'ann@example.com, b@example.com' })
await refused('too long', 400, { ...good, message: 'x'.repeat(5001) })
await refused('not a form', 400, good, { body: 'text' })
check((await refused('mail service fails', 502, good, { fails: true })).text.includes('@'), false, 'the inbox is not named')

console.log(`✓ contact form: ${n} assertions passed`)
