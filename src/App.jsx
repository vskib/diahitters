import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { scoreQueue } from './lib/useScoreQueue.js'
import { isConfigured, isMissingFunction, supabase } from './lib/supabaseClient.js'
import AnnouncementBanner from './components/AnnouncementBanner.jsx'
import AdminNavbar from './components/AdminNavbar.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Navbar from './components/Navbar.jsx'
import PullToRefresh from './components/PullToRefresh.jsx'
import Footer from './components/Footer.jsx'
import { SkeletonCards } from './components/Skeleton.jsx'
import HomePage from './pages/HomePage.jsx'
import AboutPage from './pages/AboutPage.jsx'
import HistoryPage from './pages/HistoryPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import StatusPage from './pages/StatusPage.jsx'
import BracketsPage from './pages/BracketsPage.jsx'
import ShufflePage from './pages/ShufflePage.jsx'
import AwardsPage from './pages/AwardsPage.jsx'
import SamplePage from './pages/SamplePage.jsx'
import LegalPage from './pages/LegalPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'
import MyTeamPage from './pages/MyTeamPage.jsx'
import ScorePage from './pages/ScorePage.jsx'
import TvPage from './pages/TvPage.jsx'

/** 'admin', 'scorekeeper' or null. Works before 14_scorekeepers.sql has been run, too. */
async function getRole() {
  const { data, error } = await supabase.rpc('my_role')
  if (!isMissingFunction(error)) return data
  return (await supabase.rpc('is_admin')).data === true ? 'admin' : null
}

export default function App() {
  const [session, setSession] = useState(undefined)
  const [admin, setAdmin] = useState({ checked: false, role: null })
  const userId = session?.user.id
  const { pathname } = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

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
    setAdmin({ checked: false, role: null })
    if (userId) {
      getRole().then(role => {
        if (current) setAdmin({ checked: true, role })
      })
    }
    return () => {
      current = false
    }
  }, [userId])

  // Points left on this phone from a match with no signal.
  useEffect(() => {
    if (admin.role) scoreQueue.flush()
  }, [admin.role])

  const isAdmin = admin.role === 'admin'
  let adminPage
  let scorePage
  if (session === null) adminPage = scorePage = <Navigate to="/login" replace />
  else if (!session || !admin.checked)
    adminPage = scorePage = (
      <div className="dh-page py-10">
        <SkeletonCards />
      </div>
    )
  else if (admin.role) {
    adminPage = isAdmin ? <AdminDashboard /> : <Navigate to="/score" replace />
    scorePage = <ScorePage />
  } else {
    adminPage = scorePage = (
      <div className="dh-page py-16 text-center">
        <h1 className="dh-h1">Not an organizer account</h1>
        <p className="mt-3 text-slate-600">
          {session.user.email} is signed in but isn't an admin or a scorekeeper. Ask an admin to add
          it under Scorekeepers. To make it an admin, see the last lines of SUPABASE_SCHEMA.sql.
        </p>
        <button type="button" onClick={signOut} className="dh-btn-primary mt-6">
          Sign out
        </button>
      </div>
    )
  }

  const inAdminArea = /^\/(admin|score)/.test(pathname) && Boolean(session) && Boolean(admin.role)

  if (pathname.replace(/\/$/, '') === '/tv')
    return (
      <ErrorBoundary>
        <TvPage />
      </ErrorBoundary>
    )

  return (
    <div
      className={`min-h-[100dvh] flex flex-col ${inAdminArea ? 'dh-safe-bottom bg-[#EEF2F8]' : ''}`}
    >
      <PullToRefresh />
      {inAdminArea ? (
        <AdminNavbar isAdmin={isAdmin} email={session.user.email} onSignOut={signOut} />
      ) : (
        <Navbar session={session} onSignOut={signOut} />
      )}
      {!isConfigured && (
        <p className="bg-gold px-4 py-2 text-center text-sm font-semibold">
          Supabase isn't connected yet. Add your project URL and anon key to .env, then restart the
          app.
        </p>
      )}
      {!inAdminArea && isConfigured && <AnnouncementBanner />}
      {/* The scoring page covers the header, which would show through a fade. */}
      <main key={pathname} className={`flex-1 ${pathname === '/score' ? '' : 't-page'}`}>
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/status" element={<StatusPage isAdmin={isAdmin} />} />
            <Route path="/team" element={<MyTeamPage isAdmin={isAdmin} />} />
            <Route path="/brackets" element={<BracketsPage />} />
            <Route path="/shuffle" element={<ShufflePage isAdmin={isAdmin} />} />
            <Route path="/awards" element={<AwardsPage />} />
            <Route path="/demo" element={<SamplePage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route
              path="/login"
              element={session ? <Navigate to="/admin" replace /> : <LoginPage />}
            />
            <Route path="/admin" element={adminPage} />
            <Route path="/score" element={scorePage} />
            <Route path="/privacy" element={<LegalPage page="privacy" />} />
            <Route path="/terms" element={<LegalPage page="terms" />} />
            <Route path="/credits" element={<LegalPage page="credits" />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </ErrorBoundary>
      </main>
      {!inAdminArea && <Footer />}
    </div>
  )
}
