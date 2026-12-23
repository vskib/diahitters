import qrcode from 'qrcode-generator'

const W = 1280
const H = 680
const TEAR = 904 // where the blue part ends and the gold stub begins
export const NAME_FONT = '"Barlow Semi Condensed", Impact, sans-serif'
const CODE_FONT = 'Barlow, system-ui, sans-serif'

// A missing logo shouldn't cost the team their ticket, so a failed image is just left out.
export const loadImage = src => new Promise(resolve => {
  const img = new Image()
  img.onload = () => resolve(img)
  img.onerror = () => resolve(null)
  img.src = src
})

export function wrap (ctx, text, width, splitWords) {
  const lines = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const joined = line ? `${line} ${word}` : word
    if (ctx.measureText(joined).width <= width) { line = joined; continue }
    if (line) lines.push(line)
    line = word
    while (splitWords && ctx.measureText(line).width > width) {
      let n = line.length - 1
      while (n > 1 && ctx.measureText(line.slice(0, n)).width > width) n--
      lines.push(line.slice(0, n))
      line = line.slice(n)
    }
  }
  return [...lines, line]
}

/** A QR code that opens the team's status page, where a signed-in organizer can check them in. */
function drawQr (ctx, code) {
  const qr = qrcode(0, 'M')
  qr.addData(`${window.location.origin}/status?code=${code}`)
  qr.make()
  const count = qr.getModuleCount()
  const cell = Math.floor(272 / (count + 8)) // 4 modules of white around it, so scanners find it
  const size = cell * (count + 8)
  const x = TEAR - 52 - size
  const y = 48
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(x, y, size, size)
  ctx.fillStyle = '#000000'
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) ctx.fillRect(x + (col + 4) * cell, y + (row + 4) * cell, cell, cell)
    }
  }
}

/** Writes the team name in the largest size that fits under the logo and QR code. */
function drawName (ctx, name) {
  const width = TEAR - 68 - 60
  const height = 280
  for (let size = 136; size >= 40; size -= 4) {
    ctx.font = `italic 900 ${size}px ${NAME_FONT}`
    const lines = wrap(ctx, name, width, size === 40)
    const step = size * 1.06
    const fits = lines.length * step <= height && lines.every(l => ctx.measureText(l).width <= width)
    if (!fits && size > 40) continue
    lines.forEach((l, i) => ctx.fillText(l, 68, H - 76 - (lines.length - 1 - i) * step))
    return
  }
}

/** Draws the ticket: team name on blue, tracking code sideways on a gold stub. Corners and notches are transparent. */
export async function drawTicket ({ team, code }) {
  const [logo] = await Promise.all([
    loadImage('/images/logo.png'),
    document.fonts.load(`italic 900 100px ${NAME_FONT}`, team).catch(() => {}),
    document.fonts.load(`800 100px ${CODE_FONT}`, code).catch(() => {})
  ])
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  // Rounded card
  const r = 44
  ctx.beginPath()
  ctx.moveTo(r, 0)
  ctx.arcTo(W, 0, W, H, r)
  ctx.arcTo(W, H, 0, H, r)
  ctx.arcTo(0, H, 0, 0, r)
  ctx.arcTo(0, 0, W, 0, r)
  ctx.closePath()
  ctx.save()
  ctx.clip()
  const blue = ctx.createLinearGradient(0, 0, TEAR, H)
  blue.addColorStop(0, '#0047AB')
  blue.addColorStop(1, '#001A40')
  ctx.fillStyle = blue
  ctx.fillRect(0, 0, TEAR, H)
  ctx.fillStyle = '#FFD700'
  ctx.fillRect(TEAR, 0, W - TEAR, H)

  if (logo) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(144, 144, 76, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(logo, 68, 68, 152, 152)
    ctx.restore()
  }

  drawQr(ctx, code)

  ctx.fillStyle = '#FFFFFF'
  if ('letterSpacing' in ctx) ctx.letterSpacing = '2px'
  drawName(ctx, team.toUpperCase())

  ctx.strokeStyle = '#002E6E'
  ctx.lineWidth = 8
  ctx.setLineDash([20, 12])
  ctx.beginPath()
  ctx.moveTo(TEAR, 48)
  ctx.lineTo(TEAR, H - 48)
  ctx.stroke()

  // Turned a quarter left, so it reads from bottom to top
  ctx.translate((TEAR + W) / 2, H / 2)
  ctx.rotate(-Math.PI / 2)
  ctx.fillStyle = '#001A40'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let size = 136
  do ctx.font = `800 ${size}px ${CODE_FONT}`
  while (ctx.measureText(code).width > H - 100 && (size -= 4) > 40)
  ctx.fillText(code, 0, 6)
  ctx.restore()

  // Notches at each end of the tear line
  ctx.globalCompositeOperation = 'destination-out'
  for (const y of [0, H]) {
    ctx.beginPath()
    ctx.arc(TEAR, y, 36, 0, Math.PI * 2)
    ctx.fill()
  }
  return canvas
}

const toBlob = (canvas, type, quality) => new Promise((resolve, reject) =>
  canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('The picture could not be created.'))), type, quality))

export const ticketPng = canvas => toBlob(canvas, 'image/png')

/** A one-page PDF holding the ticket as a JPEG, which PDF can embed as is. */
export async function ticketPdf (canvas) {
  const flat = document.createElement('canvas')
  flat.width = W
  flat.height = H
  const ctx = flat.getContext('2d')
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, W, H)
  ctx.drawImage(canvas, 0, 0)
  const jpeg = await toBlob(flat, 'image/jpeg', 0.95)

  const width = 576 // points: 8 inches
  const height = width * H / W
  const content = `q ${width} 0 0 ${height} 0 0 cm /Ticket Do Q`
  const parts = ['%PDF-1.4\n']
  const offsets = []
  let length = parts[0].length
  const add = part => { parts.push(part); length += part.size ?? part.length }
  const object = (...body) => {
    offsets.push(length)
    add(`${offsets.length} 0 obj\n`)
    body.forEach(add)
    add('\nendobj\n')
  }
  object('<< /Type /Catalog /Pages 2 0 R >>')
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Ticket 4 0 R >> >> /Contents 5 0 R >>`)
  object(`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>\nstream\n`, jpeg, '\nendstream')
  object(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  const xref = length
  const rows = offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${rows}trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}

export function download (blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
