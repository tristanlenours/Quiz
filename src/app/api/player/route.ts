import { NextRequest, NextResponse } from 'next/server'
import { encodeNicknameWithAvatar, getAvatarById, getParticipantIdentity } from '@/avatars'
import { cleanPlayerName } from '@/playerName'
import { grantPlayer, playerSession, serviceDb } from '../playerSession'

export const dynamic = 'force-dynamic'

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Identifiant public de cet appareil, créé à la première visite (D138). */
export async function GET(request: NextRequest) {
  if (!serviceDb()) return fail('Serveur indisponible.', 503)
  const sessionId = playerSession(request) ?? crypto.randomUUID()
  const response = NextResponse.json({ sessionId }, { headers: { 'Cache-Control': 'no-store' } })
  grantPlayer(response, request, sessionId)
  return response
}

/** Inscription ou changement de prénom et de personnage dans un salon live (D138). */
export async function POST(request: NextRequest) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return fail('Requête invalide.', 415)
  const db = serviceDb()
  if (!db) return fail('Serveur indisponible.', 503)
  const sessionId = playerSession(request)
  if (!sessionId) return fail('Session perdue. Recharge la page.', 401)
  const { gameId, nickname, avatarId } = (await request.json().catch(() => null)) ?? {}
  const name = typeof nickname === 'string' ? cleanPlayerName(nickname) : ''
  const avatar = typeof avatarId === 'string' ? getAvatarById(avatarId) : null
  if (typeof gameId !== 'string' || !name || !avatar) return fail('Choisis un prénom et un personnage.', 400)

  const [{ data: game }, { data: players }] = await Promise.all([
    db.from('quiz_games').select('id,play_mode').eq('id', gameId).maybeSingle(),
    db.from('quiz_participants').select().eq('game_id', gameId),
  ])
  if (!game || !players || game.play_mode === 'solo') return fail('Partie introuvable.', 404)
  const taken = (owner?: string) =>
    fail(`Oups ! ${avatar.name} vient tout juste d'être pris${owner ? ' par ' + owner : ''}. Choisis un autre personnage !`, 409)
  const owner = players.find((p) =>
    p.client_session_id !== sessionId && getParticipantIdentity(p).avatarId === avatar.id)
  if (owner) return taken(getParticipantIdentity(owner).displayName)

  const { data, error } = await db.from('quiz_participants')
    .upsert({
      nickname: encodeNicknameWithAvatar(name, avatar.id),
      avatar_id: avatar.id, game_id: gameId, client_session_id: sessionId,
    }, { onConflict: 'game_id,client_session_id' })
    .select().single()
  // Deux téléphones au même instant : l'index unique de la base départage
  if (error?.code === '23505') return taken()
  return error ? fail('Inscription impossible, réessaie.', 500) : NextResponse.json({ participant: data })
}
