import { NextRequest } from 'next/server'
import { answerLive, readAnswer } from '../answers'
import { playerSession, serviceDb } from '../playerSession'

const STATUS = { invalid: 400, closed: 409, early: 409, error: 500 }

/** Réponse d'une manette live (D138). Aucun score n'est accepté du téléphone. */
export async function POST(request: NextRequest) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return Response.json({ ok: false }, { status: 415 })
  const db = serviceDb()
  if (!db) return Response.json({ ok: false }, { status: 503 })
  const sessionId = playerSession(request)
  if (!sessionId) return Response.json({ ok: false }, { status: 401 })
  const input = readAnswer(await request.json().catch(() => null))
  if (!input) return Response.json({ ok: false, reason: 'invalid' }, { status: 400 })
  const result = await answerLive(db, input, (p) => p.client_session_id === sessionId)
  return Response.json(result, { status: result.ok ? 200 : STATUS[result.reason] })
}
