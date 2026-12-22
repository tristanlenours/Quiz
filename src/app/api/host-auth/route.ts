import { NextRequest, NextResponse } from 'next/server'
import { grantStudioAccess, hasStudioAccess } from '../liveSession'
import { configuredPassword, samePassword } from '../password'

export const dynamic = 'force-dynamic'

const setting = (...names: string[]) =>
  (configuredPassword(...names) ?? '').replace(/^["']|["']$/g, '')

export async function GET(request: NextRequest) {
  const supabaseUrl = setting('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL')
  const supabaseAnonKey = setting('SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY')
  const unlocked = hasStudioAccess(request)
  const response = NextResponse.json({
    ok: true,
    unlocked,
    supabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
    supabaseUrl,
    supabaseAnonKey,
  })
  // Chaque ouverture d'un écran d'hôte repart pour 24 h : pas d'expiration en pleine soirée
  if (unlocked) grantStudioAccess(response, request)
  return response
}

export async function POST(request: Request) {
  const expected = configuredPassword('SITE_PASSWORD')
  if (!expected || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ ok: false, error: 'Configuration serveur incomplète' }, { status: 503 })
  }
  const body = await request.json().catch(() => null)
  if (!samePassword(body?.password, expected)) {
    return NextResponse.json({ ok: false, error: 'Mot de passe incorrect' }, { status: 401 })
  }
  const response = NextResponse.json({ ok: true })
  grantStudioAccess(response, request)
  return response
}
