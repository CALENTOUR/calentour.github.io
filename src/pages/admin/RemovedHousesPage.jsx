import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useToast } from '../../components/ui/Toast'
import { useAuth } from '../../context/AuthContext'
import { useData } from '../../context/DataContext'
import { formatDate, formatEuro } from '../../lib/format'
import { STATUSES } from '../../config/constants'
import { isUnchecked, passagesOf, removedHouses, restoreHouse, setRemovalChecked } from '../../services/houseRemovals'

// Onglet « Maisons supprimées » : les adresses retirées par les binômes avec le bouton
// « Supprimer de la tournée ». La suppression est déjà effective ; les admins vérifient de
// temps en temps sur place et peuvent remettre la maison dans sa tournée.
export default function RemovedHousesPage() {
  const { tours, statesById } = useData()
  const { profile } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState('open')
  const [busy, setBusy] = useState(null)
  const all = useMemo(() => removedHouses(tours), [tours])
  const open = all.filter((r) => isUnchecked(r.house))
  const done = all.filter((r) => !isUnchecked(r.house))
  const list = tab === 'open' ? open : done
  const run = async (r, work, ok) => {
    setBusy(r.house.id)
    try { await work(); toast(ok) } catch (err) { toast(`Erreur : ${err.message}`) } finally { setBusy(null) }
  }
  const restore = (r) => run(r, () => restoreHouse(r.tour, r.house), `${r.house.label} remise dans la tournée ${r.tour.number}`)
  const check = (r, on) => run(r, () => setRemovalChecked(r.tour, r.house, profile, on), on ? `${r.house.label} vérifiée` : `${r.house.label} remise à vérifier`)

  return (
    <div className="page stack-lg">
      <div className="stack-sm">
        <h1>Maisons supprimées</h1>
        <p className="muted small">Retirées par les binômes avec « Supprimer de la tournée » (adresse qui n’existe pas). Elles ne comptent plus nulle part, dons compris. Vérifie sur place de temps en temps, ou remets la maison dans sa tournée.</p>
      </div>
      <div className="segmented settings-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'open'} className={tab === 'open' ? 'on' : ''} onClick={() => setTab('open')}>
          À vérifier{open.length ? <span className="tab-count">{open.length}</span> : null}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'done'} className={tab === 'done' ? 'on' : ''} onClick={() => setTab('done')}>
          Vérifiées{done.length ? <span className="tab-count tab-count-muted">{done.length}</span> : null}
        </button>
      </div>
      {!list.length ? (
        <div className="card empty">
          <div className="empty-icon">{tab === 'open' ? '👍' : '🗂️'}</div>
          <p className="muted">{tab === 'open' ? 'Aucune maison supprimée à vérifier.' : 'Aucune suppression vérifiée pour l’instant.'}</p>
        </div>
      ) : (
        <ul className="reports">
          {list.map((r) => (
            <li key={`${r.tour.id}-${r.house.id}`} className={tab === 'done' ? 'report-done' : ''}>
              <div className="report-meta small">
                <Link to={`/admin/tournees/${r.tour.id}`}><strong>{r.tour.number}. {r.tour.name}</strong></Link>
                {r.house.removed?.byName && !r.tour.name?.includes(r.house.removed.byName) && <span>{r.house.removed.byName}</span>}
                {r.house.removed?.at && <span className="muted">{formatDate(r.house.removed.at)}</span>}
              </div>
              <p className="report-text">🗑️ <strong>{r.house.label}</strong>{r.house.city ? `, ${r.house.city}` : ''}</p>
              {(() => {
                const ps = passagesOf(statesById[r.tour.id], r.house)
                const dons = ps.filter((e) => e.s === 'given')
                const others = [...new Set(ps.filter((e) => e.s !== 'given').map((e) => STATUSES[e.s]?.label).filter(Boolean))]
                return (
                  <>
                    {dons.length > 0 && <p className="remove-warn">⚠️ {dons.length > 1 ? `${dons.length} dons notés` : 'Don noté'} : {formatEuro(dons.reduce((n, e) => n + (Number(e.amount) || 0), 0))}. Hors des totaux tant que la maison est supprimée ; restaure-la si l’adresse existe.</p>}
                    {others.length > 0 && <p className="small muted">Passage noté avant la suppression : {others.join(', ')}.</p>}
                  </>
                )
              })()}
              <p className="small muted">
                <a href={`https://www.google.com/maps/search/?api=1&query=${r.house.lat},${r.house.lng}`} target="_blank" rel="noreferrer">Voir l’emplacement</a>
                {r.house.removed?.checked && <> · Vérifiée le {formatDate(r.house.removed.checked.at)}{r.house.removed.checked.byName ? ` par ${r.house.removed.checked.byName}` : ''}</>}
              </p>
              <div className="row">
                {tab === 'open'
                  ? <button type="button" className="btn-sm" disabled={busy === r.house.id} onClick={() => check(r, true)}>✓ Vérifiée</button>
                  : <button type="button" className="btn-ghost btn-sm" disabled={busy === r.house.id} onClick={() => check(r, false)}>Remettre à vérifier</button>}
                <button type="button" className="btn-ghost btn-sm" disabled={busy === r.house.id} onClick={() => restore(r)}>↩︎ Restaurer la maison</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
