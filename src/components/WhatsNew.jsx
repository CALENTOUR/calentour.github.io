import { useState } from 'react'
import Sheet from './ui/Sheet'

// Nouveautés montrées une fois après chaque mise à jour. Pour une nouvelle
// mise à jour : changer `id` et remplacer les listes (le message réapparaît
// alors une fois chez chacun).
export const NEWS = {
  id: '2026-12-22',
  title: 'Quoi de neuf ?',
  member: [
    ['↻', 'Bouton « Actualiser »', 'Un bouton « ↻ Actualiser » est sur la carte (à droite) et en haut de l’écran. Si une maison ne prend pas sa couleur, appuie dessus : plus besoin de quitter et rouvrir l’application. Tes saisies sont envoyées avant, et si tu n’as pas de réseau, il te prévient (elles restent gardées sur le téléphone).'],
    ['🎨', 'La maison se colorie tout de suite', 'Dès que tu notes un passage, la maison prend sa couleur sur la carte, même si la connexion traîne.'],
    ['⏳', 'Confirmer le don', 'Après « Valider », un écran orange demande « Confirmer ce don ? » : le don n’est pas encore enregistré. Appuie sur « ✓ Oui, confirmer » pour l’enregistrer. Le carré vert « ✓ enregistrés » confirme ensuite qu’il est noté.'],
  ],
  admin: [
    ['⏳', 'Confirmation des dons', 'Côté binôme, l’écran de confirmation d’un don est maintenant orange et demande « Confirmer ce don ? », pour ne plus le prendre pour un don déjà enregistré. Les binômes ont aussi un bouton « ↻ Actualiser ».'],
  ],
}

const KEY = 'calentour-news-seen'
const seen = () => { try { return localStorage.getItem(KEY) } catch { return NEWS.id } }
const markSeen = () => { try { localStorage.setItem(KEY, NEWS.id) } catch { /* navigation privée */ } }

export default function WhatsNew({ isAdmin }) {
  const [open, setOpen] = useState(() => seen() !== NEWS.id)
  const items = isAdmin ? NEWS.admin : NEWS.member
  if (!open || !items.length) return null
  const close = () => { markSeen(); setOpen(false) }
  return (
    <Sheet title={NEWS.title} subtitle="Mise à jour de CalenTour" onClose={close}>
      <ul className="news-list">
        {items.map(([icon, title, text]) => (
          <li key={title}>
            <span className="news-icon" aria-hidden="true">{icon}</span>
            <span><strong>{title}</strong><span className="small muted">{text}</span></span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn-primary btn-big" onClick={close}>C’est compris</button>
    </Sheet>
  )
}
