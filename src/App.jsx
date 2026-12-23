import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { DataProvider, useData } from './context/DataContext'
import { ToastProvider } from './components/ui/Toast'
import Layout from './components/Layout'
import { isFirebaseConfigured } from './lib/firebase'
import { logout } from './services/users'
import LoginPage from './pages/LoginPage'
import SetupPage from './pages/SetupPage'
import MyTourPage from './pages/member/MyTourPage'
import PiecePage from './pages/member/PiecePage'
import MyStatsPage from './pages/member/MyStatsPage'
import DashboardPage from './pages/admin/DashboardPage'
import ToursMapPage from './pages/admin/ToursMapPage'
import TourEditPage from './pages/admin/TourEditPage'
import DonsPage from './pages/admin/DonsPage'
import SettingsPage from './pages/admin/SettingsPage'
import ReportsPage from './pages/admin/ReportsPage'
import RemovedHousesPage from './pages/admin/RemovedHousesPage'
import Logo from './components/ui/Logo'
import LoadingScreen from './components/LoadingScreen'

function Screen({ children }) {
  return <div className="login-screen"><div className="login-card stack">{children}</div></div>
}

function Gate() {
  const { status, isAdmin } = useAuth()
  const { settings, loading } = useData()

  if (status === 'loading' || settings === undefined) {
    const waiting = [status === 'loading' && 'compte', settings === undefined && 'réglages de l’amicale'].filter(Boolean)
    return <LoadingScreen waiting={waiting} />
  }
  if (status === 'signedOut') return settings === null ? <SetupPage /> : <LoginPage />
  if (status === 'noProfile' || status === 'inactive') {
    return (
      <Screen>
        <h2>Accès non autorisé</h2>
        <p className="muted">{status === 'inactive' ? 'Cet accès a été désactivé. Demande ton nouvel identifiant à un administrateur.' : 'Ce compte n’est pas rattaché à l’amicale.'}</p>
        <button onClick={logout}>Se déconnecter</button>
      </Screen>
    )
  }
  if (loading) return <LoadingScreen label="Chargement de la tournée…" waiting={['tournée']} />

  return (
    <Routes>
      <Route element={<Layout />}>
        {!isAdmin && (
          <>
            <Route path="/tournee" element={<MyTourPage />} />
            <Route path="/tournee/:pieceId" element={<PiecePage />} />
            <Route path="/stats" element={<MyStatsPage />} />
          </>
        )}
        {isAdmin && (
          <>
            <Route path="/admin" element={<DashboardPage />} />
            <Route path="/admin/carte" element={<ToursMapPage />} />
            <Route path="/admin/tournees" element={<Navigate to="/admin/carte" replace />} />
            <Route path="/admin/tournees/:tourId" element={<TourEditPage />} />
            <Route path="/admin/tournees/:tourId/terrain" element={<MyTourPage />} />
            <Route path="/admin/tournees/:tourId/terrain/:pieceId" element={<PiecePage />} />
            <Route path="/admin/dons" element={<DonsPage />} />
            <Route path="/admin/signalements" element={<ReportsPage />} />
            {/* Plus d'onglet (Dylan, 2026-12-23) : page gardée, joignable par son adresse, pour restaurer une maison. */}
            <Route path="/admin/supprimees" element={<RemovedHousesPage />} />
            <Route path="/admin/reglages" element={<SettingsPage />} />
          </>
        )}
        <Route path="*" element={<Navigate to={isAdmin ? '/admin' : '/tournee'} replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  if (!isFirebaseConfigured) {
    return (
      <Screen>
        <Logo size={72} className="logo-big" />
        <h2>Configuration Firebase manquante</h2>
        <p className="muted">Renseignez les clés Firebase (voir <code>docs/INSTALLATION.md</code>).</p>
        <a className="btn btn-primary" href={`${import.meta.env.BASE_URL}demo/`}>Voir la démonstration</a>
      </Screen>
    )
  }
  return (
    <ToastProvider>
      <AuthProvider>
        <DataProvider>
          <HashRouter>
            <Gate />
          </HashRouter>
        </DataProvider>
      </AuthProvider>
    </ToastProvider>
  )
}
