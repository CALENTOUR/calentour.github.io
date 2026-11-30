import { useState } from 'react'
import Sheet from './ui/Sheet'

// Nouveautés montrées une fois après chaque mise à jour. Pour une nouvelle
// mise à jour : changer `id` et remplacer les listes (le message réapparaît
// alors une fois chez chacun).
export const NEWS = {
  id: '2026-11-30c',
  title: 'Quoi de neuf ?',
  member: [
    ['🔢', 'Logements numérotés sur la carte', 'Sur un immeuble coupé en parts, chaque part porte le numéro de son logement : le 1 en haut, puis le 2, le 3… dans le sens des aiguilles d’une montre. C’est le même numéro que dans la fiche. Les numéros apparaissent en zoomant si l’immeuble est petit.'],
    ['🗑️', 'Adresse qui n’existe pas', 'Terrain vide, maison démolie ? Ouvre la maison et touche « Supprimer de la tournée », puis confirme. Elle disparaît de ta carte et des compteurs. Si un don y est noté, l’appli te prévient avant : il sortira des totaux.'],
    ['📍', 'Maison mal placée', 'Une maison est en face de son vrai bâtiment ? Touche « ＋🏠 », puis le bon bâtiment, et tape son adresse. L’appli voit qu’elle existe déjà et propose de la déplacer ici, avec son statut et ses dons.'],
    ['🔎', 'Montant à relire', 'Après « Valider », l’appli affiche le montant en grand : touche « Oui, enregistrer » s’il est juste, ou « Corriger » en cas de faute de frappe.'],
    ['✅', 'Don bien enregistré', 'Une fois confirmé, la fiche affiche en vert le montant et l’adresse un instant : le don est noté, inutile de réappuyer. Si tu notes un don juste à côté d’un autre (même bâtiment, adresse bis), l’appli demande si c’est le même don. Une maison qui a déjà donné affiche son don avant tout nouveau montant.'],
    ['✏️', 'Corriger une adresse', 'Une maison porte un mauvais numéro ou un mauvais nom de rue ? Ouvre-la et touche « Adresse fausse ? La corriger ». Elle garde sa place et ses passages.'],
  ],
  admin: [
    ['🔢', 'Logements numérotés sur la carte', 'Chaque part du camembert d’un immeuble affiche le numéro de son logement (1 en haut, puis dans le sens des aiguilles d’une montre), le même que dans la fiche. Les parts suivent maintenant l’ordre des logements, et non plus leur couleur.'],
    ['🗑️', 'Maisons supprimées par les binômes', 'Un binôme peut retirer une adresse qui n’existe pas avec « Supprimer de la tournée » C’est effectif tout de suite. Chaque suppression arrive dans le nouvel onglet « Maisons supprimées », avec une pastille rouge et le don s’il y en avait un : touche « Vérifiée » après un contrôle, ou « Restaurer la maison » pour la remettre dans sa tournée.'],
    ['📍', 'Maisons déplacées par les binômes', 'Un binôme peut replacer une maison posée du mauvais côté de la rue, en l’ajoutant sur le bon bâtiment. La maison garde son statut et ses dons, rien n’est recréé. Chaque déplacement arrive dans Signalements, avec l’ancien et le nouvel emplacement et un bouton « Annuler le déplacement ».'],
    ['🔎', 'Montant à confirmer', 'Après « Valider », le binôme relit le montant en grand (et le mode, chèque ou espèces) puis confirme. Une faute de frappe (40 au lieu de 4) se corrige avant d’être enregistrée.'],
    ['✅', 'Fini les dons en double', 'Une fois confirmé, la fiche montre le don en vert puis se ferme. Un toucher en trop ne rouvre plus la maison voisine. Un don noté dans le même bâtiment qu’un autre (3 min), ou à côté / du même montant (1 min), demande d’abord si c’est le même. Saisir un montant sur une maison qui a déjà un don affiche une alerte avec ce don.'],
    ['✏️', 'Adresses corrigées par les binômes', 'Les binômes peuvent corriger le numéro (bis compris) et la rue d’une maison depuis sa fiche. L’adresse d’origine reste notée sur la maison. Si l’adresse existe déjà tout près, l’appli prévient avant d’enregistrer.'],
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
