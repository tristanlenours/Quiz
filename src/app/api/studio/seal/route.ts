import { NextRequest } from 'next/server'
import { sealRound } from '../../answers'
import { hasStudioAccess } from '../../liveSession'
import { serviceDb } from '../../playerSession'

/** Clôture d'une manche Jokers ou Winner takes all par la TV (D138). */
export async function POST(request: NextRequest) {
  const db = serviceDb()
  if (!db) return Response.json({ ok: false }, { status: 503 })
  if (!hasStudioAccess(request)) return Response.json({ ok: false }, { status: 401 })
  const { gameId, questionId } = (await request.json().catch(() => null)) ?? {}
  if (typeof gameId !== 'string' || typeof questionId !== 'string') return Response.json({ ok: false }, { status: 400 })
  const ok = await sealRound(db, gameId, questionId)
  return Response.json({ ok }, { status: ok ? 200 : 409 })
}
