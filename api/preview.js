import { divisionLabel, formatWhen, hasTeams, isAccepting, typeLabel } from '../src/utils/format.js'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const escape = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

async function findTournament(id) {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = process.env
  if (!url || !key || !UUID.test(id || '')) return null
  try {
    const res = await fetch(`${url}/rest/v1/tournaments?id=eq.${id}&select=*`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(4000)
    })
    return res.ok ? (await res.json())[0] || null : null
  } catch {
    return null // The general preview is better than none.
  }
}

/**
 * The page Messenger, Facebook and similar apps read to build a link preview. They don't run the
 * site's code, so vercel.json sends only them here. Everyone else gets the site itself.
 */
export default async function handler(req, res) {
  const one = value => (Array.isArray(value) ? value[0] : value)
  const id = one(req.query.tournament)
  const path = `/${one(req.query.path) || ''}`
  const t = await findTournament(id)
  const origin = `https://${req.headers['x-forwarded-host'] || req.headers.host}`
  const url = origin + path + (t ? `?tournament=${t.id}` : '')
  const title = t ? t.name : 'Diamond Hitters | Volleyball Tournaments'
  const text = t
    ? [
        formatWhen(t),
        t.venue,
        hasTeams(t) ? t.divisions.map(divisionLabel).join(', ') : typeLabel(t),
        isAccepting(t) ? 'Registration is open' : ''
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Register your team, follow live brackets and see when you play next.'

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store') // People open the same address and must get the site.
  res.status(200).send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escape(title)}</title>
<meta name="description" content="${escape(text)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Diamond Hitters">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(text)}">
<meta property="og:url" content="${escape(url)}">
<meta property="og:image" content="${escape(origin)}/images/share.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
</head>
<body><a href="${escape(url)}">${escape(title)}</a></body>
</html>`)
}
