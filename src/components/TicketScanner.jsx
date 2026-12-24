import { useEffect, useRef, useState } from 'react'
import { ticketCode } from '../utils/scan.js'
import { Loader2 } from './icons.js'
import { ErrorNote, Modal } from './ui.jsx'

const WIDEST = 800 // pixels, plenty for a ticket and quick to read
const PAUSE = 150
const FORGET = 2500 // a ticket counts as new again after this long out of view

const CAMERA_ERRORS = {
  NotAllowedError:
    "This site isn't allowed to use the camera. Allow it in your browser's settings, then open the scanner again.",
  NotFoundError: 'No camera was found on this device.',
  NotReadableError: 'Another app is using the camera. Close it, then open the scanner again.'
}

/**
 * Reads tickets with the camera, one after another, until it is closed.
 * `onCode(code)` checks someone in and answers { ok, title, detail } to show under the picture.
 */
export default function TicketScanner({ hint, onCode, onClose }) {
  const video = useRef(null)
  const check = useRef(onCode)
  check.current = onCode
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  useEffect(() => {
    let current = true
    let stream
    let timer
    let seen = { text: '', at: 0 }
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    const look = async read => {
      const v = video.current
      if (v.readyState >= 2 && v.videoWidth) {
        const scale = Math.min(1, WIDEST / Math.max(v.videoWidth, v.videoHeight))
        canvas.width = Math.round(v.videoWidth * scale)
        canvas.height = Math.round(v.videoHeight * scale)
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
        const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const text = read(data, width, height, { inversionAttempts: 'dontInvert' })?.data
        if (text) {
          const again = text === seen.text && Date.now() - seen.at < FORGET
          if (!again) {
            const code = ticketCode(text)
            const answer = code
              ? await check.current(code)
              : {
                  title: "That isn't a ticket",
                  detail: 'Scan the QR code on a Diamond Hitters ticket.'
                }
            if (current) setResult(answer)
          }
          seen = { text, at: Date.now() }
        }
      }
      if (current) timer = setTimeout(look, PAUSE, read)
    }

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error(
          "This browser can't use the camera here. Open the site in Safari or Chrome."
        )
      const [camera, { default: read }] = await Promise.all([
        navigator.mediaDevices
          .getUserMedia({
            audio: false,
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }
          })
          .then(s => {
            stream = s
            if (!current) stop()
            return s
          }),
        import('jsqr')
      ])
      if (!current) return
      video.current.srcObject = camera
      await video.current.play()
      if (!current) return
      setReady(true)
      look(read)
    }
    const stop = () => stream?.getTracks().forEach(track => track.stop())

    start().catch(e => {
      stop()
      if (current)
        setError(
          CAMERA_ERRORS[e.name] ||
            (e.name === 'Error'
              ? e.message
              : 'The camera could not start. Close this and try again.')
        )
    })
    return () => {
      current = false
      clearTimeout(timer)
      stop()
    }
  }, [])

  return (
    <Modal title="Scan tickets" onClose={onClose}>
      <div className="space-y-4">
        {error ? (
          <ErrorNote>{error}</ErrorNote>
        ) : (
          <div className="relative overflow-hidden rounded-xl bg-midnight aspect-square sm:aspect-[4/3] max-h-[55dvh] w-full">
            <video ref={video} playsInline muted className="w-full h-full object-cover" />
            {ready ? (
              <span
                aria-hidden="true"
                className="absolute inset-0 m-auto w-3/5 max-w-[240px] aspect-square rounded-2xl border-4 border-gold"
              />
            ) : (
              <span className="absolute inset-0 grid place-items-center text-white">
                <Loader2 size={28} className="animate-spin" aria-label="Starting the camera" />
              </span>
            )}
          </div>
        )}
        <div role="status">
          {result ? (
            <p
              className={`rounded-[9px] px-3.5 py-3 text-sm leading-[21px] ${result.ok ? 'bg-[#DCF8E9] text-[#006444]' : 'bg-[#FFF8D8] text-[#635113]'}`}
            >
              <b>{result.title}</b>
              {result.detail && ` ${result.detail}`}
            </p>
          ) : (
            <p className="px-3.5 py-3 text-sm leading-[21px] text-muted">{hint}</p>
          )}
        </div>
      </div>
    </Modal>
  )
}
