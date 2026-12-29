/**
 * Receives the contact forms of both sites and mails them to the private inbox.
 * Runs on Cloudflare Workers. INBOX is a secret there, so the address is never in this repository.
 * The answer is plain text: without JavaScript the visitor sees it as a page.
 */
const LIMITS = { name: 100, email: 254, subject: 200, message: 5000 }

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin')
    const known = env.SITES.split(' ').includes(origin)
    const answer = (status, text) => new Response(text, {
      status,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', Vary: 'Origin', ...(known && { 'Access-Control-Allow-Origin': origin }) },
    })

    if (request.method !== 'POST') return answer(405, 'This address only receives the contact form.')
    if (!known) return answer(403, 'Please use the form on the website.')
    if (Number(request.headers.get('Content-Length')) > 50_000) return answer(413, 'The message is too long.')
    const visitor = request.headers.get('CF-Connecting-IP') ?? 'unknown'
    if (!(await env.LIMIT.limit({ key: visitor })).success) return answer(429, 'Too many messages. Please wait a minute.')

    const form = await request.formData().catch(() => null)
    if (!form) return answer(400, 'The form could not be read.')
    // Forms send line breaks as \r\n, which would count twice against the limit.
    const read = (key) => (typeof form.get(key) === 'string' ? form.get(key).replace(/\r\n/g, '\n').trim() : '')
    const oneLine = (key) => read(key).replace(/\s+/g, ' ')

    // Only bots fill in the hidden field: they are told it worked.
    if (read('_honey')) return answer(200, 'Message sent. Thank you.')

    const data = { name: oneLine('name'), email: oneLine('email'), subject: oneLine('subject'), message: read('message') }
    const tooLong = Object.keys(LIMITS).some((key) => data[key].length > LIMITS[key])
    if (tooLong || data.name.length < 1 || data.message.length < 10 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(data.email)) {
      return answer(400, 'Please fill in your name, a valid e-mail address and a message.')
    }

    try {
      await env.EMAIL.send({
        to: env.INBOX,
        from: { name: 'Portfolio contact form', email: env.SENDER },
        replyTo: { name: data.name, email: data.email },
        subject: `Portfolio: ${data.subject || `message from ${data.name}`}`,
        text: `${data.message}\n\n--\n${data.name} <${data.email}>\nSent from ${origin}`,
      })
    } catch (e) {
      console.error('Not sent:', e.code, e.message) // in the Worker's logs; the visitor learns no details
      return answer(502, 'Your message was not sent. Please try again later.')
    }
    return answer(200, 'Message sent. Thank you.')
  },
}
