const KEY = 'dh-unsent-points'
const LONGEST_WAIT = 15000

/**
 * Keeps tapped points on the phone until the database has them. They are sent one at a time, in order.
 * `send(point)` answers {} once saved, { retry: true } to try again by itself, or { error } to stop
 * and ask. A point is only thrown away by discard(), never on its own.
 */
export function createScoreQueue({
  storage,
  send,
  setTimer = setTimeout,
  stopTimer = clearTimeout
}) {
  let memory = []
  let problems = {}
  let sending = false
  let timer = null
  let fails = 0
  let state = null
  const listeners = new Set()

  // Read again every time, because another tab may have changed it. Memory is for when storage is full or blocked.
  let stored = true
  const read = () => {
    if (!stored) return memory
    try {
      const points = JSON.parse(storage.getItem(KEY) || '[]')
      return Array.isArray(points) ? points : []
    } catch {
      return memory
    }
  }
  const changed = () => {
    state = { points: read(), problems, waiting: fails > 0 }
    listeners.forEach(tell => tell())
  }
  const write = points => {
    memory = points
    try {
      storage.setItem(KEY, JSON.stringify(points))
      stored = true
    } catch {
      stored = false
    }
    changed()
  }
  const setProblem = (match, message) => {
    const { [match]: _, ...others } = problems
    problems = message ? { ...others, [match]: { message } } : others
  }

  const flush = async () => {
    if (sending) return
    sending = true
    stopTimer(timer)
    let point
    while ((point = read().find(p => !problems[p.match]))) {
      const { error, retry } = await send(point).catch(() => ({ retry: true }))
      if (retry) {
        fails++
        timer = setTimer(flush, Math.min(1000 * 2 ** fails, LONGEST_WAIT))
        break
      }
      fails = 0
      if (error) setProblem(point.match, error)
      else write(read().filter(p => p.id !== point.id))
    }
    sending = false
    changed()
  }

  return {
    add(point) {
      write([...read(), point])
      flush()
    },
    flush,
    retry(match) {
      setProblem(match)
      changed()
      return flush()
    },
    discard(match) {
      setProblem(match)
      write(read().filter(p => p.match !== match))
    },
    getState() {
      if (!state) state = { points: read(), problems, waiting: false }
      return state
    },
    subscribe(tell) {
      listeners.add(tell)
      return () => listeners.delete(tell)
    }
  }
}
