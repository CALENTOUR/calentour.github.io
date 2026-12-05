import { useState } from 'react'
import Sheet from './ui/Sheet'

// Nouveautés montrées une fois après chaque mise à jour. Pour une nouvelle
// mise à jour : changer `id` et remplacer les listes (le message réapparaît
// alors une fois chez chacun).
export const NEWS = {
  id: '2026-12-05',
  title: 'Quoi de neuf ?',
  member: [
    ['🔽', 'Filtrer la carte', 'Sur la carte, le nouveau bouton en entonnoir (au-dessus des couleurs) choisit les maisons affichées : toutes, seulement celles à faire, seulement celles à repasser, ou les deux. Le bandeau noir en haut rappelle le filtre : touche-le pour tout réafficher.'],
    ['🔢', 'Numéros plus lisibles', 'Les numéros des petites maisons ne sont plus minuscules, et une maison de ta rue garde toujours son numéro, même collée à sa voisine.'],
    ['📍', 'Maison déplacée', 'Quand tu replaces une maison mal placée, plus rien n’est envoyé aux admins : c’est fait, tout simplement.'],
  ],
  admin: [
    ['🧹', 'Réglages simplifiés', 'Sur ordinateur, l’onglet « Maisons à vérifier » et sa pastille ont disparu. Il reste disponible sur téléphone, dans Réglages.'],
    ['📍', 'Maisons déplacées', 'Un binôme qui replace une maison mal placée ne crée plus de signalement, et l’ancien bâtiment ne revient plus en « maison à vérifier ».'],
    ['🔽', 'Filtre de la carte des binômes', 'Les binômes peuvent n’afficher que les maisons à faire, à repasser, ou les deux.'],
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
