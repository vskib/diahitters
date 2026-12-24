import { divisionLabel, formatDates } from './format.js'
import { mainScore, scoreText, setsText } from './scoring.js'
import { loadImage, NAME_FONT, wrap } from './ticket.js'

const SIZE = 1080
const TEXT_FONT = 'Archivo, system-ui, sans-serif'

export function matchCard(m, tournament) {
  const [a, b] = mainScore(m)
  const sides = [
    { name: m.team_a?.team_name || 'Team A', score: a, won: m.winner_id === m.team_a_id },
    { name: m.team_b?.team_name || 'Team B', score: b, won: m.winner_id === m.team_b_id }
  ].sort((x, y) => y.won - x.won)
  // Written from the winner's side, so set scores match the order of the names.
  const flipped = m.winner_id === m.team_b_id
  const seen = flipped
    ? {
        ...m,
        sets_a: m.sets_b,
        sets_b: m.sets_a,
        set_scores: (m.set_scores || []).map(([x, y]) => [y, x])
      }
    : m
  return {
    event: tournament.name,
    label: `${divisionLabel(m.division)} · ${m.round_name}`,
    sides,
    note: [setsText(seen).split(' · ')[1], m.by_forfeit && 'Won by forfeit']
      .filter(Boolean)
      .join(' · '),
    text: `${sides[0].name} beat ${sides[1].name}${scoreText(m) === 'Forfeit' ? ' by forfeit' : ` ${sides[0].score}–${sides[1].score}`}. ${tournament.name}`
  }
}

export const championCard = (team, division, tournament) => ({
  event: tournament.name,
  label: `${divisionLabel(division)} champions`,
  champion: team,
  note: formatDates(tournament),
  text: `${team} are the ${divisionLabel(division)} champions of ${tournament.name}!`
})

function fit(ctx, text, { x, y, width, height, max, min }) {
  for (let size = max; size >= min; size -= 4) {
    ctx.font = `italic 900 ${size}px ${NAME_FONT}`
    const lines = wrap(ctx, text, width, size - 4 < min)
    const step = size * 1.05
    if (
      (lines.length * step > height || lines.some(l => ctx.measureText(l).width > width)) &&
      size - 4 >= min
    )
      continue
    lines.forEach((l, i) => ctx.fillText(l, x, y + (i - (lines.length - 1) / 2) * step))
    return
  }
}

export async function drawResult(card) {
  const names = card.champion || card.sides.map(s => s.name).join(' ')
  const [logo] = await Promise.all([
    loadImage('/images/logo.png'),
    document.fonts.load(`italic 900 100px ${NAME_FONT}`, names + card.event).catch(() => {}),
    document.fonts.load(`700 40px ${TEXT_FONT}`, card.label + card.note).catch(() => {})
  ])
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  const blue = ctx.createLinearGradient(0, 0, SIZE, SIZE)
  blue.addColorStop(0, '#0047AB')
  blue.addColorStop(1, '#001A40')
  ctx.fillStyle = blue
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.fillStyle = '#FFD700'
  ctx.fillRect(0, SIZE - 24, SIZE, 24)

  if (logo) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(136, 136, 72, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(logo, 64, 64, 144, 144)
    ctx.restore()
  }
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#FFFFFF'
  fit(ctx, card.event.toUpperCase(), {
    x: 240,
    y: 136,
    width: SIZE - 240 - 64,
    height: 150,
    max: 60,
    min: 28
  })

  ctx.textAlign = 'center'
  ctx.fillStyle = '#FFD700'
  if (card.champion) {
    fit(ctx, card.label.toUpperCase(), {
      x: SIZE / 2,
      y: 370,
      width: 940,
      height: 110,
      max: 84,
      min: 40
    })
    ctx.fillStyle = '#FFFFFF'
    fit(ctx, card.champion.toUpperCase(), {
      x: SIZE / 2,
      y: 640,
      width: 940,
      height: 400,
      max: 180,
      min: 48
    })
  } else {
    ctx.font = `700 38px ${TEXT_FONT}`
    ctx.fillText(card.label, SIZE / 2, 288)
    card.sides.forEach((s, i) => {
      const top = 350 + i * 290
      ctx.fillStyle = s.won ? '#FFD700' : 'rgba(255,255,255,.12)'
      ctx.fillRect(64, top, SIZE - 128, 260)
      ctx.fillStyle = s.won ? '#001A40' : '#FFFFFF'
      ctx.textAlign = 'left'
      const played = s.score !== '–'
      fit(ctx, s.name.toUpperCase(), {
        x: 104,
        y: top + 130,
        width: played ? 600 : 872,
        height: 210,
        max: 96,
        min: 36
      })
      if (!played) return
      ctx.textAlign = 'right'
      ctx.font = `italic 900 170px ${NAME_FONT}`
      ctx.fillText(String(s.score), SIZE - 112, top + 138)
    })
    ctx.textAlign = 'center'
  }
  ctx.fillStyle = '#FFFFFF'
  ctx.font = `700 36px ${TEXT_FONT}`
  ctx.fillText(card.note, SIZE / 2, 980, 940)
  return canvas
}
