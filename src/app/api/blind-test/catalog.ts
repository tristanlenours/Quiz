import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Song } from '@/blind/mix'

// Le catalogue reste côté serveur, sans incorporer les milliers de lignes
// de métadonnées aux modules compilés de chaque route.
export const catalog: Song[] = JSON.parse(
  readFileSync(join(process.cwd(), 'src/blind/catalog.json'), 'utf8')
)
