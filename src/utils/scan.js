const CODE = /^(DH|SG)-[A-Z0-9]{3,12}$/

/** The tracking code in a scanned QR code, or '' when it isn't one of our tickets. Tickets hold a link to /status. */
export function ticketCode(text) {
  let code = String(text || '').trim()
  try {
    code = new URL(code).searchParams.get('code') || ''
  } catch {}
  code = code.trim().toUpperCase()
  return CODE.test(code) ? code : ''
}
