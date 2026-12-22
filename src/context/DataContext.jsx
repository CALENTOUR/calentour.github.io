import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { onSnapshot } from 'firebase/firestore'
import { useAuth } from './AuthContext'
import { reportsCol, settingsRef, stateRef, statesCol, tourRef, toursCol, usersCol } from '../services/paths'
import { onLocalPassage } from '../services/state'

const DataContext = createContext(null)

const docsToList = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }))
const docsToMap = (snap) => Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]))

// Passage noté ici que la base a déjà renvoyé (ou remplacé par un plus récent).
const LOCAL_MAX_AGE = 30 * 60 * 1000
function isSettled(states, tourId, key, item) {
  const cur = states?.[tourId]?.h?.[key]
  if (Date.now() - item.t > LOCAL_MAX_AGE) return true
  return item.entry ? Boolean(cur?.at) && cur.at >= item.at : !cur || cur.at > item.at
}
// États des tournées, avec par-dessus les passages notés sur ce téléphone pas encore revenus de la base.
function withLocal(states, local) {
  if (!states) return states
  let out = states
  for (const [tourId, items] of Object.entries(local)) {
    const changes = Object.entries(items).filter(([key, item]) => !isSettled(states, tourId, key, item))
    if (!changes.length) continue
    if (out === states) out = { ...states }
    const h = { ...(states[tourId]?.h ?? {}) }
    for (const [key, item] of changes) {
      if (item.entry) h[key] = item.entry
      else delete h[key]
    }
    out[tourId] = { ...(states[tourId] ?? {}), h }
  }
  return out
}

// Abonnements temps réel. Un membre ne lit que sa tournée (2 documents),
// sauf si le classement lui est ouvert. L'administrateur lit tout.
export function DataProvider({ children }) {
  const { status, profile, isAdmin } = useAuth()
  const [settings, setSettings] = useState(undefined)
  const [tours, setTours] = useState(null)
  const [states, setStates] = useState(null)
  const [users, setUsers] = useState([])
  const [reports, setReports] = useState([])
  const [local, setLocal] = useState({})

  useEffect(() => onSnapshot(
    settingsRef(),
    // Absent du cache du téléphone (hors ligne) ne veut pas dire absent de la base : on
    // attend la réponse du serveur avant de proposer de créer l'amicale.
    (snap) => { if (snap.exists() || !snap.metadata?.fromCache) setSettings(snap.exists() ? snap.data() : null) },
    () => setSettings(null),
  ), [])

  const ready = status === 'ready' && Boolean(settings)
  const year = settings?.year
  const wantsAll = isAdmin || Boolean(settings?.rankingForMembers)
  const myTourId = profile?.tourId ?? null

  useEffect(() => {
    if (!ready) return undefined
    setTours(null)
    setStates(null)
    const subs = []
    if (wantsAll) {
      subs.push(onSnapshot(toursCol(), (s) => setTours(docsToList(s)), () => setTours([])))
      subs.push(onSnapshot(statesCol(year), (s) => setStates(docsToMap(s)), () => setStates({})))
    } else if (myTourId) {
      subs.push(onSnapshot(tourRef(myTourId), (s) => setTours(s.exists() ? [{ id: s.id, ...s.data() }] : []), () => setTours([])))
      subs.push(onSnapshot(stateRef(year, myTourId), (s) => setStates(s.exists() ? { [s.id]: s.data() } : {}), () => setStates({})))
    } else {
      setTours([])
      setStates({})
    }
    return () => subs.forEach((u) => u())
  }, [ready, wantsAll, myTourId, year])

  // Passages notés sur ce téléphone : affichés tout de suite, en attendant la base.
  useEffect(() => onLocalPassage(({ tourId, key, at, entry }) => {
    setLocal((prev) => ({ ...prev, [tourId]: { ...(prev[tourId] ?? {}), [key]: { at, entry, t: Date.now() } } }))
  }), [])
  useEffect(() => setLocal({}), [year])
  // Dès que la base les a renvoyés, on les oublie.
  useEffect(() => {
    setLocal((prev) => {
      let changed = false
      const next = {}
      for (const [tourId, items] of Object.entries(prev)) {
        const kept = Object.fromEntries(Object.entries(items).filter(([key, item]) => {
          const done = isSettled(states, tourId, key, item)
          if (done) changed = true
          return !done
        }))
        if (Object.keys(kept).length) next[tourId] = kept
      }
      return changed ? next : prev
    })
  }, [states])

  useEffect(() => {
    if (!ready || !isAdmin) return undefined
    return onSnapshot(usersCol(), (s) => setUsers(docsToList(s)), () => setUsers([]))
  }, [ready, isAdmin])

  // Signalements des binômes, lus par les administrateurs seulement (les plus récents d'abord).
  useEffect(() => {
    if (!ready || !isAdmin) return undefined
    return onSnapshot(reportsCol(), (s) => setReports(docsToList(s).sort((a, b) => String(b.at).localeCompare(String(a.at)))), () => setReports([]))
  }, [ready, isAdmin])

  const value = useMemo(() => {
    const sortedTours = (tours ?? []).slice().sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
    return {
      settings,
      year,
      loading: settings === undefined || (ready && (tours === null || states === null)),
      tours: sortedTours,
      toursById: Object.fromEntries(sortedTours.map((t) => [t.id, t])),
      statesById: withLocal(states, local) ?? {},
      myTour: sortedTours.find((t) => t.id === myTourId) ?? null,
      users,
      reports,
    }
  }, [settings, year, ready, tours, states, local, myTourId, users, reports])

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  return useContext(DataContext)
}
