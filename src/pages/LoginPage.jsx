import { useState } from 'react'
import { Loader2, LogIn } from '../components/icons.js'
import { plainError } from '../lib/errors.js'
import { pop } from '../lib/pop.js'
import { supabase } from '../lib/supabaseClient.js'
import { ErrorNote, PhotoBanner } from '../components/ui.jsx'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async e => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) setError(plainError(error))
    else pop('check', 'Signed in')
  }

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-7 sm:py-16">
      <div className="dh-card overflow-hidden">
        <PhotoBanner className="flex flex-col gap-2.5 px-[19px] py-[22px] sm:px-8 sm:py-7">
          <h1 className="dh-heading text-[34px] leading-[42px]">Organizer sign in</h1>
        </PhotoBanner>
        <form onSubmit={submit} className="px-[19px] py-[22px] sm:p-8 space-y-5">
          <label className="block">
            <span className="dh-label">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              className="dh-input"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="dh-label">Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              className="dh-input"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </label>
          <ErrorNote>{error}</ErrorNote>
          <button type="submit" disabled={loading} className="dh-btn-primary w-full">
            {loading ? <Loader2 size={18} className="animate-spin" /> : <LogIn size={18} />} Sign in
          </button>
        </form>
      </div>
    </div>
  )
}
