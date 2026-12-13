import { useState } from 'react'
import Sheet from './ui/Sheet'

// Nouveautés montrées une fois après chaque mise à jour. Pour une nouvelle
// mise à jour : changer `id` et remplacer les listes (le message réapparaît
// alors une fois chez chacun).
export const NEWS = {
  id: '2026-12-13',
  title: 'Quoi de neuf ?',
  member: [
    ['🔁', '« À repasser » devient « Absent »', 'Le bouton s’appelle maintenant « Absent » (même couleur orange). Les absents comptent dans l’avancement : quand il ne reste plus rien à faire, ta tournée est à 100 %. Leur nombre reste affiché en haut de « Ma tournée » si tu veux y retourner.'],
  ],
  admin: [
    ['🔁', '« À repasser » devient « Absent »', 'Le statut s’appelle maintenant « Absent » partout, et il compte dans l’avancement des tournées et du bilan : plus de maison à faire = 100 %. Le nombre d’absents reste affiché à part (tableau de bord, Dons, en haut de « Ma tournée »).'],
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
