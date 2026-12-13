import { useState } from 'react'
import Sheet from './ui/Sheet'

// Nouveautés montrées une fois après chaque mise à jour. Pour une nouvelle
// mise à jour : changer `id` et remplacer les listes (le message réapparaît
// alors une fois chez chacun).
export const NEWS = {
  id: '2026-12-13',
  title: 'Quoi de neuf ?',
  member: [
    ['🔁', 'Les maisons à repasser bien visibles', 'En haut de « Ma tournée », sous le nombre de maisons à faire, tu vois aussi combien il en reste à repasser. Ta tournée n’est à 100 % que quand il n’en reste plus aucune.'],
  ],
  admin: [
    ['🔁', 'À repasser visible chez les binômes', 'En haut de « Ma tournée », les binômes voient aussi le nombre de maisons à repasser. Le pourcentage n’affiche plus jamais 100 % tant qu’il reste une maison à faire ou à repasser.'],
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
