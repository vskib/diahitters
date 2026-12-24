import { useEffect } from 'react'

/** Stops the screen from sleeping while `on`. Phones that can't, or are saving battery, just carry on as usual. */
export function useWakeLock(on = true) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return
    let current = true
    let lock = null
    // Phones let go of the lock whenever the page is hidden, so it is asked for again on return.
    const ask = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (current) lock = next
        else next.release()
      } catch {}
    }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      current = false
      document.removeEventListener('visibilitychange', ask)
      lock?.release().catch(() => {})
    }
  }, [on])
}
