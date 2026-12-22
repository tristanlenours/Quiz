import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { Database } from '@/types/supabase'

export const STUDIO_LOCKED = 'quiz-studio-locked'

let client: SupabaseClient<Database> | undefined

/**
 * Écritures d'hôte (packs, parties) : même syntaxe que `supabase`, mais relayées par
 * `/api/studio/rest/v1/*`, qui exige le mot de passe du Studio (D137). Écriture seulement :
 * lectures et Realtime restent sur `supabase`. Session expirée : `StudioGate` redemande le
 * mot de passe par-dessus l'écran, sans perdre la partie en cours.
 */
export function studioDb(): SupabaseClient<Database> {
  client ??= createClient<Database>(window.location.origin + '/api/studio', 'studio', {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: 'quiz-studio' },
    global: {
      fetch: async (input, init) => {
        const response = await fetch(input, init)
        if (response.status === 401) window.dispatchEvent(new Event(STUDIO_LOCKED))
        return response
      },
    },
  })
  return client
}
