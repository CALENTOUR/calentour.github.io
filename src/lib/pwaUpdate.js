// Mise à jour de l'application installée (écran d'accueil du téléphone).
// Avant (2026-12-12) : la nouvelle version n'arrivait qu'après avoir complètement
// fermé l'appli. Sur iPhone, une appli laissée en arrière-plan reprend la même page
// pendant des jours : un binôme ne voyait pas les nouveautés (ex. le filtre de la carte).
// Maintenant : la nouvelle version est cherchée au lancement et à chaque retour dans
// l'appli, puis la page se recharge toute seule. Les passages pas encore envoyés
// restent dans le cache local de Firestore (IndexedDB) : rien n'est perdu.
import { registerSW } from 'virtual:pwa-register'

export function watchUpdates() {
  if (!('serviceWorker' in navigator)) return
  registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      if (!reg) return
      const check = () => { if (navigator.onLine) reg.update().catch(() => { /* pas de réseau */ }) }
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
      window.addEventListener('online', check)
    },
  })
}
