import { NextResponse } from 'next/server'
import { configuredPassword, samePassword } from '../password'

export const dynamic = 'force-dynamic'

/**
 * Mot de passe des parties solo et du tableau des scores (D65) :
 * `SOLO_PASSWORD` s'il est défini, sinon le mot de passe du Studio (`SITE_PASSWORD`).
 * Il tient les inconnus à l'écart ; ce n'est pas une protection des données.
 */
export async function POST(request: Request) {
  const expected = configuredPassword('SOLO_PASSWORD', 'SITE_PASSWORD')
  if (!expected) {
    return NextResponse.json({ ok: false, error: 'Configuration serveur incomplète' }, { status: 503 })
  }
  const body = await request.json().catch(() => null)
  return samePassword(body?.password, expected)
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ ok: false, error: 'Mot de passe incorrect' }, { status: 401 })
}
