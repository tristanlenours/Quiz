export type PackSortMode = 'chrono_desc' | 'chrono_asc' | 'alpha_asc' | 'alpha_desc'

export const DEFAULT_PACK_SORT: PackSortMode = 'chrono_desc'

export const PACK_SORT_STORAGE_KEY = 'quiz_studio_pack_sort'

export const PACK_SORT_OPTIONS: readonly {
  mode: PackSortMode
  label: string
  shortLabel: string
  title: string
}[] = [
  {
    mode: 'chrono_desc',
    label: '🕒 Plus récents',
    shortLabel: 'Récents',
    title: 'Ordre chronologique décroissant (plus récents en premier)',
  },
  {
    mode: 'chrono_asc',
    label: '🕰️ Plus anciens',
    shortLabel: 'Anciens',
    title: 'Ordre chronologique croissant (plus anciens en premier)',
  },
  {
    mode: 'alpha_asc',
    label: '🔤 A → Z',
    shortLabel: 'A → Z',
    title: 'Ordre alphabétique (A à Z, sans tenir compte des emojis)',
  },
  {
    mode: 'alpha_desc',
    label: '🔤 Z → A',
    shortLabel: 'Z → A',
    title: 'Ordre alphabétique inverse (Z à A, sans tenir compte des emojis)',
  },
]

const VALID_MODES = new Set<string>(PACK_SORT_OPTIONS.map((o) => o.mode))

export function isPackSortMode(value: unknown): value is PackSortMode {
  return typeof value === 'string' && VALID_MODES.has(value)
}

/**
 * Retire les emojis, symboles et espaces en tête du titre pour un tri alphabétique
 * naturel en français (« 🔮 Quiz 2027 » sous Q, « 🗓️ Rétro 2020–2025 » à côté de « Rétro 2026 »).
 */
export function normalizePackTitleForSort(name: string): string {
  const stripped = name.replace(/^[^\p{L}\p{N}]+/u, '').trim()
  return stripped || name.trim()
}

const frCollator = new Intl.Collator('fr', {
  sensitivity: 'base',
  numeric: true,
})

function compareTitles(a: string, b: string): number {
  return frCollator.compare(
    normalizePackTitleForSort(a),
    normalizePackTitleForSort(b)
  )
}

/**
 * Trie les packs du Studio : les favoris passent toujours en premier, puis le critère
 * choisi (chronologique ou alphabétique) s'applique à l'intérieur de chaque groupe.
 */
export function sortQuizSets<
  T extends { id: string; name: string; created_at: string }
>(
  sets: readonly T[],
  sortMode: PackSortMode,
  favoriteIds: ReadonlySet<string>
): T[] {
  return [...sets].sort((a, b) => {
    const aFav = favoriteIds.has(a.id) || favoriteIds.has(a.id.toLowerCase())
    const bFav = favoriteIds.has(b.id) || favoriteIds.has(b.id.toLowerCase())
    if (aFav !== bFav) return aFav ? -1 : 1

    let cmp = 0
    if (sortMode === 'chrono_desc' || sortMode === 'chrono_asc') {
      const aTime = Date.parse(a.created_at) || 0
      const bTime = Date.parse(b.created_at) || 0
      cmp = sortMode === 'chrono_desc' ? bTime - aTime : aTime - bTime
      if (cmp === 0) cmp = compareTitles(a.name, b.name)
    } else {
      cmp = compareTitles(a.name, b.name)
      if (sortMode === 'alpha_desc') cmp = -cmp
      if (cmp === 0) {
        const aTime = Date.parse(a.created_at) || 0
        const bTime = Date.parse(b.created_at) || 0
        cmp = bTime - aTime
      }
    }

    return cmp !== 0 ? cmp : a.id.localeCompare(b.id)
  })
}
