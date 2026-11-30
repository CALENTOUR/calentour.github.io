import { doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { distance } from '../lib/geo'
import { locateOnPieces } from '../lib/tourBuilder'
import { reportRef, reportsCol, tourRef } from './paths'

// Maison posée du mauvais côté de la rue : un binôme la replace sur son vrai bâtiment.
// - La maison garde son identifiant, donc son statut, ses dons, ses logements et son
//   commentaire (tous rangés sous cet identifiant). Rien n'est supprimé ni recréé.
// - Son ancienne position est gardée dans house.relocated.from pour pouvoir annuler.
// - Un signalement part chez les admins, qui vérifient ou annulent (onglet Signalements).
// - chk : la vérification des adresses ne la remet pas sur l'ancien bâtiment.
// - bdnb (identifiant de l'ancien bâtiment) est retiré : il ne correspond plus.
// Une seule écriture pour la tournée et le signalement. Pas d'attente du serveur :
// hors ligne, l'envoi part dans la file locale.
export function moveHouse({ tour, house, point, user, year }) {
  const report = doc(reportsCol())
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
    relocated: { from, at, dist, by: user?.uid ?? null, byName: user?.name ?? '', reportId: report.id },
  }

  const batch = writeBatch(db)
  batch.set(tourRef(tour.id), { houses: tour.houses.map((h) => (h.id === house.id ? moved : h)), updatedAt: serverTimestamp() }, { merge: true })
  batch.set(report, {
    text: `📍 Maison déplacée : ${house.label}, replacée à ${dist} m de son ancien emplacement (sur son vrai bâtiment d’après le binôme). Statut et dons gardés. Vérifie sur la carte, ou annule le déplacement ci-dessous.`.slice(0, 1000),
    at,
    by: user?.uid ?? null,
    byName: user?.name ?? '',
    tourId: tour.id,
    tourName: `${tour.number}. ${tour.name}`,
    year: year ?? null,
    page: 'deplacement',
    done: false,
  })
  return { moved, done: batch.commit() }
}

// Maisons déplacées par les binômes, retrouvées par leur signalement : { reportId: { tour, house } }.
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
