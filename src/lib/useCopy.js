import { useEffect, useRef, useState } from 'react'

/** Copies text and reports "copied" for two seconds. Browsers can refuse clipboard access, so failure is quiet. */
export function useCopy () {
  const [copied, setCopied] = useState(false)
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async text => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      return
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 2000)
  }
  return [copied, copy]
}
