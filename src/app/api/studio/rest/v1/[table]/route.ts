import { NextRequest } from 'next/server'
import { hasStudioAccess } from '../../../../liveSession'

// Relais des écritures d'hôte (D137). Le navigateur garde la syntaxe supabase-js
// (`studioDb()`), le serveur vérifie le cookie du Studio puis écrit avec la clé de service.
// Cette clé ouvre aussi les tables de DraftMaster : ne jamais élargir la liste hors `quiz_`.
const TABLES = ['quiz_sets', 'quiz_questions', 'quiz_choices', 'quiz_games']
const NOT_FILTERS = ['select', 'columns', 'on_conflict', 'order', 'limit', 'offset']

const refused = (message: string, status: number) => Response.json({ message }, { status })

async function relay(request: NextRequest, { params }: { params: Promise<{ table: string }> }) {
  const { table } = await params
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!key || !url) return refused('SUPABASE_SERVICE_ROLE_KEY manque sur le serveur.', 503)
  if (!hasStudioAccess(request)) return refused('Accès Studio expiré. Saisissez le mot de passe.', 401)
  if (!TABLES.includes(table)) return refused('Table non autorisée.', 403)

  const query = request.nextUrl.searchParams
  // Pas de lecture d'une autre table par jointure
  if (query.get('select')?.includes('(')) return refused('Jointure non autorisée.', 403)
  if (request.method === 'POST') {
    if (!request.headers.get('content-type')?.startsWith('application/json')) return refused('Format invalide.', 415)
  } else if (!Array.from(query.keys()).some((name) => !NOT_FILTERS.includes(name))) {
    return refused('Filtre obligatoire.', 400)
  }

  const headers = new Headers({ apikey: key, Authorization: 'Bearer ' + key })
  for (const name of ['content-type', 'accept', 'prefer']) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  const body = await request.text()
  const response = await fetch(
    `${url.trim().replace(/\/$/, '')}/rest/v1/${table}${request.nextUrl.search}`,
    { method: request.method, headers, body: body || undefined, cache: 'no-store' },
  ).catch(() => null)
  if (!response) return refused('Base de données injoignable.', 502)
  return new Response(response.status === 204 ? null : await response.text(), {
    status: response.status,
    headers: { 'content-type': response.headers.get('content-type') ?? 'application/json' },
  })
}

export { relay as POST, relay as PATCH, relay as DELETE }
