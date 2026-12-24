import { useEffect, useState } from 'react'

/** Keeps something on the page for `ms` after it closes, so it can animate out. */
export function useExit(open, ms = 150) {
  const [mounted, setMounted] = useState(open)
  useEffect(() => {
    if (open) {
      setMounted(true)
      return
    }
    const timer = setTimeout(() => setMounted(false), ms)
    return () => clearTimeout(timer)
  }, [open, ms])
  return { mounted: open || mounted, closing: !open && mounted }
}
