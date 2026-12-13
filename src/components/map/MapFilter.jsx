import { useState } from 'react'
import { LIT_COLORS } from './houseBuildings'
import { dwellingKey } from '../../services/state'

// Filtre de la carte du binôme : toutes les maisons, seulement celles à faire,
// seulement les absents / à repasser, ou les deux. Le choix est gardé sur le téléphone.
const KEY = 'calentour-map-filter'
export const FILTERS = [
  { key: 'all', label: 'Toutes les maisons', colors: ['todo', 'given', 'again', 'refused'] },
  { key: 'todo', label: 'À faire', colors: ['todo'] },
  { key: 'again', label: 'Absents / à repasser', colors: ['again'] },
  { key: 'both', label: 'À faire + absents / à repasser', colors: ['todo', 'again'] },
]
const WANTED = { todo: ['todo'], again: ['again'], both: ['todo', 'again'] }

export function useMapFilter() {
  const [value, setValue] = useState(() => {
    try { const v = localStorage.getItem(KEY); return FILTERS.some((f) => f.key === v) ? v : 'all' } catch { return 'all' }
  })
  const change = (v) => {
    setValue(v)
    try { localStorage.setItem(KEY, v) } catch { /* stockage indisponible */ }
  }
  return [value, change]
}

// Une maison passe le filtre si son état (ou celui d'un de ses logements) est voulu.
export function matchesFilter(house, h, filter) {
  const wanted = WANTED[filter]
  if (!wanted) return true
  const states = house.units?.length
    ? house.units.map((u) => h[dwellingKey(house.id, u.id)]?.s ?? 'todo')
    : [h[dwellingKey(house.id)]?.s ?? 'todo']
  return states.some((s) => wanted.includes(s))
}

const Swatch = ({ colors }) => (
  <span className={`filter-dots n${colors.length}`}>{colors.map((k) => <i key={k} style={{ background: LIT_COLORS[k] }} />)}</span>
)

export default function MapFilter({ value, onChange, hidden = false }) {
  const [open, setOpen] = useState(false)
  const current = FILTERS.find((f) => f.key === value) ?? FILTERS[0]
  const pick = (k) => { onChange(k); setOpen(false) }
  return (
    <div className="map-legend-wrap">
      {open && !hidden && (
        <div className="house-legend map-filter-menu" role="dialog" aria-label="Maisons affichées">
          <div className="house-legend-head">
            <strong>Maisons affichées</strong>
            <button type="button" className="legend-close" onClick={() => setOpen(false)} aria-label="Fermer">✕</button>
          </div>
          <ul>
            {FILTERS.map((f) => (
              <li key={f.key}>
                <button type="button" className={f.key === value ? 'on' : ''} aria-pressed={f.key === value} onClick={() => pick(f.key)}>
                  <Swatch colors={f.colors} />{f.label}{f.key === value ? <span className="filter-check" aria-hidden="true">✓</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <button type="button" className={`legend-btn filter-btn${value !== 'all' ? ' active' : ''}`} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={`Maisons affichées : ${current.label}`} title="Maisons affichées">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4 2v-8z" /></svg>
        {value !== 'all' && <Swatch colors={current.colors} />}
      </button>
    </div>
  )
}
