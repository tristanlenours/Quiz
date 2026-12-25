import { NextRequest, NextResponse } from 'next/server'
import { encodeNicknameWithAvatar, getAvatarById, getParticipantIdentity, resolveAvatarTheme } from '@/avatars'
import { readMix } from '@/blind/mix'
import { getChoiceRevealMs, playsFullRound, QUESTION_ANSWER_TIME } from '@/constants'
import { DEFI_MAX_PLAYERS, defiGameId, isDefiGame } from '@/defi'
import { boundedElapsed, livePoints } from '@/liveAnswers'
import { cleanPlayerName } from '@/playerName'
import { isTemporary } from '@/quizMix/settings'
import { hasStudioAccess } from '../liveSession'
import { playerSession, serviceDb } from '../playerSession'

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

const loadDefiGame = (db: NonNullable<ReturnType<typeof serviceDb>>, gameId: string) =>
  db
    .from('quiz_games')
    .select('*,quiz_sets(id,name,description,avatar_theme,quiz_questions(id,order,is_disabled,audio_duration_sec))')
    .eq('id', gameId)
    .maybeSingle()

const playableQuestions = (
  rows: { id: string; order: number; is_disabled?: boolean; audio_duration_sec: number }[]
) => rows.filter((q) => !q.is_disabled).sort((a, b) => a.order - b.order)

/**
 * Mode Défi 1v1 sans TV (D150) :
 * - `create` : réservé au Studio déverrouillé (`hasStudioAccess`).
 * - `join` : ouvert sans mot de passe via le lien unique, verrouillé à 2 appareils max.
 * - `start` / `answer` / `timeout` / `next` / `rematch` : réservés aux 2 participants inscrits.
 */
export async function POST(request: NextRequest) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return fail('Requête invalide.', 415)
  }
  const db = serviceDb()
  if (!db) return fail('Serveur indisponible.', 503)

  const body = (await request.json().catch(() => null)) ?? {}
  const action = body.action

  // 1. Création d'un défi sur un pack existant (depuis le Studio Hôte)
  if (action === 'create') {
    if (!hasStudioAccess(request)) return fail('Déverrouillez à nouveau le Studio.', 401)
    if (typeof body.setId !== 'string') return fail('Pack invalide.', 400)
    const { data: set } = await db
      .from('quiz_sets')
      .select('id,avatar_theme,quiz_questions(id,is_disabled)')
      .eq('id', body.setId)
      .maybeSingle()
    if (!set || isTemporary(set.avatar_theme)) return fail('Ce quiz est introuvable.', 404)
    const activeCount = (set.quiz_questions ?? []).filter((q) => !q.is_disabled).length
    if (activeCount === 0) return fail('Ce quiz ne contient aucune manche active.', 400)

    const id = defiGameId()
    const { error } = await db.from('quiz_games').insert({
      id,
      quiz_set_id: set.id,
      play_mode: 'solo',
      is_training: true,
      phase: 'lobby',
      current_question_sequence: 0,
      is_answer_revealed: false,
    })
    if (error) return fail('Création du défi impossible.', 500)
    return NextResponse.json({ id })
  }

  // Toutes les actions suivantes nécessitent une session joueur signée
  const sessionId = playerSession(request)
  if (!sessionId) return fail('Session perdue. Recharge la page.', 401)
  if (typeof body.gameId !== 'string') return fail('Défi introuvable.', 400)
  const gameId = body.gameId

  // 2. Rejoindre le défi (max 2 joueurs)
  if (action === 'join') {
    const name = typeof body.nickname === 'string' ? cleanPlayerName(body.nickname) : ''
    const avatar = typeof body.avatarId === 'string' ? getAvatarById(body.avatarId) : null
    if (!name || !avatar) return fail('Choisis un prénom et un personnage.', 400)

    const [{ data: game }, { data: players }] = await Promise.all([
      db.from('quiz_games').select('id,play_mode,is_training,phase').eq('id', gameId).maybeSingle(),
      db.from('quiz_participants').select('*').eq('game_id', gameId).order('created_at', { ascending: true }),
    ])
    if (!game || !players || !isDefiGame(game)) return fail('Ce défi est introuvable.', 404)

    const existing = players.find((p) => p.client_session_id === sessionId)
    if (existing && game.phase !== 'lobby') {
      return NextResponse.json({ participant: existing })
    }
    if (!existing) {
      if (game.phase !== 'lobby') return fail('Ce défi a déjà commencé.', 409)
      if (players.length >= DEFI_MAX_PLAYERS) {
        return fail('Ce défi est déjà complet (2 joueurs maximum).', 403)
      }
    }

    const avatarOwner = players.find(
      (p) => p.client_session_id !== sessionId && getParticipantIdentity(p).avatarId === avatar.id
    )
    if (avatarOwner) {
      return fail(
        `Oups ! ${avatar.name} est déjà pris par ${getParticipantIdentity(avatarOwner).displayName}. Choisis un autre personnage !`,
        409
      )
    }

    const { data: participant, error } = await db
      .from('quiz_participants')
      .upsert(
        {
          nickname: encodeNicknameWithAvatar(name, avatar.id),
          avatar_id: avatar.id,
          game_id: gameId,
          client_session_id: sessionId,
        },
        { onConflict: 'game_id,client_session_id' }
      )
      .select()
      .single()

    if (error?.code === '23505') {
      return fail(`Oups ! ${avatar.name} vient tout juste d'être pris. Choisis un autre personnage !`, 409)
    }
    if (error || !participant) return fail('Inscription impossible, réessaie.', 500)

    // Garde contre deux inscriptions simultanées (3e joueur éventuel)
    const { data: after } = await db
      .from('quiz_participants')
      .select('id,client_session_id')
      .eq('game_id', gameId)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
    if (after && after.length > DEFI_MAX_PLAYERS) {
      const allowed = new Set(after.slice(0, DEFI_MAX_PLAYERS).map((p) => p.client_session_id))
      if (!allowed.has(sessionId)) {
        await db.from('quiz_participants').delete().eq('id', participant.id)
        return fail('Ce défi est déjà complet (2 joueurs maximum).', 403)
      }
    }

    return NextResponse.json({ participant })
  }

  // Charger le défi et vérifier que l'appelant est l'un des 2 participants
  const [{ data: game }, { data: players }] = await Promise.all([
    loadDefiGame(db, gameId),
    db.from('quiz_participants').select('id,client_session_id').eq('game_id', gameId),
  ])
  if (!game?.quiz_sets || !players || !isDefiGame(game)) {
    return fail('Ce défi est introuvable.', 404)
  }
  const me = players.find((p) => p.client_session_id === sessionId)
  if (!me) return fail('Tu ne fais pas partie de ce défi.', 403)

  const questions = playableQuestions(game.quiz_sets.quiz_questions)
  if (questions.length === 0) return fail('Ce quiz ne contient aucune manche active.', 400)

  // 3. Démarrer le défi (dès que les 2 joueurs sont inscrits)
  if (action === 'start') {
    if (players.length < DEFI_MAX_PLAYERS) {
      return fail('En attente de ton adversaire pour démarrer.', 409)
    }
    if (game.phase === 'lobby') {
      const { error } = await db
        .from('quiz_games')
        .update({ phase: 'quiz', current_question_sequence: 0, is_answer_revealed: false })
        .eq('id', gameId)
        .eq('phase', 'lobby')
      if (error) return fail('Démarrage impossible, réessaie.', 500)
    }
    return NextResponse.json({ ok: true })
  }

  // 4. Répondre à la manche en cours
  if (action === 'answer') {
    const { questionId, choiceId, elapsed } = body
    if (
      typeof questionId !== 'string' ||
      typeof choiceId !== 'string' ||
      typeof elapsed !== 'number' ||
      !Number.isFinite(elapsed)
    ) {
      return fail('Réponse invalide.', 400)
    }
    const current = questions[game.current_question_sequence]
    if (game.phase !== 'quiz' || game.is_answer_revealed || current?.id !== questionId) {
      return fail('Manche déjà clôturée.', 409)
    }

    const { data: choice } = await db
      .from('quiz_choices')
      .select('id,is_correct')
      .eq('id', choiceId)
      .eq('question_id', questionId)
      .maybeSingle()
    if (!choice) return fail('Choix invalide.', 400)

    const themeId = resolveAvatarTheme(game.quiz_sets)
    const revealMs = getChoiceRevealMs(themeId)
    const since = game.round_started_at
      ? Date.now() - Date.parse(game.round_started_at) - revealMs
      : null
    if (since !== null && since < -1000) return fail('Trop tôt !', 409)

    const durationMs = current.audio_duration_sec
      ? current.audio_duration_sec * 1000
      : QUESTION_ANSWER_TIME
    const clampedElapsed = boundedElapsed(elapsed, since)
    const { first } = readMix(game.quiz_sets)
    const score = livePoints(choice.is_correct, clampedElapsed, durationMs, first, undefined, false, false)

    const rowId = first && choice.is_correct ? current.id : crypto.randomUUID()
    const { error: insertError } = await db.from('quiz_answers').insert({
      id: rowId,
      participant_id: me.id,
      question_id: current.id,
      choice_id: choice.id,
      score,
    })

    let finalScore = score
    let taken = false
    if (insertError) {
      if (insertError.code !== '23505') return fail('Enregistrement impossible.', 500)
      const { data: mine } = await db
        .from('quiz_answers')
        .select('choice_id,score')
        .eq('participant_id', me.id)
        .eq('question_id', current.id)
        .maybeSingle()
      if (mine) {
        finalScore = mine.score
      } else {
        finalScore = 0
        taken = true
      }
    }

    // Révélation automatique si Winner takes all trouvé, ou si les 2 joueurs ont répondu (hors playsFullRound)
    let revealed = false
    const shouldRevealWinnerTakesAll = first && choice.is_correct && !taken
    if (shouldRevealWinnerTakesAll) {
      await db
        .from('quiz_games')
        .update({ is_answer_revealed: true })
        .eq('id', gameId)
        .eq('current_question_sequence', game.current_question_sequence)
      revealed = true
    } else if (!playsFullRound(themeId)) {
      const { data: roundAnswers } = await db
        .from('quiz_answers')
        .select('participant_id')
        .eq('question_id', current.id)
        .in('participant_id', players.map((p) => p.id))
      const uniqueResponders = new Set((roundAnswers ?? []).map((a) => a.participant_id))
      if (uniqueResponders.size >= players.length) {
        await db
          .from('quiz_games')
          .update({ is_answer_revealed: true })
          .eq('id', gameId)
          .eq('current_question_sequence', game.current_question_sequence)
        revealed = true
      }
    }

    return NextResponse.json({ ok: true, score: finalScore, choiceId: choice.id, taken, revealed })
  }

  // 5. Fin du chrono : révéler la manche
  if (action === 'timeout') {
    const current = questions[game.current_question_sequence]
    if (game.phase !== 'quiz' || game.is_answer_revealed || current?.id !== body.questionId) {
      return NextResponse.json({ ok: true })
    }
    const themeId = resolveAvatarTheme(game.quiz_sets)
    const totalRoundMs =
      getChoiceRevealMs(themeId) +
      (current.audio_duration_sec ? current.audio_duration_sec * 1000 : QUESTION_ANSWER_TIME)
    const elapsedSinceStart = game.round_started_at
      ? Date.now() - Date.parse(game.round_started_at)
      : totalRoundMs
    if (elapsedSinceStart < totalRoundMs - 1500) {
      return fail('Le chrono n’est pas terminé.', 409)
    }
    await db
      .from('quiz_games')
      .update({ is_answer_revealed: true })
      .eq('id', gameId)
      .eq('current_question_sequence', game.current_question_sequence)
    return NextResponse.json({ ok: true })
  }

  // 6. Passer à la manche suivante (ou au résultat final)
  if (action === 'next') {
    const seq = typeof body.currentSequence === 'number' ? body.currentSequence : -1
    if (game.phase !== 'quiz' || !game.is_answer_revealed || game.current_question_sequence !== seq) {
      return NextResponse.json({ ok: true })
    }
    const isLast = seq + 1 >= questions.length
    const update = isLast
      ? { phase: 'result', is_answer_revealed: true }
      : { current_question_sequence: seq + 1, is_answer_revealed: false }
    const { error } = await db
      .from('quiz_games')
      .update(update)
      .eq('id', gameId)
      .eq('current_question_sequence', seq)
    if (error) return fail('Passage à la manche suivante impossible.', 500)
    return NextResponse.json({ ok: true })
  }

  // 7. Revanche immédiate entre les 2 mêmes joueurs
  if (action === 'rematch') {
    if (game.phase !== 'result') return fail('Le défi n’est pas terminé.', 409)
    const removed = await db
      .from('quiz_answers')
      .delete()
      .in('participant_id', players.map((p) => p.id))
    if (removed.error) return fail('Impossible de relancer la revanche.', 500)
    const reset = await db
      .from('quiz_games')
      .update({ current_question_sequence: 0, phase: 'quiz', is_answer_revealed: false })
      .eq('id', gameId)
      .eq('phase', 'result')
    if (reset.error) return fail('Impossible de relancer la revanche.', 500)
    return NextResponse.json({ ok: true })
  }

  return fail('Action inconnue.', 400)
}
