import { isQuizMix } from '@/quizMix/settings'
import { SceneReveal, SceneShow } from '@/observation/Stage'
import { ChoiceLabel, isColorQuestion } from '@/observation/ChoiceLabel'
import { studioDb } from '@/studioDb'
import { JokerTV } from '@/components/JokerBar'
import { QuizBots } from '@/components/QuizBots'
import { Movement } from '@/components/Celebrations'
import { botProfile } from '@/bots'
import { closeJokers, nextTheme, sealAnswers, useJokers } from '@/useJokers'
import { compareStandings, effects, hasAnyJokerAvailable } from '@/jokers'
import { shuffleChoicesForGame } from '@/choiceOrder'
import { getParticipantIdentity } from '@/avatars'
import { getUniverseTheme } from '@/themes'
import {
  DEFAULT_QUESTION_DURATION_SEC,
  getChoiceRevealMs,
  getExtractDurationSec,
  playsFullRound,
  sceneLeadMs,
} from '@/constants'
import {
  Answer,
  GameResult,
  Participant,
  Question,
  getYouTubeEmbedUrl,
  supabase,
} from '@/types/types'
import { useExtractEnded } from '@/useExtractEnded'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CountdownCircleTimer } from 'react-countdown-circle-timer'

export default function Quiz({
  first = false,
  question,
  jokerQuestions,
  questionCount,
  gameId,
  participants,
  isAnswerRevealedProp = false,
  themeId,
}: {
  first?: boolean
  question: Question
  jokerQuestions?: Question[]
  questionCount: number
  gameId: string
  participants: Participant[]
  isAnswerRevealedProp?: boolean
  themeId?: string | null
}) {
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(isAnswerRevealedProp)
  const [closing, setClosing] = useState(false)
  const next = jokerQuestions?.[question.order + 1]
  const { history, offline } = useJokers(isAnswerRevealed && next ? jokerQuestions : undefined, question.order, isAnswerRevealed, participants.map(p => p.id))
  const prevRoundHistory = useJokers(jokerQuestions && question.order > 0 ? jokerQuestions : undefined, question.order, false, participants.map(p => p.id))
  const anyJokerLeft = Boolean(
    next &&
      history &&
      (hasAnyJokerAvailable(history, participants.map((p) => p.id), questionCount, first) ||
        history[question.order]?.some((p) => Boolean(p.text_answer)))
  )
  const [hasShownChoices, setHasShownChoices] = useState(isAnswerRevealedProp)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [isAudioPlaying, setIsAudioPlaying] = useState(false)
  const [liveStandings, setLiveStandings] = useState<GameResult[]>([])
  const [earned, setEarned] = useState<Map<string, number>>()

  // Verrous synchrones pour éviter toute race condition (Décision D24)
  const hasRevealedRef = useRef(isAnswerRevealedProp)
  const hasShownChoicesRef = useRef(isAnswerRevealedProp)
  const isTransitioningRef = useRef(false)
  const isMountedRef = useRef(true)
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])
  const currentQuestionIdRef = useRef(question.id)
  const participantsRef = useRef(participants)
  participantsRef.current = participants

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const orderedChoices = useMemo(
    () => shuffleChoicesForGame(question.choices, `${gameId}:${question.id}`),
    [question.choices, gameId, question.id]
  )
  const isBlindTest = question.question_type === 'blind_test'
  // Œil de lynx (D149) : la scène occupe toute la TV, puis disparaît avant la question.
  // Déjà vue sur cet onglet : une TV rechargée ne la rejoue pas, elle donnerait la réponse.
  const observing = themeId === 'observe_mix'
  const seenKey = `quiz_scene_${gameId}_${question.id}`
  const [sceneRef] = useState(() => {
    try { if (observing && sessionStorage.getItem(seenKey)) return null } catch { /* stockage bloqué */ }
    return question.reveal_cover_url
  })
  const choiceRevealMs = getChoiceRevealMs(themeId, sceneRef)
  const neutralChoices = observing && isColorQuestion(question.choices)
  const sceneMs = observing ? sceneLeadMs(sceneRef) : 0
  const [sceneOver, setSceneOver] = useState(isAnswerRevealedProp || !sceneMs)
  useEffect(() => {
    if (!sceneMs) return
    const timer = setTimeout(() => {
      setSceneOver(true)
      try { sessionStorage.setItem(seenKey, '1') } catch { /* stockage bloqué */ }
    }, sceneMs)
    return () => clearTimeout(timer)
  }, [sceneMs, seenKey])
  const watching = !sceneOver && !isAnswerRevealed
  const answerDurationSec =
    question.audio_duration_sec || DEFAULT_QUESTION_DURATION_SEC
  const extractDurationSec = getExtractDurationSec(themeId, answerDurationSec)
  // Quiz Lives (D84) : pas de révélation anticipée quand tout le monde a répondu
  const waitsForFullRound = playsFullRound(themeId)
  const videoEmbedUrl = isBlindTest
    ? null
    : getYouTubeEmbedUrl(
        question.video_url,
        question.audio_start_sec || 0,
        extractDurationSec
      )
  const hasAudioTrack = Boolean(question.audio_url && !videoEmbedUrl)
  // Zone image / vidéo agrandie : elle occupe toute la hauteur disponible (Décision D20)
  const hasMedia = !isBlindTest && Boolean(videoEmbedUrl || question.image_url)

  const fetchStandings = useCallback(async () => {
    const { data } = await supabase
      .from('quiz_game_results')
      .select()
      .eq('game_id', gameId)
      .order('total_score', { ascending: false })

    if (data) {
      data.sort(compareStandings)
      setLiveStandings(data)
      const { data: scores } = await supabase.from('quiz_answers').select('participant_id,score')
        .eq('question_id', question.id).in('participant_id', data.map(r => r.participant_id!))
      if (scores) setEarned(new Map(scores.map(a => [a.participant_id, a.score])))
    }
  }, [gameId, question.id])

  // Synchronisation avec la prop parent au cas où (ex: event realtime reçu au niveau HostGamePage)
  useEffect(() => {
    if (isAnswerRevealedProp && !isAnswerRevealed) {
      hasRevealedRef.current = true
      hasShownChoicesRef.current = true
      setIsAnswerRevealed(true)
      setHasShownChoices(true)
      fetchStandings()
    }
  }, [isAnswerRevealedProp, isAnswerRevealed, fetchStandings])

  const onTimeUp = useCallback(async () => {
    if (hasRevealedRef.current || isTransitioningRef.current) return
    hasRevealedRef.current = true
    hasShownChoicesRef.current = true
    setHasShownChoices(true)
    if (jokerQuestions || first) {
      try {
        await sealAnswers(gameId, question.id)
        if (first) {
          // Relire après scellement pour inclure une arrivée au moment du chrono.
          const { data } = await supabase.from('quiz_answers').select()
            .eq('question_id', question.id).in('participant_id', participantsRef.current.map(p => p.id))
          if (data) setAnswers(data.filter(a => a.choice_id))
        }
      } catch {
        hasRevealedRef.current = false
        alert('Connexion interrompue. Réessayez de révéler la réponse.')
        return
      }
    }
    setIsAnswerRevealed(true)

    if (audioRef.current) {
      audioRef.current.pause()
      setIsAudioPlaying(false)
    }

    const targetQuestionId = currentQuestionIdRef.current
    // Réessayer jusqu'à l'enregistrement : sinon les manettes restent bloquées (D136).
    // Le filtre sur la manche empêche un essai tardif de révéler la suivante.
    while (isMountedRef.current && currentQuestionIdRef.current === targetQuestionId) {
      const { error } = await studioDb()
        .from('quiz_games')
        .update({
          is_answer_revealed: true,
        })
        .eq('id', gameId)
        .eq('current_question_sequence', question.order)
      if (!error) break
      await new Promise((resolve) => setTimeout(resolve, 1500))
    }

    if (currentQuestionIdRef.current === targetQuestionId) {
      fetchStandings()
    }
  }, [gameId, fetchStandings, jokerQuestions, question.id, question.order, first])

  const getNextQuestion = async () => {
    if (isTransitioningRef.current) return
    isTransitioningRef.current = true
    hasRevealedRef.current = true

    if (audioRef.current) {
      audioRef.current.pause()
      setIsAudioPlaying(false)
    }

    if (jokerQuestions && next && anyJokerLeft) {
      setClosing(true)
      try {
        await closeJokers(gameId, question.id)
      } catch {
        isTransitioningRef.current = false
        alert('Impossible de clôturer les jokers. Réessayez.')
        return
      } finally {
        setClosing(false)
      }
    }
    const nextSeq = question.order + 1
    const isFinished = nextSeq >= questionCount
    const updateData = isFinished
      ? { phase: 'result', is_answer_revealed: true }
      : {
          current_question_sequence: nextSeq,
          is_answer_revealed: false,
        }

    const { error } = await studioDb()
      .from('quiz_games')
      .update(updateData)
      .eq('id', gameId)

    if (error) {
      isTransitioningRef.current = false
      alert(error.message)
      return
    }

    // Sécurité anti-blocage : réactiver après 2.5 secondes si toujours présent
    setTimeout(() => {
      isTransitioningRef.current = false
    }, 2500)
  }

  const fetchAnswers = useCallback(async () => {
    const targetQuestionId = question.id
    if (
      currentQuestionIdRef.current !== targetQuestionId ||
      isTransitioningRef.current
    ) {
      return
    }

    const currentParticipantIds = participantsRef.current.map((p) => p.id)
    if (currentParticipantIds.length === 0) {
      setAnswers([])
      return
    }

    // IMPORTANT (Décision D24) : Filtrer strictement par les participants de la partie en cours (`gameId`)
    const { data } = await supabase
      .from('quiz_answers')
      .select()
      .eq('question_id', targetQuestionId)
      .in('participant_id', currentParticipantIds)

    if (
      !data ||
      currentQuestionIdRef.current !== targetQuestionId ||
      isTransitioningRef.current
    ) {
      return
    }

    // Dédupliquer par participant_id
    const uniqueParticipantAnswers = new Map<string, Answer>()
    for (const ans of data) {
      if (!ans.choice_id) continue
      uniqueParticipantAnswers.set(ans.participant_id, ans)
    }
    const validAnswers = Array.from(uniqueParticipantAnswers.values())
    if (first && hasRevealedRef.current) return
    setAnswers(validAnswers)

    // Si tous les participants ont répondu, révéler automatiquement et immédiatement
    if (
      !waitsForFullRound &&
      !hasRevealedRef.current &&
      currentParticipantIds.length > 0 &&
      (validAnswers.length >= currentParticipantIds.length ||
        (first && validAnswers.some(a => a.score > 0)))
    ) {
      onTimeUp()
    }
  }, [question.id, onTimeUp, waitsForFullRound, first])

  useEffect(() => {
    currentQuestionIdRef.current = question.id
    hasRevealedRef.current = isAnswerRevealedProp
    hasShownChoicesRef.current = isAnswerRevealedProp
    isTransitioningRef.current = false

    setIsAnswerRevealed(isAnswerRevealedProp)
    setAnswers([])
    setIsAudioPlaying(false)

    if (isAnswerRevealedProp) {
      setHasShownChoices(true)
      fetchStandings()
      if (first) {
        supabase.from('quiz_answers').select().eq('question_id', question.id)
          .then(({ data }) => { if (data) setAnswers(data.filter(a => a.choice_id)) })
      }
      return
    }

    setHasShownChoices(false)

    const syncChannel = supabase.channel(`quiz_sync_${gameId}`)
    syncChannel.subscribe()

    const triggerShowChoices = () => {
      if (
        currentQuestionIdRef.current === question.id &&
        !hasShownChoicesRef.current
      ) {
        hasShownChoicesRef.current = true
        setHasShownChoices(true)
        fetchAnswers()
        syncChannel.send({
          type: 'broadcast',
          event: 'show_choices',
          payload: { questionId: question.id },
        })
      }
    }

    const revealTimer = setTimeout(() => {
      triggerShowChoices()
    }, choiceRevealMs)

    const channel = supabase
      .channel(`host_answers_${gameId}_${question.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'quiz_answers',
          filter: `question_id=eq.${question.id}`,
        },
        () => {
          fetchAnswers()
        }
      )
      .subscribe()

    const pollInterval = setInterval(() => {
      if (!hasRevealedRef.current && !isTransitioningRef.current) {
        fetchAnswers()
      }
    }, 1500)

    fetchAnswers()

    return () => {
      clearTimeout(revealTimer)
      clearInterval(pollInterval)
      supabase.removeChannel(channel)
      supabase.removeChannel(syncChannel)
    }
  }, [gameId, question.id])

  // Son de la manche lu sur l'Écran Hôte dès l'affichage de la question, sans attendre
  // la fin du décompte de lecture (Blind Test ET Quiz sonorisé — Décisions D08, D23, D81)
  useEffect(() => {
    if (isAnswerRevealedProp || !hasAudioTrack || !audioRef.current) return
    const audio = audioRef.current
    audio.volume = isBlindTest ? 1.0 : 0.65
    const start = () => {
      audio.currentTime = question.audio_start_sec || 0
      audio
        .play()
        .then(() => setIsAudioPlaying(true))
        .catch((err) => {
          console.warn('Autoplay audio bloqué par le navigateur :', err)
          setIsAudioPlaying(false)
        })
    }
    if (audio.readyState >= 1) start()
    else audio.addEventListener('loadedmetadata', start, { once: true })
    return () => audio.removeEventListener('loadedmetadata', start)
    // Une seule fois par manche : l'apparition des choix ne relance pas le son
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id, hasAudioTrack])

  // Extrait vidéo lancé dès l'affichage de la question, retiré une fois terminé (D81)
  const isVideoEnded = useExtractEnded(
    question.id,
    Boolean(videoEmbedUrl) && !isAnswerRevealed,
    extractDurationSec
  )

  const toggleAudio = () => {
    if (!audioRef.current) return
    if (audioRef.current.paused) {
      audioRef.current.play().then(() => setIsAudioPlaying(true))
    } else {
      audioRef.current.pause()
      setIsAudioPlaying(false)
    }
  }

  const participantById = new Map(participants.map((p) => [p.id, p]))
  const winner = first && participants.find(p => answers.some(a => a.score > 0 && a.participant_id === p.id))

  return (
    <div className="h-screen flex flex-col items-stretch bg-slate-900 relative overflow-hidden">
      {watching && <SceneShow question={question} />}
      {hasAudioTrack && question.audio_url && (
        <audio
          ref={audioRef}
          src={question.audio_url}
          onEnded={() => setIsAudioPlaying(false)}
          preload="auto"
        />
      )}

      <div className="absolute right-6 top-6 z-20 flex items-center gap-3">
        {participants.some(botProfile) && <QuizBots
          jokers={Boolean(jokerQuestions)}
          gameId={gameId} players={participants} question={question} choices={orderedChoices}
          duration={answerDurationSec * 1000} first={first} total={questionCount}
          shown={hasShownChoices} revealed={isAnswerRevealed}
          previous={prevRoundHistory.history?.[question.order - 1]}
          history={anyJokerLeft ? history : undefined}
          stopped={() => hasRevealedRef.current || isTransitioningRef.current}
        />}
        {hasAudioTrack && (
          <button
            type="button"
            onClick={toggleAudio}
            className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl transition"
          >
            {isAudioPlaying ? '🔊 Son actif (Pause)' : '▶️ Relancer la musique'}
          </button>
        )}
        {!isAnswerRevealed && (
          <button
            className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
            onClick={onTimeUp}
          >
            ⏭️ Révéler maintenant
          </button>
        )}
        {isAnswerRevealed && (
          <button
            className="px-6 py-3 bg-gradient-to-r from-rose-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 text-white font-bold rounded-xl shadow-lg transition cursor-pointer active:scale-95"
            disabled={closing || Boolean(next && (!history || offline))}
            onClick={getNextQuestion}
          >
            {questionCount === question.order + 1
              ? '🏆 Voir le Podium Final'
              : closing ? 'Clôture en cours…' : next && anyJokerLeft ? 'Clore les jokers →' : 'Manche suivante →'}
          </button>
        )}
      </div>

      <div className="text-center pt-6 px-6">
        <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-white/10 text-rose-300 text-xs font-bold uppercase tracking-widest mb-2">
          {first
            ? '⚡ Première bonne réponse • 1 000 pts de base'
            : isBlindTest
            ? '🎵 Blind Test Musical'
            : videoEmbedUrl
            ? '🎬 Extrait Vidéo Culte'
            : hasAudioTrack
            ? '🎶 Question Quiz & Bande-Son'
            : isQuizMix(themeId) ? question.reveal_artist : '❓ Question Quiz'}
        </div>
        <h2 className="text-2xl md:text-4xl bg-white text-slate-900 font-black mx-auto max-w-4xl p-4 md:p-5 rounded-2xl shadow-xl block">
          {isAnswerRevealed && themeId === 'logic_mix' && question.reveal_title
            ? <span className="block text-xl md:text-2xl text-indigo-900" data-testid="logic-explanation">{question.reveal_title}</span>
            : watching ? '👀' : question.body}
        </h2>
      </div>

      <div className="flex-grow min-h-0 text-white px-8 flex flex-col justify-center">
        {/* Lecture puis réponse dans un même bloc : la zone média reste montée quand les choix
            arrivent, l'extrait vidéo et le son continuent sans redémarrer (D81) */}
        {!isAnswerRevealed && (
          <div
            className={`flex items-center w-full mx-auto ${
              hasShownChoices ? 'justify-between gap-6' : 'flex-col justify-center gap-5'
            } ${hasShownChoices && !hasMedia ? 'max-w-5xl' : 'flex-grow min-h-0 py-4'}`}
          >
            {hasShownChoices && (
              <div className="text-5xl font-black">
                <CountdownCircleTimer
                  key={question.id}
                  onComplete={() => {
                    onTimeUp()
                  }}
                  isPlaying
                  duration={answerDurationSec}
                  colors={['#f43f5e', '#6366f1', '#F7B801', '#ef4444']}
                  colorsTime={[
                    Math.round(answerDurationSec * 0.6),
                    Math.round(answerDurationSec * 0.3),
                    3,
                    0,
                  ]}
                >
                  {({ remainingTime }) => remainingTime}
                </CountdownCircleTimer>
              </div>
            )}

            {/* Zone centrale : image, extrait vidéo ou vinyle Blind Test, dès l'affichage de la question (D17, D81) */}
            {(hasMedia || isBlindTest || hasShownChoices) && (
              <div
                className={`flex flex-col items-center justify-center flex-grow min-h-0 ${
                  hasShownChoices ? 'mx-6 h-full' : 'self-stretch'
                }`}
              >
                {observing ? (
                  <div aria-hidden className="text-[18vh] leading-none">🤔</div>
                ) : isBlindTest ? (
                  <div className="flex flex-col items-center gap-4">
                    <div
                      onClick={toggleAudio}
                      className={`cursor-pointer w-36 h-36 rounded-full border-8 border-slate-700 bg-gradient-to-tr from-rose-900 via-slate-950 to-indigo-900 flex items-center justify-center shadow-2xl ${
                        isAudioPlaying ? 'animate-spin' : ''
                      }`}
                      style={{ animationDuration: '4s' }}
                      title="Cliquer pour lecture/pause"
                    >
                      <div className="w-12 h-12 rounded-full bg-rose-500 flex items-center justify-center text-2xl">
                        🎵
                      </div>
                    </div>
                    <button
                      onClick={toggleAudio}
                      className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold"
                    >
                      {isAudioPlaying
                        ? '🔊 Lecture en cours (Pause)'
                        : '▶️ Relancer le son'}
                    </button>
                  </div>
                ) : videoEmbedUrl && !isVideoEnded ? (
                  // Extrait vidéo YouTube lu sur l'Écran Hôte dès la question (Décisions D19, D81)
                  // Zoom recadré : le titre de la vidéo incrusté par YouTube peut donner la réponse (D48)
                  <div className="h-full max-w-full aspect-video rounded-2xl shadow-lg overflow-hidden">
                    <iframe
                      key={question.id}
                      src={videoEmbedUrl}
                      title="Extrait vidéo"
                      allow="autoplay; encrypted-media; picture-in-picture"
                      className="w-full h-full border-0 scale-[1.35]"
                    />
                  </div>
                ) : question.image_url ? (
                  <img
                    src={question.image_url}
                    alt="Illustration question"
                    className="min-h-0 max-h-full max-w-full rounded-2xl shadow-lg object-contain"
                  />
                ) : (
                  videoEmbedUrl && (
                    // Extrait terminé avant le chrono : pas de suggestions YouTube à l'écran (D81)
                    <div className="px-8 py-6 rounded-2xl bg-slate-800/80 border border-white/10 text-2xl font-bold text-slate-200">
                      🎬 Fin de l&apos;extrait : à vous de jouer !
                    </div>
                  )
                )}
              </div>
            )}

            {!hasShownChoices && (
              <div className="flex items-center gap-4 bg-slate-800/80 border border-white/10 px-6 py-3 rounded-2xl shadow-xl">
                <CountdownCircleTimer
                  key={`host_preview_${question.id}`}
                  isPlaying={!hasShownChoices}
                  duration={choiceRevealMs / 1000}
                  size={64}
                  strokeWidth={6}
                  colors={['#f43f5e', '#6366f1', '#F7B801', '#ef4444']}
                  trailColor={'transparent' as any}
                  colorsTime={[
                    Math.round((choiceRevealMs / 1000) * 0.75),
                    Math.round((choiceRevealMs / 1000) * 0.5),
                    2,
                    0,
                  ]}
                  onComplete={() => {
                    hasShownChoicesRef.current = true
                    setHasShownChoices(true)
                  }}
                >
                  {({ remainingTime }) => (
                    <span className="text-2xl font-black text-white">
                      {remainingTime}
                    </span>
                  )}
                </CountdownCircleTimer>
                <div className="text-xl text-slate-200 font-bold">
                  {isBlindTest
                    ? '🎧 Écoutez bien... Les choix arrivent !'
                    : '👀 Lisez bien la question... Les choix arrivent !'}
                </div>
              </div>
            )}

            {hasShownChoices && (
              <div className="text-center bg-slate-800/80 px-8 py-5 rounded-2xl border border-white/10">
                <div className="text-6xl font-black pb-1 text-rose-400">
                  {answers.length}
                  <span className="text-2xl text-slate-400">
                    /{participants.length}
                  </span>
                </div>
                <div className="text-lg uppercase tracking-wider text-slate-300 font-semibold">
                  Réponses
                </div>
              </div>
            )}
          </div>
        )}

        {isAnswerRevealed && (
          <div className="flex flex-col lg:flex-row items-center justify-center gap-8 max-w-6xl w-full mx-auto">
            {/* Carte de révélation Blind Test (Décision D04) */}
            {isBlindTest &&
              (question.reveal_title || question.reveal_artist) && (
                <div className="flex items-center gap-5 bg-slate-800/90 border border-rose-500/40 p-5 rounded-2xl shadow-2xl max-w-md">
                  {question.reveal_cover_url ? (
                    <img
                      src={question.reveal_cover_url}
                      alt={question.reveal_title || 'Pochette'}
                      className="w-24 h-24 rounded-xl object-cover shadow-md"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-xl bg-rose-600/30 flex items-center justify-center text-4xl">
                      💿
                    </div>
                  )}
                  <div>
                    <div className="text-xs uppercase tracking-widest text-rose-400 font-bold mb-1">
                      Révélation Musicale
                    </div>
                    {first && <div className="text-amber-300 font-bold">
                      {winner ? getParticipantIdentity(winner).displayName + ' remporte la manche !' : 'Aucun point'}
                    </div>}
                    <div className="text-2xl font-black text-white leading-tight">
                      {question.reveal_title}
                    </div>
                    {question.reveal_artist && (
                      <div className="text-lg text-slate-300 font-semibold mt-1">
                        {question.reveal_artist}
                      </div>
                    )}
                  </div>
                </div>
              )}

            {observing && <SceneReveal question={question} />}

            {/* Histogramme des réponses, remplacé par la scène dans Œil de lynx */}
            {!observing && <div className="flex justify-center">
              {orderedChoices.map((choice, index) => (
                <div
                  key={choice.id}
                  className="mx-2 h-40 w-16 md:w-20 flex flex-col items-stretch justify-end"
                >
                  <div className="flex-grow relative">
                    <div
                      style={{
                        height: `${
                          (answers.filter(
                            (answer) => answer.choice_id === choice.id
                          ).length *
                            100) /
                          (answers.length || 1)
                        }%`,
                      }}
                      className={`absolute bottom-0 left-0 right-0 mb-1 rounded-t transition-all ${
                        index === 0
                          ? 'bg-red-500'
                          : index === 1
                          ? 'bg-blue-500'
                          : index === 2
                          ? 'bg-yellow-500'
                          : 'bg-green-500'
                      }`}
                    ></div>
                  </div>
                  <div
                    data-testid={`host-choice-count-${index}`}
                    className={`mt-1 text-white text-lg font-bold text-center py-1.5 rounded-b ${
                      index === 0
                        ? 'bg-red-500'
                        : index === 1
                        ? 'bg-blue-500'
                        : index === 2
                        ? 'bg-yellow-500'
                        : 'bg-green-500'
                    }`}
                  >
                    {
                      answers.filter((answer) => answer.choice_id === choice.id)
                        .length
                    }
                  </div>
                </div>
              ))}
            </div>}

            {/* Classement Top 9 provisoire en direct sur l'Écran Hôte (Décisions D21, D107) */}
            {liveStandings.length > 0 && (
              <div
                className={`bg-slate-950/90 border border-white/15 rounded-2xl p-3.5 shadow-xl ${
                  liveStandings.length > 5
                    ? 'min-w-[500px] max-w-xl'
                    : 'min-w-[300px]'
                }`}
              >
                <div className="text-xs font-bold uppercase tracking-widest text-amber-300 text-center mb-2.5">
                  🏆 Top 9 Provisoire
                </div>
                {earned && <Movement first={question.order === 0} rows={liveStandings.map(r => ({
                  id: r.participant_id!, name: getParticipantIdentity(r).displayName,
                  score: r.total_score ?? 0, earned: earned.get(r.participant_id!) ?? 0,
                }))} />}
                {question.order + 1 === questionCount && <p className="text-center text-teal-200 text-sm mb-2">
                  Choisissez votre célébration sur vos téléphones !
                </p>}
                <div
                  className={
                    liveStandings.length > 5
                      ? 'grid grid-flow-col grid-rows-5 grid-cols-2 gap-1.5'
                      : 'space-y-1.5'
                  }
                >
                  {liveStandings.slice(0, 9).map((row, idx) => {
                    const pRow = row.participant_id
                      ? participantById.get(row.participant_id)
                      : null
                    const idInfo = getParticipantIdentity({
                      nickname: row.nickname ?? pRow?.nickname,
                      avatar_id:
                        (row as any).avatar_id ?? (pRow as any)?.avatar_id,
                    })
                    return (
                      <div
                        key={row.participant_id}
                        className="flex items-center justify-between gap-2.5 bg-slate-900/90 border border-white/10 px-2.5 py-1.5 rounded-xl min-w-0"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-6 text-center flex-shrink-0 ${
                              idx < 3
                                ? 'text-lg'
                                : 'text-xs font-black text-slate-400'
                            }`}
                          >
                            {idx === 0
                              ? '🥇'
                              : idx === 1
                              ? '🥈'
                              : idx === 2
                              ? '🥉'
                              : `#${idx + 1}`}
                          </span>
                          {idInfo.avatar ? (
                            <img
                              src={idInfo.avatar.imageUrl}
                              alt={idInfo.avatar.name}
                              className="w-8 h-8 rounded-full object-cover border border-rose-400 flex-shrink-0"
                            />
                          ) : null}
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white truncate">
                              {idInfo.displayName}
                            </div>
                            {idInfo.characterName && (
                              <div className="text-[10px] text-rose-300 truncate">
                                {idInfo.characterName}
                              </div>
                            )}
                          </div>
                        </div>
                        <span className="text-sm font-mono font-black text-indigo-400 flex-shrink-0">
                          {row.total_score} pts
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Affichage non-cliquable des choix sur l'écran Hôte (TV) — Décision D13 */}
      {hasShownChoices && (
        <div className="flex justify-between flex-wrap p-4">
          {orderedChoices.map((choice, index) => (
            <div
              key={choice.id}
              className={`${hasMedia ? 'w-1/4' : 'w-1/2'} p-1.5`}
            >
              <div
                data-testid={`host-choice-tile-${index}`}
                className={`px-6 ${
                  hasMedia ? 'py-4 text-xl' : 'py-5 text-2xl'
                } w-full h-full rounded-xl font-bold text-white flex justify-between items-center shadow-lg
                ${
                  neutralChoices
                    ? 'bg-slate-700'
                    : index === 0
                    ? 'bg-red-500'
                    : index === 1
                    ? 'bg-blue-500'
                    : index === 2
                    ? 'bg-yellow-500'
                    : 'bg-green-500'
                }
                ${isAnswerRevealed && !choice.is_correct ? 'opacity-40' : ''}
               `}
              >
                <div>{observing ? <ChoiceLabel body={choice.body} /> : choice.body}</div>
                {isAnswerRevealed && (
                  <div className={observing ? 'flex items-center gap-4' : undefined}>
                    {observing && <span data-testid={`host-choice-count-${index}`}>{answers.filter((a) => a.choice_id === choice.id).length} 🙋</span>}
                    {choice.is_correct ? (
                      <span className="text-3xl">✅</span>
                    ) : (
                      <span className="text-2xl opacity-75">✖</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {isAnswerRevealed && next && (!history || offline || anyJokerLeft) ? (
        history && !offline ? <JokerTV first={first} total={questionCount} players={participants.map(p => ({id: p.id, nickname: getParticipantIdentity(p).displayName}))} history={history} theme={nextTheme(next, themeId)} />
        : <div className="text-center text-white py-3">Synchronisation des jokers…</div>
      ) : <div className="flex justify-between text-white py-3 px-6 items-center bg-slate-950 border-t border-white/10">
        <div className="text-xl font-bold">
          Manche {question.order + 1} / {questionCount}
        </div>
        <div className="text-sm text-slate-400">
          {isBlindTest
            ? '🎵 Mode Blind Test'
            : getUniverseTheme(themeId).quizModeLabel}
        </div>
      </div>}
    </div>
  )
}
