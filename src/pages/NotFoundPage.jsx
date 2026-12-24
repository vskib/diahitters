import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from '../components/icons.js'

const NET = {
  image: '',
  borderRadius: 0,
  color1: '#0047AB',
  color2: '#002E6E',
  highlight: '#9CC3FF',
  showGrid: true,
  gridDensity: 26,
  gridOpacity: 0.22,
  gridColor: '#FFFFFF',
  stiffness: 0.05,
  damping: 0.2,
  grabRadius: 0.6,
  pull: 0.4,
  wobble: 5,
  tilt: 0,
  shading: 0.5,
  resolution: 32,
  interaction: 'hover',
  enabled: true
}

/** A net that stretches under the pointer. three.js is large, so it loads only here. */
function Net() {
  const box = useRef(null)
  useEffect(() => {
    let net
    let gone = false
    import('../vendor/elastic-mesh.engine.js')
      .then(({ createElasticMesh }) => {
        if (!gone) net = createElasticMesh(box.current, NET)
      })
      .catch(() => {}) // the page reads fine without the net
    return () => {
      gone = true
      net?.destroy()
    }
  }, [])
  return (
    <div ref={box} aria-hidden="true" className="absolute inset-0 touch-pan-y [&>canvas]:block">
      {/* The engine writes its messages here. They'd only be noise on a background. */}
      <span className="elm-status hidden" />
    </div>
  )
}

export default function NotFoundPage() {
  return (
    <section className="relative isolate overflow-hidden bg-[#00265D] text-white min-h-[440px] h-[80dvh] sm:h-[76dvh]">
      <Net />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-[radial-gradient(closest-side,rgba(0,30,75,.88)_45%,transparent)]"
      />
      <div className="relative h-full pointer-events-none flex flex-col items-center justify-center px-5 text-center">
        <h1 className="dh-heading !font-black text-[clamp(40px,9vw,76px)] leading-[1.06]">
          Out of bounds
        </h1>
        <p className="mt-3 max-w-[30ch] text-[15px] leading-6 sm:text-[17px]">
          We couldn't find that page. The link may be old or mistyped.
        </p>
        <Link
          to="/"
          className="dh-btn pointer-events-auto mt-6 bg-gold text-ink hover:bg-yellow-300 !font-bold"
        >
          <ArrowLeft size={18} /> Back to tournaments
        </Link>
      </div>
    </section>
  )
}
