import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useToast } from '../../components/ui/Toast'
import { useData } from '../../context/DataContext'
import { formatDate } from '../../lib/format'
import { deleteReport, setReportDone } from '../../services/reports'
import { movesByReport, undoMove } from '../../services/houseMoves'
import { confirmRemoval, removalsByReport, restoreHouse } from '../../services/houseRemovals'

// Onglet « Signalements » : les erreurs envoyées par les binômes (bouton rouge de leur tournée).
export default function ReportsPage() {
  const { reports, tours } = useData()
  const [tab, setTab] = useState('open')
  const [busy, setBusy] = useState(null)
  // Maisons déplacées par un binôme : leur signalement propose d'annuler le déplacement.
  const moves = useMemo(() => movesByReport(tours), [tours])
  // Maisons supprimées par un binôme : leur signalement propose de confirmer ou de restaurer.
  const removals = useMemo(() => removalsByReport(tours), [tours])
  const toast = useToast()
  const open = reports.filter((r) => !r.done)
  const done = reports.filter((r) => r.done)
  const list = tab === 'open' ? open : done
  const fail = (err) => toast(`Erreur : ${err.message}`)
  const undo = async (r) => {
    const m = moves[r.id]
    if (!window.confirm(`Remettre ${m.house.label} à son ancien emplacement ? Son statut et ses dons restent notés.`)) return
    setBusy(r.id)
    try { await undoMove(m.tour, m.house); toast(`${m.house.label} remise à son ancien emplacement`) } catch (err) { fail(err) } finally { setBusy(null) }
  }
  const restore = async (r) => {
    const m = removals[r.id]
    setBusy(r.id)
    try { await restoreHouse(m.tour, m.house); toast(`${m.house.label} remise dans la tournée`) } catch (err) { fail(err) } finally { setBusy(null) }
  }
  const confirmRemove = async (r) => {
    const m = removals[r.id]
    if (!window.confirm(`Supprimer définitivement ${m.house.label} de la tournée ? La vérification des adresses ne la rajoutera pas.`)) return
    setBusy(r.id)
    try { await confirmRemoval(m.tour, m.house); toast(`${m.house.label} supprimée définitivement`) } catch (err) { fail(err) } finally { setBusy(null) }
  }

  return (
    <div className="page stack-lg">
      <div className="stack-sm">
        <h1>Signalements</h1>
        <p className="muted small">Envoyés par les binômes avec le bouton rouge « Signaler une erreur » de leur tournée.</p>
      </div>
      <div className="segmented settings-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'open'} className={tab === 'open' ? 'on' : ''} onClick={() => setTab('open')}>
          En attente{open.length ? <span className="tab-count">{open.length}</span> : null}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'done'} className={tab === 'done' ? 'on' : ''} onClick={() => setTab('done')}>
          Traités{done.length ? <span className="tab-count tab-count-muted">{done.length}</span> : null}
        </button>
      </div>
      {!list.length ? (
        <div className="card empty">
          <div className="empty-icon">{tab === 'open' ? '👍' : '🗂️'}</div>
          <p className="muted">{tab === 'open' ? 'Aucun signalement en attente.' : 'Aucun signalement traité pour l’instant.'}</p>
        </div>
      ) : (
        <ul className="reports">
          {list.map((r) => (
            <li key={r.id} className={r.done ? 'report-done' : ''}>
              <div className="report-meta small">
                {r.tourName
                  ? (r.tourId ? <Link to={`/admin/tournees/${r.tourId}`}><strong>{r.tourName}</strong></Link> : <strong>{r.tourName}</strong>)
                  : <strong>{r.byName || 'Binôme'}</strong>}
                {r.tourName && r.byName && !r.tourName.includes(r.byName) && <span>{r.byName}</span>}
                <span className="muted">{formatDate(r.at)}</span>
              </div>
              <p className="report-text">{r.text}</p>
              {moves[r.id] && (
                <p className="small muted">
                  Déplacée le {formatDate(moves[r.id].house.relocated.at)}{moves[r.id].house.relocated.byName ? ` par ${moves[r.id].house.relocated.byName}` : ''}.{' '}
                  <a href={`https://www.google.com/maps/search/?api=1&query=${moves[r.id].house.lat},${moves[r.id].house.lng}`} target="_blank" rel="noreferrer">Voir le nouvel emplacement</a>
                  {' · '}
                  <a href={`https://www.google.com/maps/search/?api=1&query=${moves[r.id].house.relocated.from.lat},${moves[r.id].house.relocated.from.lng}`} target="_blank" rel="noreferrer">l’ancien</a>
                </p>
              )}
              {removals[r.id] && (
                <p className="small muted">
                  Supprimée le {formatDate(removals[r.id].house.removed.at)}{removals[r.id].house.removed.byName ? ` par ${removals[r.id].house.removed.byName}` : ''}.{' '}
                  <a href={`https://www.google.com/maps/search/?api=1&query=${removals[r.id].house.lat},${removals[r.id].house.lng}`} target="_blank" rel="noreferrer">Voir l’emplacement</a>
                </p>
              )}
              <div className="row">
                {removals[r.id] && (
                  <>
                    <button type="button" className="btn-sm btn-danger" disabled={busy === r.id} onClick={() => confirmRemove(r)}>🗑️ Confirmer la suppression</button>
                    <button type="button" className="btn-ghost btn-sm" disabled={busy === r.id} onClick={() => restore(r)}>↩︎ Restaurer la maison</button>
                  </>
                )}
                {moves[r.id] && <button type="button" className="btn-ghost btn-sm" disabled={busy === r.id} onClick={() => undo(r)}>↩︎ Annuler le déplacement</button>}
                {r.done ? (
                  <>
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setReportDone(r.id, false).catch(fail)}>Remettre en attente</button>
                    <button type="button" className="btn-ghost btn-sm danger" onClick={() => window.confirm('Supprimer ce signalement ?') && deleteReport(r.id).catch(fail)}>Supprimer</button>
                  </>
                ) : removals[r.id] ? null : (
                  <button type="button" className="btn-sm" onClick={() => setReportDone(r.id, true).catch(fail)}>✓ Traité</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
