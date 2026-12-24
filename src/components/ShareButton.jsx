import { useState } from 'react'
import { Check, Copy, ExternalLink, Share2 } from './icons.js'
import { useCopy } from '../lib/useCopy.js'
import { Modal } from './ui.jsx'

export default function ShareButton({
  title,
  text,
  path,
  className = 'dh-btn-outline dh-btn-sm',
  children = 'Share'
}) {
  const [open, setOpen] = useState(false)
  const [copied, copy] = useCopy()
  const url = window.location.origin + path

  const share = async () => {
    if (!navigator.share) return setOpen(true)
    try {
      await navigator.share({ title, text, url })
    } catch (err) {
      if (err.name !== 'AbortError') setOpen(true) // AbortError: they closed the menu
    }
  }

  return (
    <>
      <button type="button" onClick={share} className={className}>
        <Share2 size={18} /> {children}
      </button>
      {open && (
        <Modal title="Share" onClose={() => setOpen(false)}>
          <div className="space-y-4 text-ink">
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
              target="_blank"
              rel="noreferrer"
              className="dh-btn-primary w-full"
            >
              Share on Facebook <ExternalLink size={18} />
            </a>
            <label className="block">
              <span className="dh-label">Or send this link, for example in Messenger</span>
              <span className="flex gap-2.5">
                <input
                  readOnly
                  value={url}
                  onFocus={e => e.target.select()}
                  className="dh-input min-w-0"
                />
                <button type="button" onClick={() => copy(url)} className="dh-btn-outline shrink-0">
                  {copied ? (
                    <>
                      <Check size={18} /> Copied
                    </>
                  ) : (
                    <>
                      <Copy size={18} /> Copy
                    </>
                  )}
                </button>
              </span>
            </label>
          </div>
        </Modal>
      )}
    </>
  )
}
