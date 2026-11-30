import { serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { reportRef, tourRef } from './paths'

// Adresse qui n'existe pas (terrain vide, maison démolie…) : le binôme la supprime de sa tournée.
// - La suppression est effective tout de suite : la maison quitte la liste des maisons (carte,
//   listes, compteurs, stats ne la voient plus).
// - Elle reste rangée dans tour.removedHouses, avec qui l'a retirée et quand : les admins la
//   voient dans l'onglet « Maisons supprimées », vérifient de temps en temps, et peuvent la restaurer.
// - Un passage déjà noté (don compris) reste rangé sous l'identifiant de la maison : il sort des
//   totaux, et revient si un admin restaure la maison.
// Pas d'attente du serveur : hors ligne, l'envoi part dans la file locale.
export function removeHouse({ tour, house, user }) {
  const index = tour.houses.findIndex((h) => h.id === house.id)
  const removed = { ...house, removed: { at: new Date().toISOString(), by: user?.uid ?? null, byName: user?.name ?? '', index } }
  const batch = writeBatch(db)
  batch.set(tourRef(tour.id), {
    houses: tour.houses.filter((h) => h.id !== house.id),
    removedHouses: [...(tour.removedHouses ?? []).filter((h) => h.id !== house.id), removed],
    updatedAt: serverTimestamp(),
  }, { merge: true })
  return { done: batch.commit() }
}

// Toutes les maisons supprimées, les plus récentes d'abord : [{ tour, house }].
export function removedHouses(tours) {
  const out = []
  for (const t of tours ?? []) for (const h of t.removedHouses ?? []) out.push({ tour: t, house: h })
  return out.sort((a, b) => String(b.house.removed?.at ?? '').localeCompare(String(a.house.removed?.at ?? '')))
}

// Une suppression pas encore vérifiée par un admin (pastille de l'onglet).
export const isUnchecked = (house) => !house.removed?.checked

// Passages notés cette année sur une maison supprimée (maison ou logements).
export const passagesOf = (state, house) => Object.entries(state?.h ?? {})
  .filter(([k, e]) => e && (k === house.id || k.startsWith(`${house.id}__`)))
  .map(([, e]) => e)

// Admin : la maison revient dans la tournée, à sa place dans la liste.
export function restoreHouse(tour, house) {
  const { removed, ...back } = house
  const houses = tour.houses.filter((h) => h.id !== house.id)
  const at = Math.min(Math.max(removed?.index ?? houses.length, 0), houses.length)
  houses.splice(at, 0, back)
  const batch = writeBatch(db)
  batch.set(tourRef(tour.id), {
    houses,
    removedHouses: (tour.removedHouses ?? []).filter((h) => h.id !== house.id),
    updatedAt: serverTimestamp(),
  }, { merge: true })
  // Suppressions faites avant l'onglet dédié : leur ancien signalement passe en « Traités ».
  if (removed?.reportId) batch.set(reportRef(removed.reportId), { done: true }, { merge: true })
  return batch.commit()
}

// Admin : suppression vérifiée sur le terrain (ou annulée : checked à null). La maison reste
// gardée, et restaurable, dans « Vérifiées ».
export function setRemovalChecked(tour, house, user, checked = true) {
  const mark = checked ? { at: new Date().toISOString(), byName: user?.name ?? '' } : null
  const batch = writeBatch(db)
  batch.set(tourRef(tour.id), {
    removedHouses: (tour.removedHouses ?? []).map((h) => (h.id === house.id ? { ...h, removed: { ...h.removed, checked: mark } } : h)),
    updatedAt: serverTimestamp(),
  }, { merge: true })
  if (checked && house.removed?.reportId) batch.set(reportRef(house.removed.reportId), { done: true }, { merge: true })
  return batch.commit()
}
