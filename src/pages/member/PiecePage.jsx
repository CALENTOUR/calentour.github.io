import { useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import TourMap, { buildingStatus, tourPoints } from '../../components/map/TourMap'
import { fitPoints } from '../../components/map/useMapLibre'
import MapLegend from '../../components/map/MapLegend'
import MapFilter, { matchesFilter, useMapFilter } from '../../components/map/MapFilter'
import AddHouseSheet from '../../components/AddHouseSheet'
import HouseSheet from '../../components/HouseSheet'
import NoTour from '../../components/NoTour'
import RefreshButton from '../../components/RefreshButton'
import Sheet from '../../components/ui/Sheet'
import Confetti from '../../components/ui/Confetti'
import ProgressRing from '../../components/ui/ProgressRing'
import { useToast } from '../../components/ui/Toast'
import { STATUSES } from '../../config/constants'
import { useTourContext } from '../../hooks/useTourContext'
import { formatEuro, formatPercent } from '../../lib/format'
import { pieceLabels } from '../../lib/places'
import { sortHouses, tourStats } from '../../lib/stats'
import { dwellingKey } from '../../services/state'
import { saveTour } from '../../services/tours'
import { moveHouse } from '../../services/houseMoves'

// Place laissée autour des rues quand la carte se cadre : sous les onglets des
// rues en haut, au-dessus du bouton « Quitter la carte » en bas, à gauche des boutons.
const FILTER_NOTE = { todo: 'à faire', again: 'absentes / à repasser', both: 'à faire ou absentes / à repasser' }

const FIT_PADDING = { top: 70, bottom: 90, left: 30, right: 90 }

// « Ma tournée » en vue carte : carte 3D plein écran, un encart en haut avec le
// village et la rue en cours (on change de rue en la touchant). À droite, un petit
// camembert d'avancement (le toucher ouvre la liste des maisons) et l'ajout
// d'une maison oubliée.
export default function PiecePage() {
  const { pieceId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  // Rue choisie en touchant la carte : on garde le zoom au lieu de recadrer toute la rue.
  const keepView = Boolean(location.state?.keepView)
  const toast = useToast()
  const { tour, state, year, user, base } = useTourContext()
  const [openHouseId, setOpenHouseId] = useState(null)
  const [listOpen, setListOpen] = useState(false)
  const [party, setParty] = useState(0)
  const [adding, setAdding] = useState(false)
  const [newPoint, setNewPoint] = useState(null)
  const mapRef = useRef(null)
  // Fiche qui vient de se fermer : un toucher en trop tomberait sur la carte et
  // ouvrirait la maison d'à côté (souvent la même adresse « bis »). On l'ignore.
  const closedAt = useRef(0)
  const focus = !pieceId || pieceId === 'tout' ? null : pieceId
  const h = state?.h ?? {}

  const houses = useMemo(
    () => (tour ? sortHouses(tour.houses.filter((x) => (focus ? x.pieceId === focus : true)), tour.pieces) : []),
    [tour, focus],
  )
  // Filtre de la carte (tout, à faire, absents / à repasser, les deux) : les autres maisons
  // disparaissent de la carte. La maison ouverte reste affichée jusqu'à sa fermeture.
  const [filter, setFilter] = useMapFilter()
  const tours = useMemo(() => {
    if (!tour) return []
    if (filter === 'all') return [tour]
    return [{ ...tour, houses: tour.houses.filter((x) => x.id === openHouseId || matchesFilter(x, state?.h ?? {}, filter)) }]
  }, [tour, state, filter, openHouseId])
  const shown = filter === 'all' ? null : (tours[0]?.houses ?? []).filter((x) => x.id !== openHouseId && (!focus || x.pieceId === focus)).length
  const statesById = useMemo(() => (tour ? { [tour.id]: state } : {}), [tour, state])
  const labels = useMemo(() => pieceLabels(tour), [tour])
  const village = focus ? labels[focus]?.village : null

  if (!tour) return <NoTour />
  const stats = tourStats(tour, state)
  const listHouses = houses
  const ps = (focus ? stats.byPiece[focus] : stats) ?? stats
  const statusOf = (house) => (house.units?.length ? buildingStatus(house, h) : h[dwellingKey(house.id)]?.s ?? 'todo')
  const openHouse = tour.houses.find((x) => x.id === openHouseId)
  const title = focus ? labels[focus]?.full : 'Toute ma tournée'

  const fit = (id) => {
    fitPoints(mapRef.current, tourPoints(tours, id), { padding: FIT_PADDING, maxZoom: 18 })
  }
  const choosePiece = (id, { keep = false } = {}) => {
    if (id === focus) { if (!keep) fit(id) }
    else navigate(`${base}/${id ?? 'tout'}`, keep ? { state: { keepView: true } } : undefined)
  }
  const chipCount = (todo, total) => (total && !todo ? '✓' : todo)
  const goTo = (house) => {
    setListOpen(false)
    const map = mapRef.current
    if (map) map.flyTo({ center: [house.lng, house.lat], zoom: Math.max(map.getZoom(), 17.5), offset: [0, -80], duration: 800 })
    setOpenHouseId(house.id)
  }

  // Toucher une rue l'ouvre ; en mode ajout, toucher la carte place la nouvelle maison.
  const onMapClick = (e, m) => {
    if (adding) {
      setAdding(false)
      setNewPoint(e.lngLat)
      return
    }
    // Zone de toucher large (doigt sur téléphone) : on garde l'autre rue la plus proche.
    const box = [[e.point.x - 32, e.point.y - 32], [e.point.x + 32, e.point.y + 32]]
    const gap = (f) => Math.min(...(f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates)
      .flat().map((c) => { const p = m.project(c); return Math.hypot(p.x - e.point.x, p.y - e.point.y) }))
    const hit = m.queryRenderedFeatures(box, { layers: ['pieces'] }).filter((f) => f.properties.pieceId !== focus).sort((a, b) => gap(a) - gap(b))[0]
    if (hit && hit.properties.pieceId !== focus) choosePiece(hit.properties.pieceId, { keep: true })
  }
  const addHouse = (house) => saveTour(tour.id, { houses: [...tour.houses, house] })
    .then(() => toast(`${house.label} ajoutée`))
    .catch((err) => toast(`Ajout impossible : ${err.message}`))
  // Maison mal placée (en face de son bâtiment) : elle vient ici avec tout son historique.
  const relocate = (house, point) => {
    const { moved, done } = moveHouse({ tour, house, point, user })
    done.catch((err) => toast(`Déplacement impossible : ${err.message}`))
    toast(`📍 ${house.label} déplacée ici`)
    goTo(moved)
  }

  const onSaved = (status, amount) => {
    if (status === 'given') {
      setParty(Date.now())
      toast(`Merci ! ${formatEuro(amount)} enregistrés 🎉`)
    } else if (status === 'todo') {
      toast('Passage annulé')
    } else {
      toast(navigator.onLine ? `${STATUSES[status].label} enregistré` : 'Enregistré sur le téléphone, envoi au retour du réseau')
    }
  }

  return (
    <div className="fullmap">
      {!openHouse && !listOpen && !newPoint && <button type="button" className="map-quit" onClick={() => navigate(base)}>✕ Quitter la carte</button>}
      <TourMap
        tours={tours}
        statesById={statesById}
        focusPieceId={focus}
        fitPadding={FIT_PADDING}
        showMe
        streetLabels
        selectedHouseId={openHouse?.id ?? null}
        // Ajout ou déplacement d'une maison : le plan peut être décalé par rapport au vrai
        // bâtiment, on impose la photo satellite le temps de toucher le toit, puis on revient
        // au fond choisi par le binôme (rien n'est enregistré).
        forceLook={adding || newPoint ? 'satellite' : null}
        onHouseClick={adding ? undefined : (p) => { if (Date.now() - closedAt.current < 800) return; const house = tour.houses.find((x) => x.id === p.houseId); if (!house) return; if (focus && house.pieceId !== focus) choosePiece(house.pieceId, { keep: true }); goTo(house) }}
        onMapClick={onMapClick}
        autoFit={!keepView}
        onReady={(m) => {
          mapRef.current = m
          // Arrivée par « Me localiser » : la carte s'ouvre centrée sur le binôme.
          const me = location.state?.me
          if (me) m.jumpTo({ center: me, zoom: Math.max(m.getZoom(), 17.5) })
        }}
        className="fullmap-map"
      />

      {!openHouse && !listOpen && !newPoint && <RefreshButton className="map-refresh" />}

      {/* Un seul encart en haut : le village et la rue en cours. On change de rue en la touchant sur la carte. */}
      <button type="button" className="map-here" onClick={() => fit(focus)} title="Recadrer la carte">
        {village && <span className="map-here-village">{village}</span>}
        <strong>{focus ? labels[focus]?.street : 'Toute ma tournée'}</strong>
        <span className="chip-pct" title="Maisons restantes">{chipCount(ps.total - ps.done, ps.total)}</span>
      </button>

      {shown !== null && !openHouse && !listOpen && !newPoint && (
        <button type="button" className="map-filter-note" onClick={() => setFilter('all')} title="Afficher toutes les maisons">
          {shown ? `${shown} maison${shown > 1 ? 's' : ''}` : 'Aucune maison'} {FILTER_NOTE[filter]} <span aria-hidden="true">✕</span>
        </button>
      )}

      {adding && <div className="map-note map-note-action" role="status"><span>🛰️ <strong>Vue satellite activée</strong> : touche le vrai toit de la maison sur la photo (le plan peut être décalé).</span> <button type="button" className="btn-sm" onClick={() => setAdding(false)}>Annuler</button></div>}

      <div className="map-side">
        <MapFilter value={filter} onChange={setFilter} hidden={Boolean(openHouse || listOpen || newPoint)} />
        <MapLegend hidden={Boolean(openHouse || listOpen || newPoint)} />
        <button type="button" className="mini-pie" onClick={() => setListOpen(true)} aria-label={`${formatPercent(ps.progress)} fait, ouvrir la liste des maisons`} title="Liste des maisons">
          <ProgressRing value={ps.progress} size={58} stroke={7} color="var(--green)">
            <strong>{Math.round(ps.progress * 100)}%</strong>
          </ProgressRing>
        </button>
        <button type="button" className={`fab-add${adding ? ' on' : ''}`} onClick={() => setAdding((v) => !v)} aria-label="Ajouter une maison oubliée" title="Ajouter une maison oubliée">{adding ? '✕' : (
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 11.5 11 4l8 7.5" /><path d="M5.5 9.5V20h6" /><path d="M18 14v7M14.5 17.5h7" />
          </svg>
        )}</button>
      </div>

      {listOpen && (
        <Sheet title={title} subtitle={`${ps.done}/${ps.total} faites · ${formatPercent(ps.progress)} · ${formatEuro(ps.amount)}`} onClose={() => setListOpen(false)}>
          <ul className="house-list">
            {listHouses.map((x) => {
              const st = STATUSES[statusOf(x)]
              const entry = x.units?.length ? null : h[dwellingKey(x.id)]
              return (
                <li key={x.id}>
                  <button type="button" className="house-row" onClick={() => goTo(x)}>
                    <span className="dot" style={{ background: st.color, borderColor: st.stroke }} />
                    <span className="spacer">
                      {x.label}
                      {x.units?.length ? <span className="small muted"> · 🏢 {x.units.length} logements</span> : null}
                      {tour.notes?.[x.id] ? <span className="small muted note-inline"> · 💬 {tour.notes[x.id].t}</span> : null}
                    </span>
                    <span className="small" style={{ color: st.key === 'todo' ? 'var(--muted)' : st.stroke }}>
                      {entry?.s === 'given' ? formatEuro(entry.amount) : st.short}
                    </span>
                  </button>
                </li>
              )
            })}
            {!listHouses.length && <li className="muted small">Aucune maison sur cette rue. Ajoute-les avec le bouton « ＋🏠 Maison ».</li>}
          </ul>
        </Sheet>
      )}

      {newPoint && <AddHouseSheet tour={tour} point={newPoint} onAdd={addHouse} onOpen={goTo} onMove={relocate} onClose={() => setNewPoint(null)} />}

      {openHouse && (
        <HouseSheet tour={tour} house={openHouse} state={state} year={year} user={user} onClose={() => { closedAt.current = Date.now(); setOpenHouseId(null) }} onSaved={onSaved} onOpen={goTo} />
      )}
      <Confetti trigger={party} />
    </div>
  )
}
