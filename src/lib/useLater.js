import { useCallback, useEffect, useRef, useState } from 'react'

/** Runs something after a delay, unless the component is gone by then. */
export function useLater() {
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  return useCallback((run, ms) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(run, ms)
  }, [])
}

/** `saved` is true for a moment after each call to `showSaved`. */
export function useSaved() {
  const [saved, setSaved] = useState(false)
  const later = useLater()
  const showSaved = () => {
    setSaved(true)
    later(() => setSaved(false), 1500)
  }
  return [saved, showSaved]
}
