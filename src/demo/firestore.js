// Remplace 'firebase/firestore' dans la version de démonstration (voir vite.config.js).
import { DELETE, TIMESTAMP, listCollection, readDoc, ready, subscribe, write } from './store'
import { newId } from '../lib/format'

export const initializeFirestore = () => ({ demo: true })
export const getFirestore = initializeFirestore
export const persistentLocalCache = () => ({})
export const persistentMultipleTabManager = () => ({})
export const deleteField = () => DELETE
export const serverTimestamp = () => TIMESTAMP

const isRef = (x) => x && (x.type === 'collection' || x.type === 'doc')

export function collection(parent, ...segments) {
  const base = isRef(parent) ? [parent.path] : []
  return { type: 'collection', path: [...base, ...segments].join('/') }
}

export function doc(parent, ...segments) {
  const base = isRef(parent) ? [parent.path] : []
  const parts = [...base, ...segments]
  if (parent?.type === 'collection' && !segments.length) parts.push(newId())
  const path = parts.join('/')
  return { type: 'doc', path, id: path.split('/').pop() }
}

function docSnapshot(ref) {
  const data = readDoc(ref.path)
  return { id: ref.id, ref, exists: () => data != null, data: () => (data ? structuredClone(data) : undefined) }
}

function collectionSnapshot(ref) {
  const keep = ({ data }) => (ref.filters ?? []).every((f) => f.op === '==' && data?.[f.field] === f.value)
  const docs = listCollection(ref.path).filter(keep).map(({ id, data }) => ({
    id,
    data: () => structuredClone(data),
    exists: () => true,
  }))
  return { docs, size: docs.length, empty: !docs.length, metadata: { hasPendingWrites: false, fromCache: true } }
}

export async function getDoc(ref) {
  await ready
  return docSnapshot(ref)
}

export async function getDocs(ref) {
  await ready
  return collectionSnapshot(ref)
}

export function onSnapshot(ref, ...args) {
  const [next, onError] = typeof args[0] === 'function' ? args : args.slice(1)
  let active = true
  const emit = () => {
    if (!active) return
    try {
      next(ref.type === 'doc' ? docSnapshot(ref) : collectionSnapshot(ref))
    } catch (err) {
      onError?.(err)
    }
  }
  let unsubscribe = () => {}
  ready.then(() => {
    if (!active) return
    emit()
    unsubscribe = subscribe(emit)
  })
  return () => {
    active = false
    unsubscribe()
  }
}

export async function setDoc(ref, data, options = {}) {
  await ready
  write([{ type: 'set', path: ref.path, data, merge: Boolean(options.merge) }])
}

export async function updateDoc(ref, data) {
  await ready
  write([{ type: 'update', path: ref.path, data }])
}

export async function deleteDoc(ref) {
  await ready
  write([{ type: 'delete', path: ref.path }])
}

export async function addDoc(collectionRef, data) {
  const ref = doc(collectionRef)
  await setDoc(ref, data)
  return ref
}

export function writeBatch() {
  const ops = []
  const batch = {
    set: (ref, data, options = {}) => { ops.push({ type: 'set', path: ref.path, data, merge: Boolean(options.merge) }); return batch },
    update: (ref, data) => { ops.push({ type: 'update', path: ref.path, data }); return batch },
    delete: (ref) => { ops.push({ type: 'delete', path: ref.path }); return batch },
    commit: async () => { await ready; write(ops) },
  }
  return batch
}

export const terminate = async () => {}
export const clearIndexedDbPersistence = async () => {}
export const waitForPendingWrites = async () => {}
// Sauvegarde / restauration (src/services/backup.js).
export const getDocFromServer = (ref) => getDoc(ref)
export const getDocsFromServer = (ref) => getDocs(ref)
export class Timestamp {
  constructor(date) { this.date = date }
  static fromDate(date) { return new Timestamp(date) }
  toDate() { return this.date }
}

// Requêtes simples (égalité sur un champ), filtrées sur place.
export const where = (field, op, value) => ({ field, op, value })
export function query(ref, ...filters) {
  return { ...ref, filters }
}
