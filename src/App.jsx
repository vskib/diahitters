import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { isConfigured, supabase } from './lib/supabaseClient.js'
import AnnouncementBanner from './components/AnnouncementBanner.jsx'
import AdminNavbar from './components/AdminNavbar.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Navbar from './components/Navbar.jsx'
import Footer from './components/Footer.jsx'
import { SkeletonCards } from './components/Skeleton.jsx'
import HomePage from './pages/HomePage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import StatusPage from './pages/StatusPage.jsx'
import BracketsPage from './pages/BracketsPage.jsx'
import ShufflePage from './pages/ShufflePage.jsx'
import AwardsPage from './pages/AwardsPage.jsx'
import LegalPage from './pages/LegalPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'

export default function App () {
  const [session, setSession] = useState(undefined)
  const [admin, setAdmin] = useState({ checked: false, allowed: false })
  const userId = session?.user.id
  const { pathname } = useLocation()
  const navigate = useNavigate()

  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  const signOut = async () => {
    await supabase.auth.signOut()
    navigate('/')
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    let current = true
    setAdmin({ checked: false, allowed: false })
    if (userId) {
      supabase.rpc('is_admin').then(({ data }) => {
        if (current) setAdmin({ checked: true, allowed: data === true })
      })
    }
    return () => { current = false }
  }, [userId])

  let adminPage
  if (session === null) adminPage = <Navigate to="/login" replace />
  else if (!session || !admin.checked) adminPage = <div className="dh-page py-10"><SkeletonCards /></div>
  else if (admin.allowed) adminPage = <AdminDashboard />
  else {
    adminPage = (
      <div className="dh-page py-16 text-center">
        <h1 className="dh-h1">Not an admin account</h1>
        <p className="mt-3 text-slate-600">
          {session.user.email} is signed in but isn't in the admins table. The last lines of SUPABASE_SCHEMA.sql show how to add it.
        </p>
        <button type="button" onClick={signOut} className="dh-btn-primary mt-6">Sign out</button>
      </div>
    )
  }

  // Organizers get their own shell: a different header and no public footer.
  const inAdminArea = pathname.startsWith('/admin') && Boolean(session) && admin.allowed

  return (
    <div className={`min-h-screen flex flex-col ${inAdminArea ? 'bg-[#EEF2F8]' : ''}`}>
      {inAdminArea
        ? <AdminNavbar email={session.user.email} onSignOut={signOut} />
        : <Navbar session={session} onSignOut={signOut} />}
      {!isConfigured && (
        <p className="bg-gold px-4 py-2 text-center text-sm font-semibold">
          Supabase isn't connected yet. Add your project URL and anon key to .env, then restart the app.
        </p>
      )}
      {!inAdminArea && isConfigured && <AnnouncementBanner />}
      <main className="flex-1">
        <ErrorBoundary key={pathname}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/status" element={<StatusPage isAdmin={admin.allowed} />} />
            <Route path="/brackets" element={<BracketsPage />} />
            <Route path="/shuffle" element={<ShufflePage isAdmin={admin.allowed} />} />
            <Route path="/awards" element={<AwardsPage />} />
            <Route path="/login" element={session ? <Navigate to="/admin" replace /> : <LoginPage />} />
            <Route path="/admin" element={adminPage} />
            <Route path="/privacy" element={<LegalPage page="privacy" />} />
            <Route path="/terms" element={<LegalPage page="terms" />} />
            <Route path="/credits" element={<LegalPage page="credits" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </main>
      {!inAdminArea && <Footer />}
    </div>
  )
}
