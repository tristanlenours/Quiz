import { isQuizMix } from '@/quizMix/settings'
import { ChoiceLabel, isColorQuestion } from '@/observation/ChoiceLabel'
import { JokerHand } from '@/components/JokerBar'
import { CelebrationControls } from '@/components/Celebrations'
import { nextTheme, useJokers } from '@/useJokers'
import {
  compareStandings,
  effects,
  hasAnyJokerAvailable,
  HOURGLASS_MS,
} from '@/jokers'
import { shuffleChoicesForGame } from '@/choiceOrder'
import { getParticipantIdentity } from '@/avatars'
import { QUESTION_ANSWER_TIME, getChoiceRevealMs, sceneLeadMs } from '@/constants'
import { livePoints } from '@/liveAnswers'
import { postJson } from '@/playerClient'
import { clearRound, readRound, saveRound } from '@/roundResume'
import {
  Choice,
  GameResult,
  Participant,
  Question,
  supabase,
} from '@/types/types'
import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { ColorFormat, CountdownCircleTimer } from 'react-countdown-circle-timer'

export default function Quiz({
  first = false,
  nextHint,
  question,
  jokerQuestions,
  questionCount,
  participant,
  gameId,
  isAnswerRevealed,
  themeId,
}: {
  first?: boolean
  nextHint?: string
  question: Question
  jokerQuestions?: Question[]
  questionCount: number
  participant: Participant
  gameId: string
  isAnswerRevealed: boolean
  themeId?: string | null
}) {
  const playerId = participant.id
  const myIdentity = getParticipantIdentity(participant)

  const [chosenChoice, setChosenChoice] = useState<Choice | null>(null)
  const [hasShownChoices, setHasShownChoices] = useState(false)
  const [questionStartTime, setQuestionStartTime] = useState(Date.now())
  const [earnedScore, setEarnedScore] = useState<number>(0)
  const [leaderboard, setLeaderboard] = useState<GameResult[]>([])

  const players = jokerQuestions ? leaderboard.map(p => ({
    id: p.participant_id!,
    nickname: getParticipantIdentity(p).displayName,
  })) : []
  const next = jokerQuestions?.[question.order + 1]
  const {history, offline} = useJokers(jokerQuestions, question.order, isAnswerRevealed, players.map(p => p.id).sort(), playerId)
  const {
    action,
    blocked,
    incomingHits,
    reflectedHits,
    reboundMs,
    reboundHourglass,
    reboundBanana,
    blockMs,
    shielded,
    hourglass,
    banana,
    mushroom,
  } = effects(history?.[question.order - 1] ?? [], playerId)
  const nameOf = (pid: string) =>
    players.find((p) => p.id === pid)?.nickname || 'un adversaire'
  const formatNames = (ids: string[]) =>
    Array.from(new Set(ids.map(nameOf))).join(', ')
  const waiting = Boolean(jokerQuestions && question.order > 0 && !history)
  const [delay, setDelay] = useState(0)
  const [hourglassLeft, setHourglassLeft] = useState<number | null>(null)
  const [mushroomTriedId, setMushroomTriedId] = useState<string | null>(null)
  const revealChoicesRef = useRef<() => void>(() => {})
  useEffect(() => {
    setDelay(0)
    setMushroomTriedId(null)
    setHourglassLeft(null)
  }, [question.id])
  useEffect(() => {
    if (!blocked || !hasShownChoices || isAnswerRevealed) return
    const tick = () => {
      const remaining = Math.ceil((questionStartTime + blockMs - Date.now()) / 1000)
      setDelay(Math.max(0, remaining))
      if (remaining <= 0) clearInterval(timer)
    }
    const timer = setInterval(tick, 100)
    tick()
    return () => clearInterval(timer)
  }, [blocked, blockMs, hasShownChoices, isAnswerRevealed, questionStartTime])
  useEffect(() => {
    if (!hourglass || !hasShownChoices || isAnswerRevealed) return
    const tick = () => {
      const remaining = Math.ceil((questionStartTime + HOURGLASS_MS - Date.now()) / 1000)
      setHourglassLeft(Math.max(0, remaining))
      if (remaining <= 0) clearInterval(timer)
    }
    const timer = setInterval(tick, 100)
    tick()
    return () => clearInterval(timer)
  }, [hourglass, hasShownChoices, isAnswerRevealed, questionStartTime])
  const hourglassExpired =
    hourglass &&
    hasShownChoices &&
    (hourglassLeft === 0 || Date.now() >= questionStartTime + HOURGLASS_MS)
  const blockLocked =
    blocked && (delay > 0 || Date.now() < questionStartTime + blockMs)
  const locked = hourglassExpired || blockLocked
  const isBlindTest = question.question_type === 'blind_test'
  const orderedChoices = useMemo(
    () => shuffleChoicesForGame(question.choices, `${gameId}:${question.id}`),
    [question.choices, gameId, question.id]
  )
  const displayedChoices = useMemo(
    () => (banana ? [...orderedChoices].reverse() : orderedChoices),
    [banana, orderedChoices]
  )
  const decoy = action === 'half' ? shuffleChoicesForGame(
    orderedChoices.filter(c => !c.is_correct), playerId + question.id
  )[0] : null
  const canUseAnyJoker = Boolean(
    next &&
      history?.[question.order] &&
      (hasAnyJokerAvailable(history, players.map((p) => p.id), first) ||
        history[question.order].some((p) => Boolean(p.text_answer)))
  )
  // Même délai que l'Écran Hôte, qui reste maître via le broadcast `show_choices` (D27, D83)
  const choiceRevealMs = getChoiceRevealMs(themeId, question.reveal_cover_url)
  // Œil de lynx (D149) : pendant la scène, le téléphone tait la question et renvoie vers la TV
  const observing = themeId === 'observe_mix'
  const neutralChoices = observing && isColorQuestion(question.choices)
  const sceneMs = observing ? sceneLeadMs(question.reveal_cover_url) : 0
  const [sceneOver, setSceneOver] = useState(!sceneMs)
  useEffect(() => {
    setSceneOver(!sceneMs)
    if (!sceneMs) return
    const timer = setTimeout(() => setSceneOver(true), sceneMs)
    return () => clearTimeout(timer)
  }, [sceneMs, question.id])
  const watching = !sceneOver && !hasShownChoices && !isAnswerRevealed
  const answerDurationMs =
    (question.audio_duration_sec ? question.audio_duration_sec * 1000 : null) ||
    QUESTION_ANSWER_TIME

  const fetchLiveStandings = useCallback(async () => {
    const { data } = await supabase
      .from('quiz_game_results')
      .select()
      .eq('game_id', gameId)
      .order('total_score', { ascending: false })

    if (data) {
      data.sort(compareStandings)
      setLeaderboard(data)
    }
  }, [gameId])

  useEffect(() => {
    fetchLiveStandings()
  }, [question.id, isAnswerRevealed, fetchLiveStandings])

  const myRankIndex = leaderboard.findIndex(
    (r) => r.participant_id === playerId
  )
  const myRank = myRankIndex !== -1 ? myRankIndex + 1 : null
  const myTotalScore =
    myRankIndex !== -1 ? leaderboard[myRankIndex]?.total_score ?? 0 : 0

  useEffect(() => {
    setChosenChoice(null)
    setHasShownChoices(false)
    setEarnedScore(0)

    // Restaurer la réponse si le joueur a rafraîchi sa page en cours de manche
    supabase
      .from('quiz_answers')
      .select()
      .eq('participant_id', playerId)
      .eq('question_id', question.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data && data.choice_id) {
          const found = question.choices.find((c) => c.id === data.choice_id)
          if (found) {
            setChosenChoice(found)
            setEarnedScore(data.score ?? 0)
          }
        }
      })

    // Manette rechargée en pleine manche : reprendre son chrono et son Champi (D136)
    const saved = readRound(gameId, playerId, question.id, answerDurationMs)
    let shown = Boolean(saved)
    if (saved) {
      setQuestionStartTime(saved.startedAt)
      setMushroomTriedId(saved.triedId)
      setHasShownChoices(true)
    }

    const revealChoices = () => {
      if (shown) return
      shown = true
      const startedAt = Date.now()
      setQuestionStartTime(startedAt)
      setHasShownChoices(true)
      saveRound(gameId, playerId, { questionId: question.id, startedAt, triedId: null })
    }
    revealChoicesRef.current = revealChoices

    // Le décompte est STRICTEMENT synchronisé avec celui de l'Écran Hôte (Décisions D27, D83)
    const timer = setTimeout(revealChoices, choiceRevealMs)

    // Écoute du broadcast temps réel envoyé par l'Écran Hôte
    const syncChannel = supabase
      .channel(`quiz_sync_${gameId}`)
      .on('broadcast', { event: 'show_choices' }, (payload) => {
        if (
          !payload?.payload?.questionId ||
          payload.payload.questionId === question.id
        ) {
          revealChoices()
        }
      })
      .subscribe()

    return () => {
      clearTimeout(timer)
      supabase.removeChannel(syncChannel)
    }
  }, [gameId, question.id, question.choices, playerId, choiceRevealMs, answerDurationMs])

  useEffect(() => {
    if (isAnswerRevealed) clearRound(gameId, playerId)
  }, [isAnswerRevealed, gameId, playerId])

  const answer = async (choice: Choice) => {
    if (waiting || locked || chosenChoice || isAnswerRevealed) return
    if (mushroomTriedId === choice.id) return

    // Champi Seconde chance : 1re erreur pardonnée, droit à un 2e essai à 500 pts
    if (mushroom && !mushroomTriedId && !choice.is_correct) {
      setMushroomTriedId(choice.id)
      saveRound(gameId, playerId, { questionId: question.id, startedAt: questionStartTime, triedId: choice.id })
      return
    }

    setChosenChoice(choice)

    // Points affichés sans attendre ; ceux du serveur font foi (D138)
    const elapsed = Date.now() - questionStartTime
    const score = livePoints(choice.is_correct, elapsed, answerDurationMs,
      first, action, Boolean(mushroom && mushroomTriedId))
    if (!first) setEarnedScore(score)
    const send = () => postJson('/api/answer', {
      gameId, questionId: question.id, choiceId: choice.id, elapsed, triedId: mushroomTriedId,
    })
    let result = await send()
    // Renvoi sans risque : le serveur ne garde que la première réponse
    if (result.status === 0 || result.status >= 500) result = await send()
    if (result.ok && result.data?.retry) {
      setChosenChoice(null)
      setMushroomTriedId(choice.id)
      return
    }
    if (!result.ok) {
      setChosenChoice(null)
      // 409 : la manche s'est fermée pendant l'envoi, la correction arrive
      if (result.status !== 409) alert('Réponse non enregistrée. Vérifie ta connexion et réessaie.')
      return
    }
    setEarnedScore(result.data.taken && action === 'bet' ? -500 : result.data.score)
    fetchLiveStandings()
  }

  return (
    <div
      className="h-[100dvh] flex flex-col items-stretch bg-slate-900 relative overflow-hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {/* Bandeau Avatar & Rang permanent en haut de la manette (Décision D21) */}
      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-950/90 border-b border-white/10 text-white flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {myIdentity.avatar ? (
            <div className="relative flex-shrink-0">
              <img
                src={myIdentity.avatar.imageUrl}
                alt={myIdentity.avatar.name}
                className="w-9 h-9 rounded-full object-cover border-2 border-rose-400"
              />
              <span className="absolute -bottom-1 -right-1 text-[10px] bg-slate-900 rounded-full w-4 h-4 flex items-center justify-center">
                {myIdentity.avatar.emoji}
              </span>
            </div>
          ) : (
            <div className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center text-base">
              🎮
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-black truncate">
              {myIdentity.displayName}
            </div>
            {myIdentity.characterName && (
              <div className="text-[10px] text-rose-300 truncate">
                {myIdentity.characterName}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {myRank && (
            <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-black">
              {myRank === 1
                ? '🥇 1er'
                : myRank === 2
                ? '🥈 2e'
                : myRank === 3
                ? '🥉 3e'
                : `#${myRank}`}
            </span>
          )}
          <span className="px-2.5 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-mono font-black">
            {myTotalScore} pts
          </span>
        </div>
      </div>

      <div className="text-center pt-3 px-4 flex-shrink-0">
        <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-white/10 text-rose-300 text-[11px] font-bold uppercase tracking-wider mb-1.5">
          {first ? '⚡ Première bonne réponse' : isBlindTest ? '🎵 Blind Test' : isQuizMix(themeId) ? question.reveal_artist + ' · Manche' : '🎬 Manche'} {question.order + 1}/
          {questionCount}
        </div>
        <h2 className="text-lg md:text-xl bg-white text-slate-900 font-black mx-auto p-3.5 rounded-2xl block shadow">
          {watching ? '👀 Regarde bien la télé !' : question.body}
        </h2>
      </div>

      {!isAnswerRevealed &&
        !chosenChoice &&
        (waiting ||
          action === 'bet' ||
          action === 'half' ||
          (blocked && (!hasShownChoices || locked)) ||
          shielded ||
          hourglass ||
          banana ||
          mushroom) && (
          <div className="flex flex-wrap justify-center gap-1.5 pt-2 px-3 flex-shrink-0">
            {waiting ? (
              <div className="rounded-xl bg-slate-800 border border-white/15 px-3 py-1 text-xs sm:text-sm font-bold text-slate-200">
                Synchronisation des jokers…
              </div>
            ) : (
              <>
                {shielded && (
                  <div
                    role="status"
                    className="rounded-xl bg-cyan-950/90 border border-cyan-400/80 px-3 py-1.5 text-xs sm:text-sm font-black text-cyan-100 shadow"
                  >
                    {incomingHits.length > 0
                      ? `🛡️ Bouclier réussi ! Renvoi à ${formatNames(incomingHits.map((h) => h.source.participant_id))}`
                      : '🛡️ Bouclier joué dans le vide ! Personne ne t’a visé.'}
                  </div>
                )}
                {blocked && (!hasShownChoices || blockLocked) && (
                  <div
                    role="status"
                    className="rounded-xl bg-rose-950/95 border border-rose-400/80 px-3 py-1.5 text-xs sm:text-sm font-black text-rose-100 shadow"
                  >
                    {reboundMs > 0
                      ? `🪃 ${formatNames(reflectedHits.filter((h) => h.kind === 'block').map((h) => h.target.participant_id))} a renvoyé ton coup · Boutons bloqués ${delay || blockMs / 1000} s`
                      : (() => {
                          const blockAttackers = Array.from(
                            new Set(
                              incomingHits
                                .filter((h) => h.kind === 'block')
                                .map((h) => h.source.participant_id),
                            ),
                          )
                          return `🚨 ${formatNames(blockAttackers)} ${blockAttackers.length > 1 ? 't’ont bloqué' : 't’a bloqué'} · ${delay || blockMs / 1000} s`
                        })()}
                  </div>
                )}
                {hourglass && (
                  <div
                    role="status"
                    className="rounded-xl bg-orange-950/95 border border-orange-400/80 px-3 py-1.5 text-xs sm:text-sm font-black text-orange-100 shadow"
                  >
                    {hourglassExpired
                      ? '⏱️ Temps du Sablier écoulé ! Boutons verrouillés'
                      : reboundHourglass
                        ? `🪃 ${formatNames(reflectedHits.filter((h) => h.kind === 'hourglass').map((h) => h.target.participant_id))} t’a renvoyé le Sablier · ${hourglassLeft ?? HOURGLASS_MS / 1000} s`
                        : `⏱️ Sablier de ${formatNames(incomingHits.filter((h) => h.kind === 'hourglass').map((h) => h.source.participant_id))} · ${hourglassLeft ?? HOURGLASS_MS / 1000} s pour répondre`}
                  </div>
                )}
                {banana && (
                  <div
                    role="status"
                    className="rounded-xl bg-yellow-950/95 border border-yellow-400/80 px-3 py-1.5 text-xs sm:text-sm font-black text-yellow-100 shadow"
                  >
                    {reboundBanana
                      ? `🪃 ${formatNames(reflectedHits.filter((h) => h.kind === 'banana').map((h) => h.target.participant_id))} t’a renvoyé la Banane · Boutons inversés !`
                      : `🍌 Peau de banane de ${formatNames(incomingHits.filter((h) => h.kind === 'banana').map((h) => h.source.participant_id))} · Boutons inversés !`}
                  </div>
                )}
                {mushroom && (
                  <div className="rounded-xl bg-emerald-950/90 border border-emerald-400/70 px-3 py-1.5 text-xs sm:text-sm font-bold text-emerald-100">
                    {mushroomTriedId
                      ? '🍄 Champi activé ! 2e chance (500 pts)'
                      : '🍄 Champi prêt · 2e chance (500 pts) si erreur'}
                  </div>
                )}
                {action === 'bet' && (
                  <div className="rounded-xl bg-amber-950/90 border border-amber-400/70 px-3 py-1.5 text-xs sm:text-sm font-bold text-amber-200">
                    ⚡ Pari ×1,5 · ×2 en 2 s · −500 si faux
                  </div>
                )}
                {action === 'half' && (
                  <div className="rounded-xl bg-violet-950/90 border border-violet-400/70 px-3 py-1.5 text-xs sm:text-sm font-bold text-violet-200">
                    ✂️ 50/50 actif
                  </div>
                )}
              </>
            )}
          </div>
        )}
      {!isAnswerRevealed && chosenChoice && (
        <div className="flex-grow flex flex-col justify-center items-center px-6 gap-4">
          {myIdentity.avatar && (
            <img
              src={myIdentity.avatar.imageUrl}
              alt={myIdentity.avatar.name}
              className="w-20 h-20 rounded-full object-cover border-4 border-rose-400 shadow-xl animate-pulse"
            />
          )}
          <div className="text-white text-lg font-bold text-center p-5 bg-slate-800/90 rounded-2xl border border-white/10 max-w-sm">
            ⏳ Réponse verrouillée pour{' '}
            <span className="text-rose-300">{myIdentity.displayName}</span> !
            <div className="text-xs text-slate-400 font-normal mt-1">
              Suspense jusqu&apos;à la révélation...
            </div>
          </div>
        </div>
      )}

      {!hasShownChoices && !isAnswerRevealed && (
        <div className="flex-grow min-h-0 text-white flex flex-col items-center justify-center">
          <div className="py-2">
            <CountdownCircleTimer
              key={`mobile_preview_${question.id}`}
              isPlaying={!hasShownChoices}
              duration={choiceRevealMs / 1000}
              size={130}
              strokeWidth={8}
              colors={['#f43f5e', '#6366f1', '#F7B801', '#ef4444']}
              trailColor={'transparent' as ColorFormat}
              colorsTime={[
                Math.round((choiceRevealMs / 1000) * 0.75),
                Math.round((choiceRevealMs / 1000) * 0.5),
                2,
                0,
              ]}
              onComplete={() => revealChoicesRef.current()}
            >
              {({ remainingTime }) => (
                <span className="text-3xl font-black">{remainingTime}</span>
              )}
            </CountdownCircleTimer>
          </div>
          <p className="mt-1 mb-2 text-slate-400 text-xs font-semibold animate-pulse">
            {watching ? 'La scène va disparaître, les questions arrivent après.' : '👀 Lisez la question... Préparez-vous !'}
          </p>
        </div>
      )}

      {hasShownChoices && !isAnswerRevealed && !chosenChoice && !waiting && (
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 pt-3 pb-6 flex flex-col">
          {/* Manette = question + réponses uniquement : ni image ni vidéo, quel que soit le téléphone (D31, D91) */}
          <div
            data-testid="quiz-choices-grid"
            className={`flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 ${decoy ? 'grid-rows-2 sm:grid-rows-1' : 'grid-rows-[repeat(4,minmax(76px,1fr))] sm:grid-rows-[repeat(2,minmax(100px,1fr))]'} gap-3 w-full max-w-2xl mx-auto max-h-[620px]`}
          >
            {displayedChoices.map((choice, index) => {
              if (decoy && !choice.is_correct && choice.id !== decoy.id) return null
              const isEliminatedByMushroom = mushroomTriedId === choice.id
              const colorIndex = banana ? (index + 2) % 4 : index
              return (
              <button
                key={choice.id}
                onClick={() => answer(choice)}
                disabled={chosenChoice !== null || isAnswerRevealed || locked || isEliminatedByMushroom}
                style={locked || isEliminatedByMushroom ? {opacity: 0.35} : undefined}
                className={`px-5 py-4 w-full h-full text-xl sm:text-2xl rounded-2xl text-white font-black flex items-center justify-center text-center shadow-lg active:scale-95 transition select-none touch-manipulation
              ${
                isEliminatedByMushroom
                  ? 'bg-slate-700 line-through'
                  : neutralChoices
                  ? 'bg-slate-700 border-2 border-white/30'
                  : colorIndex === 0
                  ? 'bg-red-500'
                  : colorIndex === 1
                  ? 'bg-blue-500'
                  : colorIndex === 2
                  ? 'bg-yellow-500'
                  : 'bg-green-500'
              }`}
              >
                <span className="leading-snug">{observing ? <ChoiceLabel body={choice.body} /> : choice.body}</span>
              </button>
              )
            })}
          </div>
        </div>
      )}

      {isAnswerRevealed && (
        <div className={`flex-grow overflow-y-auto flex flex-col items-center p-4 space-y-3 ${jokerQuestions || question.order + 1 === questionCount ? '[&>*]:shrink-0' : 'justify-center'}`}>
          {/* Résultat de la manche avec l'avatar du joueur */}
          <div className="flex items-center gap-3.5 bg-slate-800/90 border border-white/15 px-5 py-3.5 rounded-2xl shadow-xl w-full max-w-lg sm:max-w-xl">
            <div className="relative flex-shrink-0">
              {myIdentity.avatar ? (
                <img
                  src={myIdentity.avatar.imageUrl}
                  alt={myIdentity.avatar.name}
                  className={`w-16 h-16 rounded-full object-cover border-4 ${
                    chosenChoice?.is_correct
                      ? 'border-emerald-400'
                      : 'border-red-400'
                  }`}
                />
              ) : null}
              <div
                className={`text-white rounded-full w-7 h-7 flex items-center justify-center text-sm font-black shadow-lg ${
                  myIdentity.avatar ? 'absolute -bottom-1 -right-1' : ''
                } ${
                  chosenChoice?.is_correct ? 'bg-emerald-500' : 'bg-red-500'
                }`}
              >
                {chosenChoice?.is_correct ? '✓' : '✕'}
              </div>
            </div>
            <div className="text-left">
              <div className="text-xl font-black text-white">
                {first && earnedScore <= 0
                  ? action === 'bet' ? 'Pari perdu · −500 pts' : chosenChoice?.is_correct ? 'Bonne réponse, trop tard !' : 'Pas de point'
                  : chosenChoice?.is_correct
                  ? `Exact ! +${earnedScore} pts`
                  : earnedScore < 0 || (action === 'bet' && !chosenChoice)
                    ? 'Pari perdu · −500 pts'
                    : 'Dommage !'}
              </div>
              <div className="text-xs text-slate-300">
                {myRank
                  ? `Tu es actuellement #${myRank} avec ${myTotalScore} pts`
                  : `Score cumulé : ${myTotalScore} pts`}
              </div>
            </div>
          </div>

          {themeId === 'logic_mix' && question.reveal_title && (
            <p data-testid="logic-explanation" className="rounded-xl bg-violet-950 p-3 text-violet-100 font-semibold text-sm w-full max-w-lg sm:max-w-xl">
              {question.reveal_title}
            </p>
          )}

          {observing && question.reveal_title && (
            <p className="rounded-xl bg-amber-950 p-3 text-amber-100 font-semibold text-sm text-center w-full max-w-lg sm:max-w-xl">
              {question.reveal_title}
            </p>
          )}

          {question.order + 1 === questionCount && myRank && (
            <CelebrationControls gameId={gameId} player={playerId} rank={myRank} hasSecond={leaderboard.length > 1} />
          )}
          {next && first && nextHint && earnedScore > 0 && (
            <div className="w-full max-w-lg sm:max-w-xl rounded-xl border border-teal-300/40 bg-teal-950 p-3 text-center text-teal-100 font-bold">
              🎧 Indice pour la suite · {nextHint}
            </div>
          )}
          {next && (history?.[question.order] && !offline ? (
            canUseAnyJoker ? (
              <JokerHand first={first} gameId={gameId} players={players} history={history} theme={nextTheme(next, themeId)} id={playerId} questionId={question.id} />
            ) : (
              <div className="text-xs font-bold text-slate-300 bg-slate-800/80 px-4 py-2 rounded-xl border border-white/10">
                Prochaine manche : {nextTheme(next, themeId)} · Plus de jokers en réserve
              </div>
            )
          ) : <div className="text-white">Synchronisation des jokers…</div>)}

          {/* Révélation du morceau sur mobile en mode Blind Test */}
          {isBlindTest && (question.reveal_title || question.reveal_artist) && (
            <div className="flex items-center gap-3.5 bg-slate-800 border border-indigo-500/40 p-3.5 rounded-2xl w-full max-w-lg sm:max-w-xl">
              <div className="text-left min-w-0">
                <div className="text-[10px] uppercase text-indigo-400 font-bold">
                  🎵 Morceau mystère
                </div>
                <div className="text-white font-black text-sm truncate">
                  {question.reveal_title}
                </div>
                <div className="text-slate-300 text-xs truncate">
                  {question.reveal_artist}
                </div>
              </div>
            </div>
          )}

          {/* Top 9 provisoire en direct à chaque révélation (Décisions D21, D107) */}
          {leaderboard.length > 0 && (
            <div className="bg-slate-950/90 border border-white/10 rounded-2xl p-3.5 w-full max-w-lg sm:max-w-xl">
              <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300 text-center mb-2.5">
                🏆 Top 9 Provisoire
              </div>
              <div className="flex justify-center items-end gap-3">
                {[1, 0, 2].map((podiumIdx) => {
                  const row = leaderboard[podiumIdx]
                  if (!row) return null
                  const idInfo = getParticipantIdentity(row)
                  const isFirst = podiumIdx === 0
                  const medal =
                    podiumIdx === 0 ? '🥇' : podiumIdx === 1 ? '🥈' : '🥉'
                  return (
                    <div
                      key={row.participant_id}
                      className={`flex flex-col items-center flex-1 p-2 rounded-xl border ${
                        isFirst
                          ? 'bg-gradient-to-b from-amber-500/20 to-slate-900 border-amber-400/60 scale-105'
                          : 'bg-slate-900/80 border-white/10'
                      }`}
                    >
                      <div className="text-sm">{medal}</div>
                      {idInfo.avatar ? (
                        <img
                          src={idInfo.avatar.imageUrl}
                          alt={idInfo.avatar.name}
                          className={`${
                            isFirst ? 'w-12 h-12' : 'w-10 h-10'
                          } rounded-full object-cover border-2 ${
                            isFirst ? 'border-amber-400' : 'border-slate-500'
                          } my-1`}
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center my-1">
                          🎮
                        </div>
                      )}
                      <div className="text-[11px] font-black text-white truncate max-w-full">
                        {idInfo.displayName}
                      </div>
                      <div className="text-[10px] font-mono font-bold text-indigo-300">
                        {row.total_score} pts
                      </div>
                    </div>
                  )
                })}
              </div>
              {leaderboard.length > 3 && (
                <div className="mt-2.5 space-y-1">
                  {leaderboard.slice(3, 9).map((row, idx) => {
                    const idInfo = getParticipantIdentity(row)
                    const rank = idx + 4
                    const isMe = row.participant_id === playerId
                    return (
                      <div
                        key={row.participant_id}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl border ${
                          isMe
                            ? 'bg-indigo-500/20 border-indigo-400/50'
                            : 'bg-slate-900/80 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-black text-slate-400 w-5 text-center flex-shrink-0">
                            #{rank}
                          </span>
                          {idInfo.avatar ? (
                            <img
                              src={idInfo.avatar.imageUrl}
                              alt={idInfo.avatar.name}
                              className="w-6 h-6 rounded-full object-cover border border-slate-500 flex-shrink-0"
                            />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center text-[10px] flex-shrink-0">
                              🎮
                            </div>
                          )}
                          <span className="text-xs font-black text-white truncate">
                            {idInfo.displayName}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono font-bold text-indigo-300 flex-shrink-0">
                          {row.total_score} pts
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
