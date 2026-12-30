import { NextRequest, NextResponse } from 'next/server'
import { noteVisit, signInHost, stillHost } from '../hostAccount'
import { closeStudioAccess, grantStudioAccess, studioSession } from '../liveSession'
import { configuredPassword, samePassword } from '../password'

export const dynamic = 'force-dynamic'

const setting = (...names: string[]) =>
  (configuredPassword(...names) ?? '').replace(/^["']|["']$/g, '')

export async function GET(request: NextRequest) {
  const supabaseUrl = setting('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL')
  const supabaseAnonKey = setting('SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY')
  const session = studioSession(request)
  // Un accès retiré dans le cockpit ferme le Studio à sa prochaine ouverture.
  const unlocked = session !== null && (!session.userId || (await stillHost(session.userId)))
  const response = NextResponse.json({
    ok: true,
    unlocked,
    supabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
    supabaseUrl,
    supabaseAnonKey,
  })
  // Chaque ouverture d'un écran d'hôte repart pour 24 h : pas d'expiration en pleine soirée
  if (unlocked) {
    grantStudioAccess(response, request, session.userId)
    if (session.userId) await noteVisit(session.userId)
  } else if (session) closeStudioAccess(response)
  return response
}

export async function POST(request: Request) {
  const refuse = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status })
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return refuse(503, 'SUPABASE_SERVICE_ROLE_KEY manque sur le serveur.')
  }
  const body = await request.json().catch(() => null)
  const response = NextResponse.json({ ok: true })
  if (typeof body?.email === 'string' && body.email.trim()) {
    const password = typeof body.password === 'string' ? body.password : ''
    const account = await signInHost(body.email, password, request.headers.get('x-real-ip') ?? 'local')
    if ('error' in account) return refuse(account.status, account.error)
    grantStudioAccess(response, request, account.userId)
    await noteVisit(account.userId)
    return response
  }
  // Sans adresse : le mot de passe Hôte partagé, tant que `SITE_PASSWORD` existe.
  const expected = configuredPassword('SITE_PASSWORD')
  if (!expected) return refuse(401, 'Saisissez votre adresse e-mail.')
  if (!samePassword(body?.password, expected)) return refuse(401, 'Mot de passe Hôte invalide.')
  grantStudioAccess(response, request)
  return response
}
