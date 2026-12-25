'use client'

import { preloadAvatarImages, resolveAvatarTheme } from '@/avatars'
import { DEFI_MAX_PLAYERS, DefiAnswerRow, isDefiGame } from '@/defi'
import { loadPlayerSession, postJson } from '@/playerClient'
import { Game, Participant, Question, preloadQuestionImages, supabase } from '@/types/types'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import DefiLobby from './lobby'
import DefiQuestion from './question'
import DefiResult from './result'

type PackData = {
  id: string
  name: string
  themeId: string
  questions: Question[]
}

/**
 * Écran unique du Mode Défi 1v1 sans TV (D150).
 * Chaque téléphone diffuse lui-même les médias, répond et reste synchronisé
 * en temps réel avec l'adversaire via Supabase Realtime + polling de secours (D10).
 */
export default function DefiPage() {
  const { id: gameId } = useParams<{ id: string }>()
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [game, setGame] = useState<Game | null>(null)
  const [pack, setPack] = useState<PackData | null>(null)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [answers, setAnswers] = useState<DefiAnswerRow[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const unlockAudio = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.muted = true
    audio.play().then(() => {
      audio.pause()
      audio.muted = false
    }).catch(() => {
      audio.muted = false
    })
  }, [])

  const fetchAnswers = useCallback(async (participantIds: string[]) => {
    if (participantIds.length === 0) {
      setAnswers([])
      return
    }
    const { data } = await supabase
      .from('quiz_answers')
      .select('participant_id,question_id,choice_id,score')
      .in('participant_id', participantIds)
    if (data) setAnswers(data as DefiAnswerRow[])
  }, [])

  const refreshState = useCallback(async () => {
    const [{ data: g }, { data: ps }] = await Promise.all([
      supabase.from('quiz_games').select('*').eq('id', gameId).maybeSingle(),
      supabase
        .from('quiz_participants')
        .select('*')
        .eq('game_id', gameId)
        .order('created_at', { ascending: true }),
    ])
    if (g) setGame(g as Game)
    if (ps) {
      setParticipants(ps as Participant[])
      await fetchAnswers(ps.map((p) => p.id))
    }
  }, [gameId, fetchAnswers])

  // Chargement initial : session joueur + partie + pack + participants + réponses
  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const sid = await loadPlayerSession()
        if (!active) return
        setSessionId(sid)

        const { data: g, error: gErr } = await supabase
          .from('quiz_games')
          .select('*')
          .eq('id', gameId)
          .maybeSingle()

        if (gErr || !g || !isDefiGame(g)) {
          if (active) setLoadError('Ce lien de défi est invalide ou a expiré.')
          return
        }

        const [{ data: setData, error: sErr }, { data: ps }] = await Promise.all([
          supabase
            .from('quiz_sets')
            .select('*, questions:quiz_questions(*, choices:quiz_choices(*))')
            .eq('id', g.quiz_set_id)
            .single(),
          supabase
            .from('quiz_participants')
            .select('*')
            .eq('game_id', gameId)
            .order('created_at', { ascending: true }),
        ])

        if (sErr || !setData) {
          if (active) setLoadError('Le quiz associé à ce défi est introuvable.')
          return
        }

        const raw = ((setData as any).questions || []) as Question[]
        const questions = raw
          .filter((q) => !q.is_disabled)
          .sort((a, b) => a.order - b.order)
          .map((q, i) => ({ ...q, order: i }))

        if (questions.length === 0) {
          if (active) setLoadError('Ce quiz ne contient aucune manche active.')
          return
        }

        const themeId = resolveAvatarTheme(setData)
        preloadQuestionImages(questions)
        preloadAvatarImages(themeId)

        if (!active) return
        setGame(g as Game)
        setPack({ id: setData.id, name: setData.name, themeId, questions })
        const list = (ps ?? []) as Participant[]
        setParticipants(list)
        if (list.length > 0) {
          const { data: ans } = await supabase
            .from('quiz_answers')
            .select('participant_id,question_id,choice_id,score')
            .in('participant_id', list.map((p) => p.id))
          if (active && ans) setAnswers(ans as DefiAnswerRow[])
        }
      } catch {
        if (active) setLoadError('Connexion au défi impossible. Recharge la page.')
      }
    }
    load()
    return () => {
      active = false
    }
  }, [gameId])

  // Temps réel Supabase + polling léger de secours (1,5 s, D10)
  useEffect(() => {
    if (!game) return
    const channel = supabase
      .channel(`defi-${gameId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_games', filter: `id=eq.${gameId}` },
        (payload) => {
          if (payload.new && typeof payload.new === 'object' && 'id' in payload.new) {
            setGame(payload.new as Game)
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_participants', filter: `game_id=eq.${gameId}` },
        () => {
          refreshState()
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_answers' },
        () => {
          refreshState()
        }
      )
      .subscribe()

    const poll = setInterval(() => {
      refreshState()
    }, 1500)

    return () => {
      clearInterval(poll)
      supabase.removeChannel(channel)
    }
  }, [game?.id, gameId, refreshState])

  const myParticipant = useMemo(
    () => (sessionId ? participants.find((p) => p.client_session_id === sessionId) ?? null : null),
    [participants, sessionId]
  )

  const opponent = useMemo(
    () =>
      myParticipant
        ? participants.find((p) => p.id !== myParticipant.id) ?? null
        : null,
    [participants, myParticipant]
  )

  const scoreOf = useCallback(
    (participantId: string | undefined) => {
      if (!participantId) return 0
      return answers
        .filter((a) => a.participant_id === participantId)
        .reduce((sum, a) => sum + (a.score ?? 0), 0)
    },
    [answers]
  )

  if (loadError) {
    return (
      <main className="min-h-[100dvh] bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-white/15 rounded-2xl p-6 text-center space-y-4">
          <div className="text-4xl">⚔️</div>
          <h1 className="text-xl font-black">{loadError}</h1>
          <Link
            href="/"
            className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-sm"
          >
            Retour à l’accueil
          </Link>
        </div>
      </main>
    )
  }

  if (!game || !pack || !sessionId) {
    return (
      <main className="min-h-[100dvh] bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="text-4xl animate-bounce">⚔️</div>
          <p className="text-sm font-bold text-slate-400">Chargement du défi…</p>
        </div>
      </main>
    )
  }

  // Verrou 1v1 : un 3e appareil ne peut pas rejoindre ni perturber le défi
  const isBlocked =
    !myParticipant && (participants.length >= DEFI_MAX_PLAYERS || game.phase !== 'lobby')

  if (isBlocked) {
    return (
      <main
        data-testid="defi-full-screen"
        className="min-h-[100dvh] bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white flex items-center justify-center p-6"
      >
        <div className="max-w-md w-full bg-slate-900/90 border border-white/15 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
          <div className="text-5xl">🔒</div>
          <h1 className="text-2xl font-black">
            {participants.length >= DEFI_MAX_PLAYERS
              ? 'Ce défi est complet !'
              : 'Ce défi a déjà commencé !'}
          </h1>
          <p className="text-sm text-slate-300">
            Un défi se joue à 2 joueurs maximum. Demande un nouveau lien à l’organisateur pour
            lancer ta propre partie.
          </p>
          <Link
            href="/"
            className="inline-block px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-sm"
          >
            Retour à l’accueil
          </Link>
        </div>
      </main>
    )
  }

  const currentQuestion = pack.questions[game.current_question_sequence]

  return (
    <>
      <audio ref={audioRef} playsInline preload="auto" />

      {game.phase === 'lobby' && (
        <DefiLobby
          gameId={gameId}
          packName={pack.name}
          questionCount={pack.questions.length}
          themeId={pack.themeId}
          participants={participants}
          myParticipant={myParticipant}
          onJoined={(p) => {
            setParticipants((prev) =>
              prev.some((x) => x.id === p.id)
                ? prev.map((x) => (x.id === p.id ? p : x))
                : [...prev, p]
            )
          }}
          onStart={async () => {
            const res = await postJson('/api/defi', { action: 'start', gameId })
            if (!res.ok) throw new Error(res.data?.error || 'Démarrage impossible.')
            await refreshState()
          }}
          unlockAudio={unlockAudio}
        />
      )}

      {game.phase === 'quiz' && myParticipant && currentQuestion && (
        <DefiQuestion
          key={currentQuestion.id}
          gameId={gameId}
          question={currentQuestion}
          questionCount={pack.questions.length}
          themeId={pack.themeId}
          isRevealed={game.is_answer_revealed}
          isLast={game.current_question_sequence + 1 >= pack.questions.length}
          me={myParticipant}
          opponent={opponent}
          myTotal={scoreOf(myParticipant.id)}
          oppTotal={scoreOf(opponent?.id)}
          myAnswer={
            answers.find(
              (a) => a.participant_id === myParticipant.id && a.question_id === currentQuestion.id
            ) ?? null
          }
          oppAnswer={
            opponent
              ? answers.find(
                  (a) => a.participant_id === opponent.id && a.question_id === currentQuestion.id
                ) ?? null
              : null
          }
          audioRef={audioRef}
          onAnswer={async (choiceId, elapsedMs) => {
            const res = await postJson('/api/defi', {
              action: 'answer',
              gameId,
              questionId: currentQuestion.id,
              choiceId,
              elapsed: elapsedMs,
            })
            if (!res.ok) throw new Error(res.data?.error || 'Réponse refusée.')
            await refreshState()
          }}
          onTimeout={async () => {
            await postJson('/api/defi', {
              action: 'timeout',
              gameId,
              questionId: currentQuestion.id,
            })
            await refreshState()
          }}
          onNext={async () => {
            unlockAudio()
            const res = await postJson('/api/defi', {
              action: 'next',
              gameId,
              currentSequence: game.current_question_sequence,
            })
            if (!res.ok) throw new Error(res.data?.error || 'Passage impossible.')
            await refreshState()
          }}
        />
      )}

      {game.phase === 'result' && myParticipant && (
        <DefiResult
          packName={pack.name}
          themeId={pack.themeId}
          participants={participants}
          myParticipant={myParticipant}
          questions={pack.questions}
          answers={answers}
          onRematch={async () => {
            unlockAudio()
            const res = await postJson('/api/defi', { action: 'rematch', gameId })
            if (!res.ok) throw new Error(res.data?.error || 'Revanche impossible.')
            await refreshState()
          }}
        />
      )}
    </>
  )
}
