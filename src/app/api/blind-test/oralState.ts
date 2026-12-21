import { createHmac } from 'node:crypto'
import { initialOral, OralState } from '@/blind/oral'
import { catalog } from './catalog'

export function token(value: string) {
  return createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY!)
    .update('blind-oral:' + value).digest('base64url')
}

// Les données de jeu sont lisibles avec la clé anon. Ne pas y publier le
// corrigé, les identifiants iTunes ni les jetons d’identité des téléphones.
const keyFor = (id: number) => token('song:' + id).slice(0, 20)
let songs: Map<string, typeof catalog[number]> | undefined
export function resolveSong(key: string) {
  songs ??= new Map(catalog.map(song => [keyFor(song.id), song]))
  return songs.get(key)
}

export function packOral(setId: string, tracks: string[], state: OralState) {
  const value = Buffer.from(JSON.stringify({ tracks, state })).toString('base64url')
  return value + '.' + token(setId + ':' + value)
}

export function createOral(setId: string, ids: number[], target: OralState['target']) {
  return packOral(setId, ids.map(keyFor), initialOral(ids.length, target))
}

export function unpackOral(setId: string, description: string) {
  const [value, mac] = description.split('.')
  if (mac !== token(setId + ':' + value)) return null
  return JSON.parse(Buffer.from(value, 'base64url').toString()) as { tracks: string[], state: OralState }
}
