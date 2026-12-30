import { createClient } from '@supabase/supabase-js'

/**
 * Compte personnel de l'hôte (D162) : les comptes Supabase communs aux sites de l'auteur.
 * Le droit `quiz` se donne et se retire dans le cockpit (`app_metadata.sites_prives`).
 */
const RIGHT = 'quiz'
const WINDOW_MS = 10 * 60_000
const MAX_FAILURES = 10
const failures = new Map<string, { count: number; until: number }>()

type Account = { id: string; app_metadata?: Record<string, unknown>; banned_until?: string }
export type SignIn = { userId: string } | { status: 401 | 403 | 429 | 503; error: string }

/** Client neuf à chaque appel : une connexion change l'identité du client qui la porte. */
function admin() {
  const env = process.env as Record<string, string | undefined>
  const url = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/^["']|["']$/g, '')
  return createClient(url, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function mayHost(user: Account) {
  const sites = user.app_metadata?.sites_prives
  const banned = Date.parse(user.banned_until ?? '') > Date.now()
  return Array.isArray(sites) && sites.includes(RIGHT) && !banned
}

export async function signInHost(email: string, password: string, client: string): Promise<SignIn> {
  const now = Date.now()
  failures.forEach((entry, key) => { if (entry.until <= now) failures.delete(key) })
  const tries = failures.get(client) ?? { count: 0, until: now + WINDOW_MS }
  if (tries.count >= MAX_FAILURES)
    return { status: 429, error: 'Trop de tentatives. Réessayez dans quelques minutes.' }
  try {
    const { data, error } = await admin().auth.signInWithPassword({ email: email.trim(), password })
    if (error && (error.status ?? 500) >= 500) throw error
    if (error || !data.user) {
      failures.set(client, { ...tries, count: tries.count + 1 })
      return { status: 401, error: 'E-mail ou mot de passe incorrect.' }
    }
    if (!mayHost(data.user)) return { status: 403, error: "Ce compte n'a pas accès au Studio." }
    failures.delete(client)
    return { userId: data.user.id }
  } catch {
    return { status: 503, error: 'Comptes indisponibles, réessayez.' }
  }
}

/** Faux seulement si le droit a disparu : une panne ne coupe pas une soirée en cours. */
export async function stillHost(userId: string) {
  const { data, error } = await admin().auth.admin.getUserById(userId)
  if (error) return error.status !== 404
  return mayHost(data.user)
}

/** Dernière visite du jour, lue dans le cockpit. Un journal indisponible ne bloque rien. */
export async function noteVisit(userId: string) {
  const now = new Date()
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(now)
  const { error } = await admin()
    .from('site_visits')
    .upsert({ user_id: userId, site: RIGHT, day, last_at: now.toISOString() }, { onConflict: 'user_id,site,day' })
  if (error) console.error('[visites]', error.message)
}
