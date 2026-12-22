import { useEffect, useMemo, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import OfflineBanner from './OfflineBanner'
import RefreshButton from './RefreshButton'
import WhatsNew from './WhatsNew'
import Logo from './ui/Logo'
import { IconCash, IconDashboard, IconFlag, IconMap, IconPie, IconSliders, IconTour, IconTrash } from './ui/Icons'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { IS_DEMO } from '../demo/demoInfo'
import { resetDemo } from '../demo/reset'
import { formatEuro, formatPercent } from '../lib/format'
import { globalStats } from '../lib/stats'
import { logout } from '../services/users'
import { saveTour } from '../services/tours'
import { autoCountUnits } from '../lib/logements'
import { autoCheckAddresses, needsCheck } from '../lib/addressCheck'
import { useToast } from './ui/Toast'
import { loadSavedMissing, runMissingScan, useMissingBuildings } from '../lib/missingBuildings'
import { loadSavedUncovered, useUncoveredHouses } from '../lib/uncoveredHouses'
import { findDuplicates } from '../lib/duplicates'
import { isUnchecked } from '../services/houseRemovals'
import { useIsPhone } from '../hooks/useIsPhone'

const MEMBER_NAV = [
  { to: '/tournee', icon: <IconTour />, label: 'Ma tournée', short: 'Ma tournée', sub: 'rues et maisons' },
  { to: '/stats', icon: <IconDashboard />, label: 'Tableau de bord', short: 'Mon bilan', sub: 'dons, avancement' },
]
// Menu admin : une tuile par rubrique, avec sa couleur et un chiffre clé.
const ADMIN_NAV = [
  { to: '/admin', icon: <IconPie />, tone: 'green', label: 'Tableau de bord', short: 'Bilan', end: true, stat: (g) => `${formatPercent(g.progress)} fait` },
  { to: '/admin/carte', icon: <IconMap />, tone: 'brand', label: 'Tournées', stat: (g, n) => `${n} binôme${n > 1 ? 's' : ''}` },
  { to: '/admin/dons', icon: <IconCash />, tone: 'ocre', label: 'Dons', stat: (g) => formatEuro(g.amount) },
  { to: '/admin/signalements', icon: <IconFlag />, tone: 'red', label: 'Signalements', short: 'Signaler', stat: (g, n, todo) => (todo.reports ? `${todo.reports} en attente` : 'aucun en attente'), badge: (todo) => todo.reports, badgeTitle: 'Signalements en attente' },
  { to: '/admin/supprimees', icon: <IconTrash />, tone: 'red', label: 'Maisons supprimées', short: 'Supprimées', stat: (g, n, todo) => (todo.removed ? `${todo.removed} à vérifier` : 'aucune à vérifier'), badge: (todo) => todo.removed, badgeTitle: 'Maisons supprimées à vérifier' },
  { to: '/admin/reglages', icon: <IconSliders />, tone: 'blue', label: 'Réglages', stat: (g, n, todo) => {
    const k = todo.check
    return k ? `${k} maison${k > 1 ? 's' : ''} à vérifier` : 'Accès, export'
  }, badge: (todo) => todo.check },
]

export default function Layout() {
  const { isAdmin, profile } = useAuth()
  const { settings, year, tours, toursById, statesById, reports } = useData()
  // Maisons sans bâtiment : recherchées une fois par visite, pour la pastille rouge de Réglages.
  const { rows: missingRows, scan: missingScan } = useMissingBuildings(toursById)
  const missing = missingRows.length
  // Maisons hors tournée : dernière analyse gardée sur l'appareil, ou onglet des réglages ouvert.
  const uncovered = useUncoveredHouses(isAdmin ? tours : null).rows.length
  const dups = useMemo(() => (isAdmin ? findDuplicates(tours, statesById).length : 0), [isAdmin, tours, statesById])
  // « Maisons à vérifier » n'existe plus sur ordinateur (Dylan, 2026-12-05) : plus de pastille.
  const phone = useIsPhone()
  const todo = { check: phone ? missing + uncovered + dups : 0, reports: reports.filter((r) => !r.done && r.page !== 'suppression').length, removed: (tours ?? []).reduce((n, t) => n + (t.removedHouses ?? []).filter(isUnchecked).length, 0) }
  useEffect(() => {
    if (!isAdmin || !phone || missingScan || !tours?.length) return undefined
    // Recherche gardée d'une visite à l'autre ; sinon elle est relancée, plus tard, pour
    // laisser les cartes de la page se charger d'abord.
    let later = 0
    let off = false
    const timer = setTimeout(() => {
      loadSavedUncovered()
      loadSavedMissing().then((known) => { if (!known && !off) later = setTimeout(() => runMissingScan(tours), 20000) })
    }, 6000)
    return () => { off = true; clearTimeout(timer); clearTimeout(later) }
  }, [isAdmin, phone, missingScan, tours?.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const global = useMemo(() => (isAdmin ? globalStats(tours, statesById) : null), [isAdmin, tours, statesById])
  const nav = isAdmin ? ADMIN_NAV : MEMBER_NAV
  // Côté admin, les nouvelles maisons sont vérifiées toutes seules : d'abord avec la BDNB
  // (position, doublons, dépendances, tournées en double, maisons oubliées), puis les
  // logements des immeubles sont comptés auprès de l'IGN. Un seul travail à la fois, pour
  // que l'un n'écrase pas les maisons enregistrées par l'autre.
  const toast = useToast()
  const latest = useRef({ tours, statesById })
  latest.current = { tours, statesById }
  useEffect(() => {
    if (!isAdmin || IS_DEMO || !tours?.length) return undefined
    const timer = setTimeout(() => {
      if (!needsCheck(tours)) return autoCountUnits(tours, saveTour, latest.current.statesById)
      autoCheckAddresses(() => latest.current.tours, latest.current.statesById, saveTour, (r) => {
        const parts = [
          r.moved && `${r.moved} replacée${r.moved > 1 ? 's' : ''} sur leur bâtiment`,
          r.duplicates && `${r.duplicates} doublon${r.duplicates > 1 ? 's' : ''} retiré${r.duplicates > 1 ? 's' : ''}`,
          r.annexes && `${r.annexes} dépendance${r.annexes > 1 ? 's' : ''} retirée${r.annexes > 1 ? 's' : ''}`,
          r.shared && `${r.shared} en double entre tournées`,
          r.added && `${r.added} oubliée${r.added > 1 ? 's' : ''} ajoutée${r.added > 1 ? 's' : ''}`,
        ].filter(Boolean)
        if (parts.length) toast(`Adresses vérifiées : ${parts.join(', ')}`)
      })
    }, 3000)
    return () => clearTimeout(timer)
  }, [isAdmin, tours, toast])
  // Carte de la tournée en plein écran (binôme, ou vue terrain d'un admin).
  const { pathname } = useLocation()
  const fullMap = /^\/tournee\/./.test(pathname) || /\/terrain\/./.test(pathname) || pathname === '/admin/carte'

  return (
    <div className={`shell ${isAdmin ? 'shell-admin' : 'shell-member'}${fullMap ? ' shell-fullmap' : ''}`}>
      <header className="topbar">
        <div className="brand"><Logo size={30} className="brand-mark" /><strong className="wordmark">Calen<span>Tour</span></strong> <span className="brand-year">{year}</span></div>
        <div className="topbar-right">
          {IS_DEMO && <button type="button" className="btn-sm btn-ghost" onClick={resetDemo} title="Réinitialiser la démo">↺ <span className="hide-mobile">Réinitialiser la démo</span></button>}
          {!isAdmin && <RefreshButton />}
          <span className="who small hide-mobile">{profile?.name}</span>
          <button type="button" className="btn-sm btn-ghost" onClick={logout}>Quitter</button>
        </div>
      </header>
      {isAdmin && (
        <aside className="sidebar">
          <div className="sidebar-amicale small muted">{settings?.amicale}</div>
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={`side-tile tone-${n.tone}`}>
              <span className="side-tile-icon">{n.icon}</span>
              <span className="side-tile-text"><strong>{n.label}</strong><small>{n.stat(global, tours.length, todo)}</small></span>
              {n.badge?.(todo) ? <span className="nav-badge" title={n.badgeTitle ?? 'Maisons à vérifier'}>{n.badge(todo)}</span> : null}
            </NavLink>
          ))}
          <div className="side-goal">
            <span className="side-goal-label">Objectif de l’amicale</span>
            <div className="side-goal-bar"><i style={{ width: `${Math.round(global.progress * 100)}%` }} /></div>
            <strong>{global.done} maisons sur {global.total}</strong>
          </div>
        </aside>
      )}
      <main className="main">
        <OfflineBanner />
        <Outlet />
        <WhatsNew isAdmin={isAdmin} />
      </main>
      {!isAdmin && !fullMap && (
        <nav className="member-bar" aria-label="Navigation">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} className="member-bar-btn"><strong>{n.icon}{n.short}</strong><small>{n.sub}</small></NavLink>
          ))}
        </nav>
      )}
      {isAdmin && <nav className="tabbar">
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={`tab${n.tone ? ` tone-${n.tone}` : ''}`}><span className="tab-icon">{n.icon}{n.badge?.(todo) ? <span className="nav-badge">{n.badge(todo)}</span> : null}</span><span className="tab-label">{n.short ?? n.label}</span></NavLink>
        ))}
      </nav>}
    </div>
  )
}
