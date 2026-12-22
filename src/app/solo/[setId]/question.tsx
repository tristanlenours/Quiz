'use client'

import { shuffleChoicesForGame } from '@/choiceOrder'
import {
  DEFAULT_QUESTION_DURATION_SEC,
  getChoiceRevealMs,
  getExtractDurationSec,
  playsFullRound,
} from '@/constants'
import { computeAnswerScore } from '@/scoring'
import { Choice, Question, getYouTubeEmbedUrl } from '@/types/types'
import { useExtractEnded } from '@/useExtractEnded'
import { MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ColorFormat, CountdownCircleTimer } from 'react-countdown-circle-timer'

type Stage = 'reading' | 'answering' | 'revealed'

const CHOICE_COLORS = ['bg-red-500', 'bg-blue-500', 'bg-yellow-500', 'bg-green-500']

/**
 * Une manche de l'Écran Solo (D62) : même cadencement que le live (5 s de lecture,
 * chrono = durée de l'extrait, barème 1000 → 500), mais l'écran diffuse lui-même
 * image, extrait YouTube et son, puisqu'il n'y a pas de TV. Comme sur la TV, son et
 * vidéo partent dès l'affichage de la question (D81).
 */
export default function SoloQuestion({
  question,
  questionCount,
  totalScore,
  audioRef,
  isLast,
  onAnswer,
  onNext,
  themeId,
}: {
  question: Question
  questionCount: number
  totalScore: number
  audioRef: MutableRefObject<HTMLAudioElement | null>
  isLast: boolean
  onAnswer: (choice: Choice | null, score: number, elapsedMs: number) => void
  onNext: () => void
  themeId?: string | null
}) {
  const [stage, setStage] = useState<Stage>('reading')
  const [chosen, setChosen] = useState<Choice | null>(null)
  const [earned, setEarned] = useState(0)
  const [audioBlocked, setAudioBlocked] = useState(false)
  const startedAtRef = useRef(0)
  const stageRef = useRef<Stage>('reading')
  // Rappel du parent gardé en ref : un nouveau rendu du parent ne doit pas relancer le chrono
  const onAnswerRef = useRef(onAnswer)
  onAnswerRef.current = onAnswer

  const isBlindTest = question.question_type === 'blind_test'
  const orderedChoices = useMemo(
    () => shuffleChoicesForGame(question.choices, question.id),
    [question.choices, question.id]
  )
  const choiceRevealMs = getChoiceRevealMs(themeId)
  const durationSec = question.audio_duration_sec || DEFAULT_QUESTION_DURATION_SEC
  const durationMs = durationSec * 1000
  const extractDurationSec = getExtractDurationSec(themeId, durationSec)
  // Quiz Lives (D84) : la réponse est verrouillée, la manche et le live vont au bout du chrono
  const waitsForFullRound = playsFullRound(themeId)
  const lockedRef = useRef<{ choice: Choice; score: number; elapsed: number } | null>(null)
  const [locked, setLocked] = useState<Choice | null>(null)
  const videoEmbedUrl = isBlindTest
    ? null
    : getYouTubeEmbedUrl(question.video_url, question.audio_start_sec || 0, extractDurationSec)
  const hasAudioTrack = Boolean(question.audio_url && !videoEmbedUrl)
  const showImage = !isBlindTest && Boolean(question.image_url)
  const isPlaying = stage !== 'revealed'
  // Extrait vidéo retiré une fois terminé, avant la fin du chrono (D81)
  const isVideoEnded = useExtractEnded(question.id, Boolean(videoEmbedUrl) && isPlaying, extractDurationSec)
  const showVideo = Boolean(videoEmbedUrl) && isPlaying && !isVideoEnded

  const stopAudio = useCallback(() => {
    audioRef.current?.pause()
  }, [audioRef])

  const reveal = useCallback(
    (choice: Choice | null, preset?: { score: number; elapsed: number } | null) => {
      if (stageRef.current !== 'answering') return
      const elapsed = preset?.elapsed ?? Date.now() - startedAtRef.current
      stageRef.current = 'revealed'
      const score =
        preset?.score ??
        (choice
          ? computeAnswerScore(choice.is_correct, elapsed, durationMs)
          : 0)
      setChosen(choice)
      setEarned(score)
      setStage('revealed')
      stopAudio()
      onAnswerRef.current(choice, score, elapsed)
    },
    [durationMs, stopAudio]
  )

  const choose = (choice: Choice) => {
    if (!waitsForFullRound) return reveal(choice)
    if (lockedRef.current || stageRef.current !== 'answering') return
    const elapsed = Date.now() - startedAtRef.current
    const score = computeAnswerScore(choice.is_correct, elapsed, durationMs)
    lockedRef.current = { choice, score, elapsed }
    setLocked(choice)
  }

  // Lecture de 5 s (10 s pour le quiz Lives, D83), puis choix et chrono (timers en setTimeout : D11)
  useEffect(() => {
    stopAudio()
    const readingTimer = setTimeout(() => {
      stageRef.current = 'answering'
      startedAtRef.current = Date.now()
      setStage('answering')
    }, choiceRevealMs)
    return () => {
      clearTimeout(readingTimer)
      stopAudio()
    }
  }, [question.id, stopAudio, choiceRevealMs])

  // Chrono écoulé sans réponse
  useEffect(() => {
    if (stage !== 'answering') return
    const timeUp = setTimeout(
      () => reveal(lockedRef.current?.choice ?? null, lockedRef.current),
      durationMs
    )
    return () => clearTimeout(timeUp)
  }, [stage, durationMs, reveal])

  // Son de la manche (Blind Test ou quiz sonorisé), lu sur cet écran dès l'affichage de la
  // question, sans attendre la fin de la lecture (D81). La manche est remontée à chaque question.
  useEffect(() => {
    if (!hasAudioTrack || !audioRef.current || !question.audio_url) return
    const audio = audioRef.current
    if (audio.getAttribute('src') !== question.audio_url) audio.src = question.audio_url
    audio.volume = isBlindTest ? 1.0 : 0.65
    const start = () => {
      audio.currentTime = question.audio_start_sec || 0
      audio
        .play()
        .then(() => setAudioBlocked(false))
        .catch(() => setAudioBlocked(true))
    }
    if (audio.readyState >= 1) start()
    else audio.addEventListener('loadedmetadata', start, { once: true })
    return () => audio.removeEventListener('loadedmetadata', start)
  }, [hasAudioTrack, audioRef, question.audio_url, question.audio_start_sec, isBlindTest])

  const retryAudio = () => {
    audioRef.current
      ?.play()
      .then(() => setAudioBlocked(false))
      .catch(() => setAudioBlocked(true))
  }

  const correctChoice = question.choices.find((c) => c.is_correct)
  const isAnswering = stage === 'answering'
  const hasMedia =
    showVideo || showImage || (isPlaying && isBlindTest) || (isPlaying && hasAudioTrack && audioBlocked)

  return (
    <div
      className="min-h-[100dvh] flex flex-col bg-slate-900 text-white"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="flex items-center justify-between gap-2 px-3.5 py-1.5 bg-slate-950/90 border-b border-white/10 flex-shrink-0">
        <span className="text-xs font-bold uppercase tracking-wider text-rose-300">
          {isBlindTest ? '🎵 Blind Test' : '🎬 Manche'} {question.order + 1}/{questionCount}
        </span>
        {isAnswering && (
          <div className="flex-shrink-0" aria-label="Temps restant">
            <CountdownCircleTimer
              key={`solo_answer_${question.id}`}
              isPlaying
              duration={durationSec}
              size={38}
              strokeWidth={4}
              colors={['#f43f5e', '#6366f1', '#F7B801', '#ef4444']}
              colorsTime={[Math.round(durationSec * 0.6), Math.round(durationSec * 0.3), 3, 0]}
            >
              {({ remainingTime }) => <span className="text-sm font-black">{remainingTime}</span>}
            </CountdownCircleTimer>
          </div>
        )}
        <span className="px-2.5 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-mono font-black">
          {totalScore} pts
        </span>
      </div>

      <div className="px-3.5 pt-2 flex-shrink-0">
        <h2 className="text-base sm:text-xl md:text-2xl bg-white text-slate-900 font-black px-3.5 py-2 sm:p-3.5 rounded-2xl shadow leading-snug">
          {question.body}
        </h2>
      </div>

      {/* Média : image, vidéo et son dès la lecture, comme sur la TV en live (D81) */}
      {hasMedia && (
        <div
          className={`flex-shrink-0 flex flex-col items-center justify-center px-3.5 ${
            isAnswering ? 'py-1.5 gap-1.5' : 'py-3 gap-3'
          }`}
        >
          {showVideo && (
            // Zoom recadré : le titre incrusté par YouTube peut donner la réponse (D48)
            <div
              className={`w-full aspect-video rounded-2xl overflow-hidden shadow-lg bg-black transition-all duration-200 ${
                isAnswering
                  ? 'max-w-[min(48rem,calc(22dvh*16/9))] sm:max-w-[min(48rem,calc(28dvh*16/9))]'
                  : 'max-w-3xl'
              }`}
            >
              <iframe
                key={question.id}
                src={videoEmbedUrl!}
                title="Extrait vidéo"
                allow="autoplay; encrypted-media; picture-in-picture"
                className="w-full h-full border-0 scale-[1.35]"
              />
            </div>
          )}
          {showImage && !showVideo && (
            <img
              src={question.image_url!}
              alt="Illustration question"
              className={`max-w-full rounded-2xl shadow-lg object-contain transition-all duration-200 ${
                isAnswering ? 'max-h-[15dvh] sm:max-h-[24dvh]' : 'max-h-[36dvh]'
              }`}
            />
          )}
          {isPlaying && isBlindTest && (
            <div
              className={`rounded-full border-slate-700 bg-gradient-to-tr from-rose-900 via-slate-950 to-indigo-900 flex items-center justify-center shadow-2xl transition-all duration-200 ${
                isAnswering ? 'w-14 h-14 border-4' : 'w-28 h-28 border-8'
              } ${audioBlocked ? '' : 'animate-spin'}`}
              style={{ animationDuration: '4s' }}
            >
              <div
                className={`rounded-full bg-rose-500 flex items-center justify-center ${
                  isAnswering ? 'w-6 h-6 text-sm' : 'w-10 h-10 text-xl'
                }`}
              >
                🎵
              </div>
            </div>
          )}
          {isPlaying && hasAudioTrack && audioBlocked && (
            <button
              type="button"
              onClick={retryAudio}
              className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-bold"
            >
              ▶️ Lancer le son
            </button>
          )}
          {showVideo && !isAnswering && (
            <p className="text-[11px] text-slate-400">Si la vidéo ne démarre pas, touche-la.</p>
          )}
        </div>
      )}

      {stage === 'reading' && (
        <div className="flex-1 flex flex-col items-center justify-center py-4 gap-2">
          <CountdownCircleTimer
            key={`solo_preview_${question.id}`}
            isPlaying
            duration={choiceRevealMs / 1000}
            size={110}
            strokeWidth={8}
            colors={['#f43f5e', '#6366f1', '#F7B801', '#ef4444']}
            trailColor={'transparent' as ColorFormat}
            colorsTime={[4, 3, 2, 0]}
          >
            {({ remainingTime }) => <span className="text-3xl font-black">{remainingTime}</span>}
          </CountdownCircleTimer>
          <p className="text-slate-400 text-xs font-semibold animate-pulse">
            {isBlindTest ? '🎧 Écoute bien...' : '👀 Lis bien la question...'}
          </p>
        </div>
      )}

      {isAnswering && (
        <div className="flex-1 min-h-0 flex flex-col px-3.5 pt-1 pb-4">
          {locked && (
            <p className="text-center text-sm font-bold text-slate-300 mb-2 flex-shrink-0">
              Réponse enregistrée : profite du live jusqu’au bout 🎤
            </p>
          )}
          {/* Grille extensible mobile-first, alignée sur la Manette live (D91, D94) */}
          <div
            data-testid="solo-choices-grid"
            className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 grid-rows-[repeat(4,minmax(68px,1fr))] sm:grid-rows-[repeat(2,minmax(100px,1fr))] gap-2 sm:gap-3 w-full max-w-3xl mx-auto max-h-[580px]"
          >
            {orderedChoices.map((choice, index) => (
              <button
                key={choice.id}
                onClick={() => choose(choice)}
                disabled={Boolean(locked)}
                className={`px-4 py-2.5 sm:py-3.5 w-full h-full text-lg sm:text-2xl rounded-2xl text-white font-black flex items-center justify-center text-center leading-snug shadow-lg active:scale-95 transition select-none touch-manipulation ${CHOICE_COLORS[index] ?? 'bg-slate-600'} ${
                  locked ? (locked.id === choice.id ? 'ring-4 ring-white' : 'opacity-40') : ''
                }`}
              >
                <span>{choice.body}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {stage === 'revealed' && (
        <div className="flex-1 flex flex-col px-3.5 pt-2 pb-5 gap-3 w-full max-w-3xl mx-auto">
          <div className="text-center">
            <div className="text-2xl font-black">
              {chosen?.is_correct ? `Exact ! +${earned} pts` : chosen ? 'Dommage !' : 'Temps écoulé !'}
            </div>
            {!chosen?.is_correct && correctChoice && (
              <div className="text-sm text-slate-300 mt-0.5">
                La bonne réponse : <span className="font-black text-emerald-300">{correctChoice.body}</span>
              </div>
            )}
          </div>

          {isBlindTest && (question.reveal_title || question.reveal_artist) && (
            <div className="flex items-center gap-3.5 bg-slate-800 border border-indigo-500/40 p-3 rounded-2xl">
              {question.reveal_cover_url && (
                <img
                  src={question.reveal_cover_url}
                  alt={question.reveal_title || 'Pochette'}
                  className="w-16 h-16 rounded-xl object-cover"
                />
              )}
              <div className="min-w-0">
                <div className="text-[10px] uppercase text-indigo-400 font-bold">🎵 Morceau mystère</div>
                <div className="font-black text-sm truncate">{question.reveal_title}</div>
                <div className="text-slate-300 text-xs truncate">{question.reveal_artist}</div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {orderedChoices.map((choice, index) => (
              <div
                key={choice.id}
                data-testid={`solo-choice-tile-${index}`}
                className={`px-4 py-3 rounded-xl font-bold flex justify-between items-center gap-2 ${
                  CHOICE_COLORS[index] ?? 'bg-slate-600'
                } ${choice.is_correct ? '' : 'opacity-40'} ${
                  chosen?.id === choice.id ? 'ring-4 ring-white' : ''
                }`}
              >
                <span>{choice.body}</span>
                <span>{choice.is_correct ? '✅' : '✖'}</span>
              </div>
            ))}
          </div>

          <button
            onClick={onNext}
            className="mt-auto w-full py-4 rounded-2xl bg-gradient-to-r from-rose-600 to-indigo-600 font-black text-lg shadow-xl active:scale-95 transition"
          >
            {isLast ? '🏆 Voir mon score' : 'Manche suivante →'}
          </button>
        </div>
      )}
    </div>
  )
}
