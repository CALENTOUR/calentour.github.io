import { waitForPendingWrites } from 'firebase/firestore'
import { db } from './firebase'

// Actualiser l'application sans la quitter. Les saisies du téléphone sont dans la file
// locale de Firestore (gardée sur le téléphone, elle survit au rechargement) : on attend
// quand même qu'elles partent, quelques secondes au plus, avant de recharger.
// Renvoie true si tout est parti (ou s'il n'y avait rien à envoyer).
export async function flushWrites(ms = 6000) {
  if (!db) return true
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false
  let timer = 0
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve(false), ms) })
  try {
    return await Promise.race([waitForPendingWrites(db).then(() => true), timeout])
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

export function reloadApp() {
  window.location.reload()
}
