import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowDown, RefreshCw } from './icons.js'
import { useExit } from '../lib/useExit.js'

const READY = 70
const MAX = 96

const scrolledInside = el => {
  for (; el && el !== document.body; el = el.parentElement) if (el.scrollTop > 0) return true
  return false
}

/** Pull down at the top of a page to reload it. Built in because apps on the iPhone home screen have no refresh. */
export default function PullToRefresh() {
  const { pathname } = useLocation()
  const [distance, setDistance] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const typed = useRef(new Set())
  const { mounted } = useExit(distance > 0, 250)

  useEffect(() => {
    typed.current.clear()
  }, [pathname])

  useEffect(() => {
    let start = null
    let pulled = 0
    const show = value => {
      pulled = value
      setDistance(value)
    }

    // A refresh would throw away a form that is being filled in.
    const hasUnsaved = () =>
      [...typed.current].some(el => pathname === '/register' || (el.isConnected && el.value))
    const onInput = e => {
      if (e.target.closest('form')) typed.current.add(e.target)
    }

    const onStart = e => {
      start = null
      if (e.touches.length > 1 || window.scrollY > 0 || document.querySelector('dialog[open]'))
        return
      if (e.target.closest('[data-no-pull]') || scrolledInside(e.target) || hasUnsaved()) return
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY, pulling: false }
    }
    const onMove = e => {
      if (!start) return
      const x = e.touches[0].clientX - start.x
      const y = e.touches[0].clientY - start.y
      if (!start.pulling) {
        if (Math.abs(x) < 8 && Math.abs(y) < 8) return
        if (e.touches.length > 1 || y <= Math.abs(x) || window.scrollY > 0) {
          start = null
          return
        }
        start.pulling = true
      }
      if (e.cancelable) e.preventDefault()
      show(Math.max(0, Math.min(MAX, (y - 8) * 0.5)))
    }
    const onEnd = () => {
      if (!start?.pulling) return
      start = null
      if (pulled < READY) return show(0)
      show(READY)
      setRefreshing(true)
      setTimeout(() => window.location.reload(), 300)
    }
    const onCancel = () => {
      start = null
      show(0)
    }

    document.addEventListener('input', onInput)
    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchmove', onMove, { passive: false })
    document.addEventListener('touchend', onEnd)
    document.addEventListener('touchcancel', onCancel)
    return () => {
      document.removeEventListener('input', onInput)
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onCancel)
    }
  }, [pathname])

  const ready = distance >= READY
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-[calc(12px+env(safe-area-inset-top))] z-30 flex justify-center pointer-events-none print:hidden"
    >
      {mounted && (
        <span
          className={`flex items-center gap-2 h-11 px-4 rounded-full border border-line bg-white text-sm font-semibold shadow-[0_6px_20px_rgba(0,19,46,.22)] ${ready ? 'text-royal' : 'text-muted'} ${refreshing || !distance ? 'transition duration-[250ms]' : ''}`}
          style={{ transform: `translateY(${distance}px)`, opacity: Math.min(1, distance / 40) }}
        >
          {refreshing ? (
            <RefreshCw size={19} className="animate-spin" />
          ) : (
            <ArrowDown size={19} className={`transition-transform ${ready ? 'rotate-180' : ''}`} />
          )}
          {refreshing ? 'Refreshing' : ready ? 'Release to refresh' : 'Pull to refresh'}
        </span>
      )}
    </div>
  )
}
