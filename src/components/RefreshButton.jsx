import { useState } from 'react'
import { flushWrites, reloadApp } from '../lib/refresh'

// Bouton « Actualiser » du binôme : recharge l'application sans avoir à la quitter.
// Avant, il attend que les saisies soient parties ; si elles ne le sont pas (pas de
// réseau), il le dit et demande avant de recharger (elles restent sur le téléphone).
export default function RefreshButton({ className = '' }) {
  const [step, setStep] = useState('idle') // idle | sending | ask
  const run = async () => {
    if (step === 'sending') return
    setStep('sending')
    const sent = await flushWrites()
    if (sent) reloadApp()
    else setStep('ask')
  }
  return (
    <div className={`refresh-wrap ${className}`}>
      {step === 'ask' && (
        <div className="refresh-ask" role="alertdialog" aria-label="Actualiser sans réseau">
          <span>📵 Pas de réseau : tes dernières saisies ne sont pas encore parties. Elles restent gardées sur le téléphone et partiront au retour du réseau.</span>
          <div className="row">
            <button type="button" className="btn-sm btn-ghost" onClick={() => setStep('idle')}>Attendre</button>
            <button type="button" className="btn-sm btn-primary spacer" onClick={reloadApp}>Actualiser quand même</button>
          </div>
        </div>
      )}
      <button type="button" className="refresh-btn" onClick={run} disabled={step === 'sending'} aria-label="Actualiser l’application" title="Actualiser l’application">
        <span className={`refresh-icon${step === 'sending' ? ' spin' : ''}`} aria-hidden="true">↻</span>
        <span className="refresh-label">{step === 'sending' ? 'Envoi…' : 'Actualiser'}</span>
      </button>
    </div>
  )
}
