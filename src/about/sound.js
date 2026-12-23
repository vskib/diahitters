// The About page's sound effects. They are made here with Web Audio, so there are no files to load.

const FADE = 0.25 // Seconds to fade in or out, so switching never clicks.

function makeNoise (ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

/** Everything the scenes can play, sent to `output`. */
export function createEffects (ctx, output) {
  const noise = makeNoise(ctx)

  // Rises to `gain` over `rise` seconds, then dies away by `length`.
  const envelope = (at, gain, rise, length) => {
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(gain, at + rise)
    g.gain.exponentialRampToValueAtTime(0.0001, at + length)
    g.connect(output)
    return g
  }
  const tone = (at, from, to, gain, length) => {
    const o = ctx.createOscillator()
    o.frequency.setValueAtTime(from, at)
    o.frequency.exponentialRampToValueAtTime(to, at + length)
    o.connect(envelope(at, gain, 0.003, length))
    o.start(at)
    o.stop(at + length)
  }
  const air = (at, from, to, gain, rise, length, q = 1) => {
    const n = ctx.createBufferSource()
    const f = ctx.createBiquadFilter()
    n.buffer = noise
    n.loop = true
    f.type = 'bandpass'
    f.Q.value = q
    f.frequency.setValueAtTime(from, at)
    f.frequency.exponentialRampToValueAtTime(to, at + length)
    n.connect(f).connect(envelope(at, gain, rise, length))
    n.start(at, Math.random() * 3)
    n.stop(at + length)
  }

  return {
    whoosh: at => air(at, 250, 1900, 0.5, 0.9, 1.4, 1.4),
    smash: at => {
      tone(at, 170, 45, 0.9, 0.4)
      tone(at, 520, 180, 0.5, 0.14)
      air(at, 1100, 500, 0.9, 0.002, 0.1)
      for (const [pitch, gain, length] of [[1320, 0.12, 1.8], [2093, 0.07, 1.4], [3270, 0.04, 1]]) tone(at, pitch, pitch, gain, length)
    },
    title: at => air(at, 2600, 500, 0.45, 0.06, 0.4),
    pass: at => {
      tone(at, 280, 150, 0.4, 0.14)
      air(at, 600, 350, 0.3, 0.002, 0.06)
    },
    set: at => {
      tone(at, 460, 320, 0.25, 0.09)
      air(at, 1500, 1000, 0.15, 0.002, 0.04)
    },
    spike: at => {
      tone(at, 230, 60, 0.9, 0.3)
      tone(at, 700, 220, 0.6, 0.12)
      air(at, 1500, 600, 1, 0.002, 0.12)
    }
  }
}

/** The page's sound. It is heard only while switched on, with the scenes on screen and the tab showing. */
export function createSound () {
  let ctx, master, effects, timer
  let on = false
  let onScreen = true
  const audible = () => on && onScreen && !document.hidden

  const start = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    master = ctx.createGain()
    master.gain.value = 0
    const limit = ctx.createDynamicsCompressor()
    limit.connect(master).connect(ctx.destination)
    effects = createEffects(ctx, limit)
  }
  const update = async () => {
    clearTimeout(timer)
    if (!ctx) return
    if (audible()) await ctx.resume()
    if (ctx.state === 'closed') return
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setTargetAtTime(audible() ? 0.8 : 0, ctx.currentTime, FADE / 4)
    clearTimeout(timer)
    if (!audible()) timer = setTimeout(() => ctx.suspend(), FADE * 1000)
  }
  // A phone can refuse to resume after a call. The next tap on the button tries again.
  const refresh = () => { update().catch(() => {}) }
  document.addEventListener('visibilitychange', refresh)

  return {
    /** Call this from a click: browsers only allow sound after one. */
    turn: value => {
      on = value
      if (on && !ctx) start()
      return update()
    },
    show: value => { onScreen = value; refresh() },
    play: name => { if (ctx?.state === 'running' && audible()) effects[name](ctx.currentTime) },
    dispose: () => {
      on = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
      ctx?.close()
    }
  }
}
