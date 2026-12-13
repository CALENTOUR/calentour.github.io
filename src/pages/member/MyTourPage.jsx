import { Link } from 'react-router-dom'
import LocateButton from '../../components/LocateButton'
import NoTour from '../../components/NoTour'
import ReportButton from '../../components/ReportButton'
import { useAuth } from '../../context/AuthContext'
import StreetArt from '../../components/ui/StreetArt'
import { useTourContext } from '../../hooks/useTourContext'
import { formatEuro } from '../../lib/format'
import { pieceLabels } from '../../lib/places'
import { tourStats } from '../../lib/stats'

// « Ma tournée » : un bouton par rue avec le nombre de maisons restantes ;
// toucher une rue ouvre sa carte en plein écran. En haut, bascule vers la carte
// de toute la tournée.
export default function MyTourPage() {
  const { tour, state, base, user, year } = useTourContext()
  const { isAdmin } = useAuth()
  if (!tour) return <NoTour />
  const s = tourStats(tour, state)
  const labels = pieceLabels(tour)
  // Plusieurs villages : un onglet par village d'abord, puis ses rues.
  const villages = [...new Set(tour.pieces.map((p) => labels[p.id].village).filter(Boolean))]
  const todoIn = (v) => tour.pieces.filter((p) => labels[p.id].village === v).reduce((n, p) => n + s.byPiece[p.id].counts.todo, 0)
  const groups = villages.length > 1 ? [...villages, null].map((v) => [v, tour.pieces.filter((p) => (labels[p.id].village || null) === v)]).filter(([, ps]) => ps.length) : [[null, tour.pieces]]

  return (
    <div className="page stack">
      <div className="tour-head" style={{ '--tour': tour.color }}>
        <div className="tour-head-row">
          <div className="spacer">
            <span className="kicker">Tournée n°{tour.number}</span>
            <h1>{tour.name}</h1>
          </div>
          <div className="tour-head-left">
            <strong>{s.counts.todo}</strong>
            <span>maison{s.counts.todo > 1 ? 's' : ''} à faire</span>
            {s.counts.again > 0 && <span className="tour-head-again">+ {s.counts.again} absent{s.counts.again > 1 ? 's' : ''} à repasser</span>}
          </div>
        </div>
        <StreetArt />
      </div>
      {!isAdmin && <ReportButton tour={tour} user={user} year={year} />}

      {tour.pieces.length > 0 && <LocateButton tour={tour} base={base} />}

      <div className="sector-list">
        {groups.map(([v, pieces]) => (
          <div key={v ?? 'all'} className="sector-group">
            {v && <h2 className="sector-group-title">{v}<span className="chip-pct">{todoIn(v) || '✓'}</span></h2>}
        {pieces.map((p) => {
          const ps = s.byPiece[p.id]
          const done = ps.total > 0 && !ps.counts.todo
          return (
            <Link key={p.id} to={`${base}/${p.id}`} className={`sector-card${done ? ' sector-done' : ''}`} style={{ '--tour': tour.color }}>
              <div className="sector-count">
                {done ? <span className="sector-trophy">🏆</span> : <><strong>{ps.counts.todo}</strong><span>à faire</span></>}
              </div>
              <div className="spacer">
                <strong className="sector-name">{labels[p.id].street}</strong>
                {labels[p.id].others.length > 0 && (
                  <span className="sector-others">+ {labels[p.id].others.map((r) => `${r.name} (${r.count})`).join(', ')}</span>
                )}
                <div className="sector-bar"><i style={{ width: `${Math.round(ps.progress * 100)}%` }} /></div>
                <div className="small muted">
                  {ps.done}/{ps.total} faites{ps.counts.again ? ` · ${ps.counts.again} absent${ps.counts.again > 1 ? 's' : ''} à repasser` : ''}{ps.amount ? ` · ${formatEuro(ps.amount)}` : ''}
                </div>
              </div>
              <span className="sector-go" aria-hidden="true">🗺️<small>Ouvrir</small></span>
            </Link>
          )
        })}
          </div>
        ))}
        {tour.pieces.length > 1 && (
          <Link to={`${base}/tout`} className="sector-card sector-all">
            <div className="sector-count"><strong>{s.counts.todo}</strong><span>à faire</span></div>
            <strong className="spacer sector-name">Toute ma tournée</strong>
            <span className="sector-go" aria-hidden="true">🗺️<small>Ouvrir</small></span>
          </Link>
        )}
        {!tour.pieces.length && <p className="muted">Aucune rue pour l’instant. Un administrateur doit tracer la tournée.</p>}
      </div>
    </div>
  )
}
