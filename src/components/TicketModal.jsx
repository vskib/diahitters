import { useEffect, useState } from 'react'
import { FileText, Image as ImageIcon } from './icons.js'
import { download, drawTicket, ticketPdf, ticketPng } from '../utils/ticket.js'
import { Skeleton } from './Skeleton.jsx'
import { ErrorNote, Modal } from './ui.jsx'

export default function TicketModal({ team, code, onClose }) {
  const [ticket, setTicket] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let current = true
    let url
    const make = async () => {
      const canvas = await drawTicket({ team, code })
      const png = await ticketPng(canvas)
      if (!current) return
      url = URL.createObjectURL(png)
      setTicket({ canvas, png, url })
    }
    make().catch(
      () =>
        current &&
        setError(`Your ticket could not be created. Write down your code instead: ${code}`)
    )
    return () => {
      current = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [team, code])

  const savePdf = async () => {
    try {
      download(await ticketPdf(ticket.canvas), `ticket-${code}.pdf`)
    } catch {
      setError('The PDF could not be created. Save the ticket as an image instead.')
    }
  }

  return (
    <Modal
      title="Your ticket"
      onClose={onClose}
      footer={
        <>
          <button type="button" disabled={!ticket} onClick={savePdf} className="dh-btn-outline">
            <FileText size={18} /> Save as PDF
          </button>
          <button
            type="button"
            disabled={!ticket}
            onClick={() => download(ticket.png, `ticket-${code}.png`)}
            className="dh-btn-primary"
          >
            <ImageIcon size={18} /> Save as image
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {ticket ? (
          <img
            src={ticket.url}
            alt={`Ticket for ${team}. Tracking code ${code}`}
            className="w-full h-auto drop-shadow-lg"
          />
        ) : (
          !error && <Skeleton className="w-full aspect-[32/17] !rounded-2xl" />
        )}
        <ErrorNote>{error}</ErrorNote>
        <p className="text-sm leading-[22px] text-muted">
          Keep this code to check your registration status. Your spot is confirmed once the
          organizer approves your payment. If a button doesn't work on your phone, press and hold
          the ticket to save it.
        </p>
      </div>
    </Modal>
  )
}
