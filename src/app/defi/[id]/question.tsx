'use client'

import { getParticipantIdentity } from '@/avatars'
import { shuffleChoicesForGame } from '@/choiceOrder'
import {
  DEFAULT_QUESTION_DURATION_SEC,
  getChoiceRevealMs,
  getExtractDurationSec,
  playsFullRound,
} from '@/constants'
import { DefiAnswerRow, roundOutcome } from '@/defi'
import { Choice, Participant, Question, getYouTubeEmbedUrl } from '@/types/types'
import { useExtractEnded } from '@/useExtractEnded'
import { MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ColorFormat, CountdownCircleTimer } from 'react-countdown-circle-timer'

const CHOICE_COLORS = ['bg-red-500', 'bg-blue-500', 'bg-yellow-500', 'bg-green-500']

/**
 * Une manche synchronisée du Mode Défi 1v1 (D150) :
 * - Diffuse elle-même image, vidéo YouTube (recadrée D48) et son dès la lecture (D81) ;
 * - Grille extensible mobile-first 100dvh (D94) ;
 * - Dès que les deux joueurs ont répondu (ou au chrono), la manche se révèle avec le face-à-face.
 */
export default function DefiQuestion({
  gameId,
  question,
  questionCount,
  themeId,
  isRevealed,
  isLast,
  me,
  opponent,
  myTotal,
  oppTotal,
  myAnswer,
  oppAnswer,
  audioRef,
  onAnswer,
  onTimeout,
  onNext,
}: {
  gameId: string
  question: Question
  questionCount: number
  themeId: string
  isRevealed: boolean
  isLast: boolean
  me: Participant
  opponent: Participant | null
  myTotal: number
  oppTotal: number
  myAnswer: DefiAnswerRow | null
  oppAnswer: DefiAnswerRow | null
  audioRef: MutableRefObject<HTMLAudioElement | null>
  onAnswer: (choiceId: string, elapsedMs: number) => Promise<void>
  onTimeout: () => Promise<void>
  onNext: () => Promise<void>
}) {
  const [stage, setStage] = useState<'reading' | 'answering'>('reading')
  const [pickedId, setPickedId] = useState<string | null>(myAnswer?.choice_id ?? null)
  const [sending, setSending] = useState(false)
  const [advancing, setAdvancing] = useState(false)
  const [audioBlocked, setAudioBlocked] = useState(false)
  const startedAtRef = useRef(0)
  const timeoutSentRef = useRef(false)
  const onTimeoutRef = useRef(onTimeout)
  onTimeoutRef.current = onTimeout

  const isBlindTest = question.question_type === 'blind_test'
  const orderedChoices = useMemo(
    () => shuffleChoicesForGame(question.choices, `${gameId}:${question.id}`),
    [question.choices, gameId, question.id]
  )
  const choiceRevealMs = getChoiceRevealMs(themeId)
  const durationSec = question.audio_duration_sec || DEFAULT_QUESTION_DURATION_SEC
  const durationMs = durationSec * 1000
  const extractDurationSec = getExtractDurationSec(themeId, durationSec)
  const waitsForFullRound = playsFullRound(themeId)

  const videoEmbedUrl = isBlindTest
    ? null
    : getYouTubeEmbedUrl(question.video_url, question.audio_start_sec || 0, extractDurationSec)
  const hasAudioTrack = Boolean(question.audio_url && !videoEmbedUrl)
  const showImage = !isBlindTest && Boolean(question.image_url)
  const isPlaying = !isRevealed
  const isVideoEnded = useExtractEnded(question.id, Boolean(videoEmbedUrl) && isPlaying, extractDurationSec)
  const showVideo = Boolean(videoEmbedUrl) && isPlaying && !isVideoEnded

  const effectivePickedId = myAnswer?.choice_id ?? pickedId
  const myIdentity = getParticipantIdentity(me)
  const oppIdentity = opponent ? getParticipantIdentity(opponent) : null

  const stopAudio = useCallback(() => {
    audioRef.current?.pause()
  }, [audioRef])

  // Stopper le son dès la révélation
  useEffect(() => {
    if (isRevealed) stopAudio()
  }, [isRevealed, stopAudio])

  // Lecture de 5 s (ou 10 s pour Lives / Scènes de films, D83) puis phase de réponse
  useEffect(() => {
    if (isRevealed) return
    stopAudio()
    const readingTimer = setTimeout(() => {
      startedAtRef.current = Date.now()
      setStage('answering')
    }, choiceRevealMs)
    return () => {
      clearTimeout(readingTimer)
      stopAudio()
    }
  }, [question.id, choiceRevealMs, isRevealed, stopAudio])

  // Fin du chrono : prévenir le serveur pour révéler la manche
  useEffect(() => {
    if (stage !== 'answering' || isRevealed) return
    const timer = setTimeout(() => {
      if (timeoutSentRef.current) return
      timeoutSentRef.current = true
      onTimeoutRef.current().catch(() => {
        timeoutSentRef.current = false
      })
    }, durationMs)
    return () => clearTimeout(timer)
  }, [stage, isRevealed, durationMs])

  // Son de la manche lancé dès l'affichage de la question (D81)
  useEffect(() => {
    if (!hasAudioTrack || !audioRef.current || !question.audio_url || isRevealed) return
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
  }, [hasAudioTrack, audioRef, question.audio_url, question.audio_start_sec, isBlindTest, isRevealed])

  const retryAudio = () => {
    audioRef.current
      ?.play()
      .then(() => setAudioBlocked(false))
      .catch(() => setAudioBlocked(true))
  }

  const handleChoose = async (choice: Choice) => {
    if (effectivePickedId || sending || isRevealed || stage !== 'answering') return
    const elapsed = Math.max(0, Date.now() - startedAtRef.current)
    setPickedId(choice.id)
    setSending(true)
    try {
      await onAnswer(choice.id, elapsed)
    } catch {
      setPickedId(null)
    } finally {
      setSending(false)
    }
  }

  const handleNext = async () => {
    if (advancing) return
    setAdvancing(true)
    try {
      await onNext()
    } catch {
      setAdvancing(false)
    }
  }

  const correctChoice = question.choices.find((c) => c.is_correct)
  const myChoice = question.choices.find((c) => c.id === effectivePickedId) ?? null
  const isAnswering = !isRevealed && stage === 'answering'
  const hasMedia =
    showVideo || showImage || (isPlaying && isBlindTest) || (isPlaying && hasAudioTrack && audioBlocked)

  const myRoundPts = myAnswer?.score ?? 0
  const oppRoundPts = oppAnswer?.score ?? 0
  const outcome = roundOutcome(myRoundPts, oppRoundPts)

  return (
    <div
      className="min-h-[100dvh] flex flex-col bg-slate-900 text-white"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {/* Bandeau supérieur : Manche + Chrono + Score 1v1 */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-1.5 bg-slate-950/90 border-b border-white/10 flex-shrink-0">
        <span className="text-xs font-bold uppercase tracking-wider text-amber-300 shrink-0">
          {isBlindTest ? '🎵' : '⚔️'} {question.order + 1}/{questionCount}
        </span>

        {isAnswering && (
          <div className="flex-shrink-0" aria-label="Temps restant">
            <CountdownCircleTimer
              key={`defi_answer_${question.id}`}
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

        <div className="flex items-center gap-1.5 text-[11px] font-mono font-black shrink-0">
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200">
            {myIdentity.displayName.slice(0, 8)} {myTotal}
          </span>
          <span className="text-slate-500">vs</span>
          <span className="px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/30 text-sky-200">
            {oppIdentity ? oppIdentity.displayName.slice(0, 8) : 'Adv'} {oppTotal}
          </span>
        </div>
      </div>

      {/* Intitulé de la question */}
      <div className="px-3.5 pt-2 flex-shrink-0">
        <h2 className="text-base sm:text-xl md:text-2xl bg-white text-slate-900 font-black px-3.5 py-2 sm:p-3.5 rounded-2xl shadow leading-snug">
          {question.body}
        </h2>
      </div>

      {/* Média : image, vidéo YouTube recadrée, vinyle Blind Test */}
      {hasMedia && (
        <div
          className={`flex-shrink-0 flex flex-col items-center justify-center px-3.5 ${
            isAnswering ? 'py-1.5 gap-1.5' : 'py-3 gap-3'
          }`}
        >
          {showVideo && (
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

      {/* Phase de lecture */}
      {!isRevealed && stage === 'reading' && (
        <div className="flex-1 flex flex-col items-center justify-center py-4 gap-2">
          <CountdownCircleTimer
            key={`defi_preview_${question.id}`}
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

      {/* Phase de réponse */}
      {isAnswering && (
        <div className="flex-1 min-h-0 flex flex-col px-3.5 pt-1 pb-4">
          {effectivePickedId && (
            <p
              data-testid="defi-waiting-opponent"
              className="text-center text-xs sm:text-sm font-bold text-amber-300 mb-2 flex-shrink-0 animate-pulse"
            >
              {waitsForFullRound
                ? '✅ Réponse enregistrée : profite de l’extrait jusqu’au bout 🎤'
                : `✅ Réponse envoyée ! En attente de ${oppIdentity?.displayName ?? 'ton adversaire'}…`}
            </p>
          )}
          <div
            data-testid="defi-choices-grid"
            className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 grid-rows-[repeat(4,minmax(68px,1fr))] sm:grid-rows-[repeat(2,minmax(100px,1fr))] gap-2 sm:gap-3 w-full max-w-3xl mx-auto max-h-[580px]"
          >
            {orderedChoices.map((choice, index) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => handleChoose(choice)}
                disabled={Boolean(effectivePickedId) || sending}
                className={`px-4 py-2.5 sm:py-3.5 w-full h-full text-lg sm:text-2xl rounded-2xl text-white font-black flex items-center justify-center text-center leading-snug shadow-lg active:scale-95 transition select-none touch-manipulation ${CHOICE_COLORS[index] ?? 'bg-slate-600'} ${
                  effectivePickedId
                    ? effectivePickedId === choice.id
                      ? 'ring-4 ring-white'
                      : 'opacity-40'
                    : ''
                }`}
              >
                <span>{choice.body}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Phase de révélation + face-à-face de la manche */}
      {isRevealed && (
        <div
          data-testid="defi-reveal-panel"
          className="flex-1 flex flex-col px-3.5 pt-2 pb-5 gap-3 w-full max-w-3xl mx-auto"
        >
          <div className="text-center">
            <div className="text-2xl font-black">
              {myRoundPts > 0
                ? `Exact ! +${myRoundPts} pts`
                : myChoice
                  ? 'Dommage !'
                  : 'Temps écoulé !'}
            </div>
            {myRoundPts === 0 && correctChoice && (
              <div className="text-sm text-slate-300 mt-0.5">
                La bonne réponse :{' '}
                <span className="font-black text-emerald-300">{correctChoice.body}</span>
              </div>
            )}
          </div>

          {/* Carte face-à-face de la manche */}
          <div className="bg-slate-800/90 border border-white/15 rounded-2xl p-3 space-y-2">
            <div className="text-center text-xs font-black uppercase tracking-wider text-amber-300">
              {outcome === 'win'
                ? `⚡ Tu prends cette manche (+${myRoundPts - oppRoundPts} pts)`
                : outcome === 'lose'
                  ? `😤 ${oppIdentity?.displayName ?? 'Ton adversaire'} prend cette manche`
                  : '🤝 Égalité sur cette manche'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  id: myIdentity,
                  pts: myRoundPts,
                  total: myTotal,
                  answered: Boolean(myAnswer?.choice_id),
                  highlight: 'border-emerald-400/40 bg-emerald-950/40',
                },
                ...(oppIdentity
                  ? [
                      {
                        id: oppIdentity,
                        pts: oppRoundPts,
                        total: oppTotal,
                        answered: Boolean(oppAnswer?.choice_id),
                        highlight: 'border-sky-400/40 bg-sky-950/40',
                      },
                    ]
                  : []),
              ].map((row, idx) => (
                <div
                  key={idx}
                  className={`flex items-center gap-2.5 p-2 rounded-xl border ${row.highlight}`}
                >
                  {row.id.avatar && (
                    <img
                      src={row.id.avatar.imageUrl}
                      alt={row.id.displayName}
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-black truncate">{row.id.displayName}</div>
                    <div className="text-xs font-bold">
                      {row.pts > 0 ? (
                        <span className="text-emerald-300">✅ +{row.pts}</span>
                      ) : row.answered ? (
                        <span className="text-rose-300">❌ 0 pt</span>
                      ) : (
                        <span className="text-slate-400">⏱️ 0 pt</span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-slate-300">Total : {row.total}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Révélation Blind Test ou explication (Défi logique) */}
          {isBlindTest && (question.reveal_title || question.reveal_artist) && (
            <div className="flex items-center gap-3.5 bg-slate-800 border border-indigo-500/40 p-3 rounded-2xl">
              {question.reveal_cover_url && (
                <img
                  src={question.reveal_cover_url}
                  alt={question.reveal_title || 'Pochette'}
                  className="w-14 h-14 rounded-xl object-cover"
                />
              )}
              <div className="min-w-0">
                <div className="text-[10px] uppercase text-indigo-400 font-bold">🎵 Morceau mystère</div>
                <div className="font-black text-sm truncate">{question.reveal_title}</div>
                <div className="text-slate-300 text-xs truncate">{question.reveal_artist}</div>
              </div>
            </div>
          )}

          {!isBlindTest && question.reveal_title && (
            <div className="bg-violet-950/60 border border-violet-400/30 p-3 rounded-2xl text-xs sm:text-sm text-violet-100">
              <span className="font-black text-violet-300">💡 Explication : </span>
              {question.reveal_title}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {orderedChoices.map((choice, index) => (
              <div
                key={choice.id}
                className={`px-4 py-2.5 rounded-xl font-bold text-sm flex justify-between items-center gap-2 ${
                  CHOICE_COLORS[index] ?? 'bg-slate-600'
                } ${choice.is_correct ? '' : 'opacity-40'} ${
                  effectivePickedId === choice.id ? 'ring-4 ring-white' : ''
                }`}
              >
                <span>{choice.body}</span>
                <span>{choice.is_correct ? '✅' : '✖'}</span>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={advancing}
            data-testid="defi-next-btn"
            onClick={handleNext}
            className="mt-auto w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 disabled:opacity-50 font-black text-lg shadow-xl active:scale-95 transition"
          >
            {advancing
              ? 'Chargement…'
              : isLast
                ? '🏆 Voir le résultat du défi'
                : 'Manche suivante →'}
          </button>
        </div>
      )}
    </div>
  )
}
