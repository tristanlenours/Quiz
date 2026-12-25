import { isDefiGame } from '@/defi'
import { isTemporary } from '@/quizMix/settings'
import { NextRequest, NextResponse } from 'next/server'
import { encodeNicknameWithAvatar, getAvatarById } from '@/avatars'
import { cleanPlayerName } from '@/playerName'
import { answerSolo, readAnswer } from '../answers'
import { playerSession, serviceDb } from '../playerSession'

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Partie solo (D138) : le serveur crée la partie, note les réponses et la termine. */
export async function POST(request: NextRequest) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return fail('Requête invalide.', 415)
  const db = serviceDb()
  if (!db) return fail('Serveur indisponible.', 503)
  const sessionId = playerSession(request)
  if (!sessionId) return fail('Session perdue. Recharge la page.', 401)
  const body = (await request.json().catch(() => null)) ?? {}

  if (body.action === 'start') {
    const name = typeof body.nickname === 'string' ? cleanPlayerName(body.nickname) : ''
    const avatar = typeof body.avatarId === 'string' ? getAvatarById(body.avatarId) : null
    if (typeof body.setId !== 'string' || !name || !avatar) return fail('Choisis un prénom et un personnage.', 400)
    const { data: set } = await db.from('quiz_sets').select('id,avatar_theme').eq('id', body.setId).maybeSingle()
    if (!set || isTemporary(set.avatar_theme)) return fail('Ce quiz est introuvable.', 404)
    const { data: game, error } = await db.from('quiz_games')
      .insert({ quiz_set_id: set.id, play_mode: 'solo', is_training: body.training === true, phase: 'quiz' })
      .select('id').single()
    if (error || !game) return fail('Création impossible, réessaie.', 500)
    const { data: participant } = await db.from('quiz_participants')
      .insert({
        nickname: encodeNicknameWithAvatar(name, avatar.id), avatar_id: avatar.id,
        game_id: game.id, client_session_id: sessionId,
      })
      .select().single()
    if (!participant) {
      await db.from('quiz_games').delete().eq('id', game.id)
      return fail('Création impossible, réessaie.', 500)
    }
    return NextResponse.json({ gameId: game.id, participant })
  }

  if (body.action === 'answer') {
    const input = readAnswer(body)
    const result = input ? await answerSolo(db, input, sessionId) : null
    if (result?.ok) return NextResponse.json(result)
    return fail('Réponse refusée.', result?.reason === 'error' ? 500 : 409)
  }

  if ((body.action !== 'finish' && body.action !== 'discard') || typeof body.gameId !== 'string' ||
      isDefiGame({ id: body.gameId, play_mode: 'solo', is_training: true })) {
    return fail('Requête invalide.', 400)
  }
  const { data: mine } = await db.from('quiz_participants').select('id')
    .eq('game_id', body.gameId).eq('client_session_id', sessionId).maybeSingle()
  if (!mine) return fail('Partie introuvable.', 404)
  const { error } = body.action === 'finish'
    ? await db.from('quiz_games').update({ phase: 'result', is_answer_revealed: true })
      .eq('id', body.gameId).eq('play_mode', 'solo')
    : await db.from('quiz_games').delete()
      .eq('id', body.gameId).eq('play_mode', 'solo').eq('is_training', true)
  return error ? fail('Enregistrement impossible.', 500) : NextResponse.json({ ok: true })
}
