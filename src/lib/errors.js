const UNKNOWN = 'Something went wrong on our side. Wait a minute, then try again. If it keeps happening, contact the organizers.'
const SIGN_IN_AGAIN = 'Your sign-in has expired. Sign in again to continue.'

const BY_CODE = {
  invalid_credentials: 'Wrong email or password. Check both and try again.',
  email_not_confirmed: "This email hasn't been confirmed yet. Open the link in your confirmation email first.",
  over_request_rate_limit: 'Too many tries. Wait a few minutes, then try again.',
  PGRST202: "This part of the site isn't ready yet. Contact the organizers.",
  PGRST205: "This part of the site isn't ready yet. Contact the organizers.",
  PGRST301: SIGN_IN_AGAIN,
  PGRST303: SIGN_IN_AGAIN,
  42501: "Your account isn't allowed to do this. If you're an organizer or scorekeeper, sign in and try again."
}

/** Turns a Supabase or browser error into a message anyone can understand. The original goes to the console. */
export function plainError (error) {
  if (!error) return ''
  const message = error.message || ''
  // Messages raised by our own SQL files are already written for people.
  if (error.code === 'P0001') return message
  console.error(error)
  // Chrome, Safari and Firefox each word a lost connection differently.
  if (/failed to fetch|load failed|networkerror|network connection was lost/i.test(message)) {
    return "We can't connect right now. Check your internet connection, then try again."
  }
  return BY_CODE[error.code] || (error.status === 429 ? BY_CODE.over_request_rate_limit : UNKNOWN)
}
