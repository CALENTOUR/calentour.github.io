// Trois fonds pour la même carte : « Plan » (le style d'origine), « Illustré »
// (couleurs douces de carte dessinée) et « Satellite » (photos aériennes de l'IGN).
// On ne change pas de style MapLibre (cela effacerait les rues et les maisons de la
// tournée) : on recolore les couches du fond et on glisse la photo sous les noms.

import maplibregl from 'maplibre-gl'

const KEY = 'calentour:mapLook'
export const LOOKS = [
  { id: 'plan', label: 'Plan' },
  { id: 'illustre', label: 'Illustré' },
  { id: 'satellite', label: 'Satellite' },
]

const ORTHO = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/jpeg'
// Photo nette : jusqu'au zoom 19 (20 cm par pixel), une centaine de tuiles pour un écran
// d'ordinateur en 3D, et le serveur de l'IGN met souvent près d'une seconde par tuile.
// En dessous, la même photo en basse définition (zoom 15) : 2 à 6 tuiles suffisent pour
// couvrir l'écran, elle apparaît tout de suite (floue) et la photo nette la recouvre
// au fur et à mesure.
const LOW_ZOOM = 15

// Une tuile en erreur (serveur IGN débordé, réseau qui coupe) restait un trou dans la
// photo jusqu'au prochain déplacement de la carte : chaque tuile est redemandée jusqu'à
// deux fois (après 1 puis 3 s) avant d'abandonner.
const RETRIES = [1000, 3000]
const wait = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms)
  signal.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')) }, { once: true })
})
maplibregl.addProtocol('ign', async (params, abort) => {
  const url = params.url.replace(/^ign:/, 'https:')
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { signal: abort.signal })
      if (res.ok) return { data: await res.arrayBuffer() }
      if (res.status < 500 && res.status !== 429) throw Object.assign(new Error(`IGN ${res.status}`), { final: true })
    } catch (err) {
      if (err.name === 'AbortError' || err.final || i >= RETRIES.length) throw err
    }
    if (i >= RETRIES.length) throw new Error('IGN indisponible')
    await wait(RETRIES[i], abort.signal)
  }
})
const ORTHO_TILES = ORTHO.replace(/^https:/, 'ign:')

// Couleurs « carte illustrée » selon le nom de la couche du fond.
const ILLUSTRE = [
  [/^background$/, 'background-color', '#eef0d8'],
  [/wood|forest/, 'fill-color', '#9cc47a'],
  [/grass|park|meadow|farmland|landcover/, 'fill-color', '#c9dfa0'],
  [/residential|landuse/, 'fill-color', '#ece6cf'],
  [/water/, 'fill-color', '#9fcde3'],
  [/^building$/, 'fill-color', '#e2cfa8'],
  [/building/, 'fill-extrusion-color', '#e8d6b0'],
]

export const readLook = () => {
  try { return localStorage.getItem(KEY) || 'plan' } catch { return 'plan' }
}
const saveLook = (look) => {
  try { localStorage.setItem(KEY, look) } catch { /* rien */ }
}

const originals = new WeakMap()

// Sources de la photo, ajoutées dès que la carte est prête pour que les tuiles partent
// avant le reste (maisons, numéros) quand le fond enregistré est « Satellite ».
export function addSatelliteSources(map) {
  // Basse définition d'abord : ses tuiles passent en tête de la file d'attente.
  if (!map.getSource('look-ortho-low')) {
    map.addSource('look-ortho-low', { type: 'raster', tiles: [ORTHO_TILES], tileSize: 256, maxzoom: LOW_ZOOM })
  }
  if (!map.getSource('look-ortho')) {
    map.addSource('look-ortho', { type: 'raster', tiles: [ORTHO_TILES], tileSize: 256, maxzoom: 19, attribution: '© IGN' })
  }
}

export function addSatelliteLayers(map) {
  addSatelliteSources(map)
  // Sous les noms de rues et les couches de la tournée, au-dessus du reste du fond.
  const before = (map.getStyle().layers ?? []).find((l) => l.type === 'symbol')?.id
  if (!map.getLayer('look-satellite-low')) {
    map.addLayer({ id: 'look-satellite-low', type: 'raster', source: 'look-ortho-low', minzoom: LOW_ZOOM }, before)
  }
  if (!map.getLayer('look-satellite')) {
    map.addLayer({ id: 'look-satellite', type: 'raster', source: 'look-ortho' }, before)
  }
}

export function applyLook(map, look, remember = true) {
  if (!map?.getStyle()) return
  if (remember) saveLook(look)
  const saved = originals.get(map) ?? new Map()
  originals.set(map, saved)
  const layers = map.getStyle().layers ?? []
  // Remise à zéro (style d'origine).
  for (const [k, v] of saved) {
    const [id, prop] = k.split('|')
    if (map.getLayer(id)) map.setPaintProperty(id, prop, v)
  }
  saved.clear()
  if (look !== 'satellite') {
    for (const id of ['look-satellite', 'look-satellite-low']) if (map.getLayer(id)) map.removeLayer(id)
  }

  if (look === 'illustre') {
    for (const l of layers) {
      if (l.id.startsWith('calentour-') && l.type !== 'fill-extrusion') continue
      const rule = ILLUSTRE.find(([re, prop]) => re.test(l.id) && prop.startsWith(l.type))
      if (!rule) continue
      const [, prop, color] = rule
      saved.set(`${l.id}|${prop}`, map.getPaintProperty(l.id, prop))
      map.setPaintProperty(l.id, prop, color)
    }
  }
  if (look === 'satellite') {
    addSatelliteLayers(map)
    // Bâtiments gris du fond masqués : seules les maisons de la tournée restent colorées.
    for (const l of layers) {
      if (l.type === 'fill-extrusion' && !l.id.startsWith('lit-')) {
        saved.set(`${l.id}|fill-extrusion-opacity`, map.getPaintProperty(l.id, 'fill-extrusion-opacity'))
        map.setPaintProperty(l.id, 'fill-extrusion-opacity', 0)
      }
    }
  }
}
