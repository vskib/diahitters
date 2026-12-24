import { useEffect, useRef, useState } from 'react'
import { Image as ImageIcon, Share2 } from './icons.js'
import { drawResult } from '../utils/resultCard.js'
import { download, ticketPng } from '../utils/ticket.js'
import { Skeleton } from './Skeleton.jsx'
import { ErrorNote, Modal } from './ui.jsx'

export default function ResultCardButton({
  card,
  className = 'dh-link min-h-[44px] text-sm',
  label,
  children
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={() => setOpen(true)}
        className={className}
      >
        <Share2 size={16} /> {children}
      </button>
      {open && <ResultCardModal card={card} onClose={() => setOpen(false)} />}
    </>
  )
}

function ResultCardModal({ card, onClose }) {
  // Drawn before the button is tapped: phones only open their share menu straight after a tap.
  const [picture, setPicture] = useState(null)
  const [error, setError] = useState('')
  const first = useRef(card) // a live update shouldn't redraw a picture that is already open

  useEffect(() => {
    let current = true
    let url
    const make = async () => {
      const blob = await ticketPng(await drawResult(first.current))
      if (!current) return
      url = URL.createObjectURL(blob)
      setPicture({ blob, url, file: new File([blob], 'result.png', { type: 'image/png' }) })
    }
    make().catch(
      () =>
        current &&
        setError('The picture could not be created. Try again, or take a screenshot of the result.')
    )
    return () => {
      current = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [])

  const canShare = picture && navigator.canShare?.({ files: [picture.file] })
  const share = async () => {
    try {
      await navigator.share({ files: [picture.file], text: first.current.text })
    } catch (err) {
      if (err.name !== 'AbortError')
        setError("Sharing didn't work here. Save the picture and post it instead.")
    }
  }

  return (
    <Modal
      title="Share result"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            disabled={!picture}
            onClick={() => download(picture.blob, 'result.png')}
            className={canShare ? 'dh-btn-outline' : 'dh-btn-primary'}
          >
            <ImageIcon size={18} /> Save picture
          </button>
          {canShare && (
            <button type="button" onClick={share} className="dh-btn-primary">
              <Share2 size={18} /> Share
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4 text-ink">
        {picture ? (
          <img
            src={picture.url}
            alt={first.current.text}
            className="block mx-auto w-full max-w-[440px] h-auto rounded-xl"
          />
        ) : (
          !error && <Skeleton className="mx-auto w-full max-w-[440px] aspect-square !rounded-xl" />
        )}
        <ErrorNote>{error}</ErrorNote>
        <p className="text-sm leading-[22px] text-muted">
          If a button doesn't work on your phone, press and hold the picture to save it.
        </p>
      </div>
    </Modal>
  )
}
