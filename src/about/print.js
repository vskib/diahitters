// Draws the club's jersey onto the flat picture that wraps around the 3D shirt (scene.js).
// The front is at the middle of the picture and the back is at its two ends.

const BLUE = '#1238a8'
const NAVY = '#0b1f66'
const SKY = '#5cc4f2'
const GOLD = '#ffc81c'
const ORANGE = '#f4731c'
const FONT = '"Barlow Semi Condensed", Impact, sans-serif'
const WIDEN = 1.3 // The shirt squeezes the picture sideways by this much.

/** Yellow with blue trim for the team, and orange with blue sleeves for the libero. */
export const kit = role => (role === 'Libero'
  ? { top: GOLD, bottom: ORANGE, sleeve: BLUE, cuff: GOLD, collar: BLUE, libero: true }
  : { top: '#ffd21f', bottom: '#ffc114', sleeve: GOLD, cuff: BLUE, collar: BLUE, libero: false })

export function printJersey (c, W, H, member) {
  const colors = kit(member.role)
  const shade = c.createLinearGradient(0, 0, 0, H)
  shade.addColorStop(0.25, colors.top)
  shade.addColorStop(0.85, colors.bottom)
  c.fillStyle = shade
  c.fillRect(0, 0, W, H)

  for (const x of [0, W / 2, W]) {
    for (const side of [-1, 1]) streaks(c, x, side, H, colors)
  }
  crown(c, W / 2 + 390, 350, 70, BLUE)
  emblem(c, W / 2, 570)
  if (member.number != null) letters(c, member.number, W / 2, 1030, 230, [[NAVY, 0]])

  for (const x of [0, W]) {
    if (member.name) letters(c, member.name.toUpperCase(), x, 380, 130, [[NAVY, 0]])
    if (member.number != null) letters(c, member.number, x, 860, 470, [['#fff', 26], [NAVY, 0]])
    if (!member.name && member.number == null) emblem(c, x, 500)
  }
}

/** Stripes that sweep from under the arm down to a point at the middle of the hem. */
function streaks (c, x, side, H, { libero }) {
  const stripe = (top, bottom, width, color) => {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(x + side * 1024, top - 90)
    c.quadraticCurveTo(x + side * 640, top + 300, x + side * bottom, H + 20)
    c.lineTo(x + side * (bottom + width), H + 20)
    c.quadraticCurveTo(x + side * 760, top + 380, x + side * 1024, top - 90 + width * 0.5)
    c.fill()
  }
  if (libero) {
    // Blue and orange bars over the shoulders.
    for (const [from, width, color] of [[640, 390, ORANGE], [760, 270, BLUE]]) {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(x + side * from, 0)
      c.quadraticCurveTo(x + side * (from + 90), 330, x + side * 1024, 640)
      c.lineTo(x + side * (from + width), 0)
      c.fill()
    }
  }
  stripe(560, 40, 70, libero ? '#ff9a2e' : '#e79a12')
  stripe(610, 130, 120, BLUE)
  stripe(690, 285, 46, '#fff')
  stripe(730, 350, 150, BLUE)
  stripe(830, 530, 44, libero ? ORANGE : GOLD)
  stripe(870, 590, 150, BLUE)
  stripe(970, 770, 40, '#fff')
  stripe(1010, 830, 260, BLUE)
}

/** Upright block letters. The font is italic, so the slant is taken out. Outlines go from the widest in. */
function letters (c, text, x, y, size, layers) {
  c.save()
  c.translate(x, y)
  c.scale(WIDEN, 1)
  c.transform(1, 0, 0.2, 1, 0, 0)
  c.font = `italic 900 ${size}px ${FONT}`
  c.textAlign = 'center'
  c.lineJoin = 'round'
  for (const [color, outline] of layers) {
    c.fillStyle = c.strokeStyle = color
    c.lineWidth = outline * 2
    if (outline) c.strokeText(text, 0, 0)
    c.fillText(text, 0, 0)
  }
  c.restore()
}

/** The crown, the club's name and the diamond. */
function emblem (c, x, y) {
  crown(c, x, y - 150, 190, '#ffb400', NAVY)
  for (const layer of [[SKY, 34], [NAVY, 25], ['#fff', 0]]) {
    letters(c, 'DIAMOND', x, y, 172, [layer])
    letters(c, 'HITTERS', x, y + 142, 164, [layer])
  }
  gem(c, x, y + 182, 100)
}

function shape (c, x, y, points, fill, line, width) {
  c.beginPath()
  for (const [px, py] of points) c.lineTo(x + px * WIDEN, y + py)
  c.closePath()
  c.lineJoin = 'round'
  if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke() }
  c.fillStyle = fill
  c.fill()
}

function crown (c, x, y, size, fill, line) {
  const p = [[-0.5, 0], [-0.62, -0.5], [-0.28, -0.26], [0, -0.72], [0.28, -0.26], [0.62, -0.5], [0.5, 0]]
  shape(c, x, y, p.map(([a, b]) => [a * size, b * size]), fill, line, size * 0.16)
}

function gem (c, x, y, size) {
  const at = points => points.map(([a, b]) => [a * size, b * size])
  shape(c, x, y, at([[-0.32, 0], [0.32, 0], [0.55, 0.28], [0, 0.95], [-0.55, 0.28]]), SKY, NAVY, 22)
  shape(c, x, y, at([[-0.32, 0], [0, 0], [-0.2, 0.28], [-0.55, 0.28]]), '#c9efff')
  shape(c, x, y, at([[-0.2, 0.28], [0.2, 0.28], [0, 0.95]]), '#a5e0fb')
  shape(c, x, y, at([[0.2, 0.28], [0.55, 0.28], [0, 0.95]]), '#2f8fd0')
}
