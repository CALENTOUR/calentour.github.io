import { serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { distance } from '../lib/geo'
import { locateOnPieces } from '../lib/tourBuilder'
import { reportRef, tourRef } from './paths'

// Maison posée du mauvais côté de la rue : un binôme la replace sur son vrai bâtiment.
// - La maison garde son identifiant, donc son statut, ses dons, ses logements et son
//   commentaire (tous rangés sous cet identifiant). Rien n'est supprimé ni recréé.
// - Son ancienne position est gardée dans house.relocated.from pour pouvoir annuler.
// - Plus de signalement ni de maison « à vérifier » chez les admins (Dylan, 2026-12-05) :
//   le binôme est sur place, on lui fait confiance.
// - chk : la vérification des adresses ne la remet pas sur l'ancien bâtiment.
// - bdnb (identifiant de l'ancien bâtiment) est retiré : il ne correspond plus.
// Pas d'attente du serveur : hors ligne, l'envoi part dans la file locale.
export function moveHouse({ tour, house, point, user }) {
  const at = new Date().toISOString()
  const dist = Math.round(distance([house.lng, house.lat], [point.lng, point.lat]))
  const loc = locateOnPieces(point.lng, point.lat, tour.pieces ?? [])
  const from = {
    lng: house.lng, lat: house.lat, pieceId: house.pieceId ?? null, along: house.along ?? 0,
    ...(house.bdnb ? { bdnb: house.bdnb } : {}),
    ...(house.chk ? { chk: house.chk } : {}),
  }
  const { bdnb: _oldBuilding, ...rest } = house
  const moved = {
    ...rest,
    lng: point.lng,
    lat: point.lat,
    pieceId: loc?.pieceId ?? house.pieceId ?? null,
    along: loc?.along ?? house.along ?? 0,
    chk: 1,
    relocated: { from, at, dist, by: user?.uid ?? null, byName: user?.name ?? '' },
  }

  const batch = writeBatch(db)
  batch.set(tourRef(tour.id), { houses: tour.houses.map((h) => (h.id === house.id ? moved : h)), updatedAt: serverTimestamp() }, { merge: true })
  return { moved, done: batch.commit() }
}

// Anciens déplacements (avant 2026-12-05), retrouvés par leur signalement : { reportId: { tour, house } }.
export function movesByReport(tours) {
  const out = {}
  for (const t of tours ?? []) for (const h of t.houses ?? []) if (h.relocated?.reportId) out[h.relocated.reportId] = { tour: t, house: h }
  return out
}

// Admin : la maison retourne à son ancien emplacement, le signalement passe en « Traités ».
export function undoMove(tour, house) {
  const { relocated, chk: _chk, ...rest } = house
  const back = { ...rest, ...relocated.from }
  const batch = writeBatch(db)
  batch.set(tourRef(tour.id), { houses: tour.houses.map((h) => (h.id === house.id ? back : h)), updatedAt: serverTimestamp() }, { merge: true })
  if (relocated.reportId) batch.set(reportRef(relocated.reportId), { done: true }, { merge: true })
  return batch.commit()
}
