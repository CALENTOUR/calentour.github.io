import { doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { reportRef, reportsCol, tourRef } from './paths'

// Adresse qui n'existe pas (terrain vide, maison démolie…) : le binôme la supprime de sa tournée.
// - Suppression douce : la maison quitte la liste des maisons (carte, listes, compteurs, stats
//   ne la voient plus) mais reste rangée dans tour.removedHouses, avec qui l'a retirée et quand.
// - Un signalement part chez les admins, qui confirment la suppression ou restaurent la maison.
// - Refusée si un passage est déjà noté (don, absent, refus…) : on ne perd rien de tracé.
// Une seule écriture pour la tournée et le signalement. Pas d'attente du serveur :
// hors ligne, l'envoi part dans la file locale.
export function removeHouse({ tour, house, user, year }) {
  const report = doc(reportsCol())
  const at = new Date().toISOString()
  const index = tour.houses.findIndex((h) => h.id === house.id)
  const removed = { ...house, removed: { at, by: user?.uid ?? null, byName: user?.name ?? '', reportId: report.id, index } }
  const batch = writeBatch(db)
  batch.set(tourRef(tour.id), {
    houses: tour.houses.filter((h) => h.id !== house.id),
    removedHouses: [...(tour.removedHouses ?? []).filter((h) => h.id !== house.id), removed],
    updatedAt: serverTimestamp(),
  }, { merge: true })
  batch.set(report, {
    text: `🗑️ Maison supprimée de la tournée : ${house.label}. Le binôme dit que cette adresse n’existe pas. Elle n’apparaît plus sur la carte. Confirme la suppression, ou restaure la maison ci-dessous.`.slice(0, 1000),
    at,
    by: user?.uid ?? null,
    byName: user?.name ?? '',
    tourId: tour.id,
    tourName: `${tour.number}. ${tour.name}`,
    year: year ?? null,
    page: 'suppression',
    done: false,
  })
  return { done: batch.commit() }
}

// Maisons supprimées par les binômes, retrouvées par leur signalement : { reportId: { tour, house } }.
export function removalsByReport(tours) {
  const out = {}
  for (const t of tours ?? []) for (const h of t.removedHouses ?? []) if (h.removed?.reportId) out[h.removed.reportId] = { tour: t, house: h }
  return out
}

// Admin : la maison revient dans la tournée, à sa place dans la liste. Le signalement passe en « Traités ».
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
  if (removed?.reportId) batch.set(reportRef(removed.reportId), { done: true }, { merge: true })
  return batch.commit()
}

// Admin : suppression définitive. La maison est oubliée, et ses identifiants d'adresse et de
// bâtiment sont retenus (skipBan) pour que la vérification des adresses ne la rajoute pas.
export function confirmRemoval(tour, house) {
  const ids = [house.banId, house.bdnb].filter(Boolean)
  const batch = writeBatch(db)
  batch.set(tourRef(tour.id), {
    removedHouses: (tour.removedHouses ?? []).filter((h) => h.id !== house.id),
    ...(ids.length ? { skipBan: [...new Set([...(tour.skipBan ?? []), ...ids])] } : {}),
    updatedAt: serverTimestamp(),
  }, { merge: true })
  if (house.removed?.reportId) batch.set(reportRef(house.removed.reportId), { done: true }, { merge: true })
  return batch.commit()
}
