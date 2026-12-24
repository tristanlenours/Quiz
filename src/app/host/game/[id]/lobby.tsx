import { studioDb } from '@/studioDb'
import { getParticipantIdentity } from '@/avatars'
import { BotControls } from '@/components/QuizBots'
import {
  DowningStreet23Door,
  DowningStreet23Plaque,
} from '@/components/DowningStreet23Decor'
import { ChristmasTree, Garland, Snowfall } from '@/components/GrooveDecor'
import { getUniverseTheme } from '@/themes'
import { Participant, supabase } from '@/types/types'
import { useQRCode } from 'next-qrcode'
import { useEffect, useRef, useState } from 'react'

export default function Lobby({
  jokers,
  training,
  participants,
  gameId,
  pinCode,
  quizName,
  themeId,
}: {
  participants: Participant[]
  jokers: boolean
  training: boolean
  gameId: string
  pinCode?: string
  quizName?: string
  themeId?: string | null
}) {
  const theme = getUniverseTheme(themeId)
  const isLoveActually = theme.id === 'love_actually'
  const isLaNoelle = theme.id === 'la_noelle'
  const isFestive = isLoveActually || isLaNoelle
  const LOBBY_PLAYLIST = theme.lobbyPlaylist
  const { Canvas } = useQRCode()
  const [joinUrl, setJoinUrl] = useState('')
  const [trackIndex, setTrackIndex] = useState(0)
  const [isMusicPlaying, setIsMusicPlaying] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    const origin =
      process.env.NEXT_PUBLIC_APP_URL ||
      (typeof window !== 'undefined' ? window.location.origin : '')
    setJoinUrl(`${origin}/game/${gameId}`)
  }, [gameId])

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {})
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {})
    }
  }

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = 0.45
    audio
      .play()
      .then(() => setIsMusicPlaying(true))
      .catch(() => setIsMusicPlaying(false))
  }, [trackIndex])

  const toggleMusic = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      audio.volume = 0.45
      audio
        .play()
        .then(() => setIsMusicPlaying(true))
        .catch(() => {})
    } else {
      audio.pause()
      setIsMusicPlaying(false)
    }
  }

  const onClickStartGame = async () => {
    if (audioRef.current) {
      audioRef.current.pause()
    }
    const { error } = await studioDb()
      .from('quiz_games')
      .update({ phase: 'quiz' })
      .eq('id', gameId)
    if (error) {
      return alert(error.message)
    }
  }

  return (
    <div
      className={`relative overflow-hidden flex flex-col justify-between min-h-screen text-white p-6 md:p-8 ${
        isLoveActually
          ? 'bg-gradient-to-b from-emerald-950 via-slate-950 to-rose-950'
          : `bg-gradient-to-br ${theme.pageBg}`
      }`}
    >
      {LOBBY_PLAYLIST.length > 0 && <audio
        ref={audioRef}
        src={LOBBY_PLAYLIST[trackIndex].url}
        onEnded={() => setTrackIndex((i) => (i + 1) % LOBBY_PLAYLIST.length)}
        preload="auto"
      />}

      {isFestive && <Snowfall flakes={36} />}
      {isFestive && (
        <Garland
          bulbs={30}
          lit
          className="shrink-0 z-10 -mx-6 md:-mx-8 -mt-6 md:-mt-8 mb-2"
        />
      )}

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 max-w-6xl w-full mx-auto">
        <div
          className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest border ${
            isFestive
              ? 'bg-rose-500/20 border-amber-400/40 text-amber-200'
              : 'bg-rose-500/20 border-rose-400/30 text-rose-300'
          }`}
        >
          {isLoveActually
            ? '📺 ÉCRAN HÔTE (TV) • 23 DOWNING STREET • LOVE ACTUALLY'
            : theme.hostLobbyBadge}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {LOBBY_PLAYLIST.length > 0 && <button
            type="button"
            onClick={toggleMusic}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold border transition ${
              isMusicPlaying
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-white/10 border-white/20 text-slate-300 hover:bg-white/20'
            }`}
          >
            {isMusicPlaying
              ? `🔊 Ambiance BO : ${LOBBY_PLAYLIST[trackIndex].title} (Pause)`
              : `🎵 Activer la musique d’ambiance ${theme.universe}`}
          </button>}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-slate-200 transition"
          >
            {isFullscreen ? '🗗 Quitter' : '⛶ Plein écran'}
          </button>
        </div>
      </div>

      {isLoveActually ? (
        <div className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-center gap-6 md:gap-10 my-2">
          <DowningStreet23Door className="hidden sm:block h-36 md:h-40 w-auto shrink-0 drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)]" />
          <div className="text-center flex-1 min-w-0">
            <DowningStreet23Plaque className="mb-2.5" />
            <h1 className="text-3xl md:text-5xl font-black tracking-tight drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
              {quizName || 'Prêts à jouer ?'}
            </h1>
            <p className="text-amber-100/90 text-sm md:text-base mt-1.5">
              Scannez le QR code sur votre téléphone et{' '}
              <strong className="text-white">{theme.hostLobbyIntro}</strong>{' '}
              avant qu&apos;on vous le pique !
            </p>
          </div>
          <ChristmasTree className="hidden sm:block h-36 md:h-40 w-auto shrink-0 drop-shadow-[0_12px_24px_rgba(0,0,0,0.55)]" />
        </div>
      ) : isLaNoelle ? (
        <div className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-center gap-6 md:gap-10 my-2">
          <ChristmasTree className="hidden sm:block h-32 md:h-36 w-auto shrink-0 drop-shadow-[0_12px_24px_rgba(0,0,0,0.55)]" />
          <div className="text-center flex-1 min-w-0">
            <h1 className="text-3xl md:text-5xl font-black tracking-tight drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
              {quizName || 'Prêts à jouer ?'}
            </h1>
            <p className="text-amber-100/90 text-sm md:text-base mt-1.5">
              Scannez le QR code sur votre téléphone et{' '}
              <strong className="text-white">{theme.hostLobbyIntro}</strong>{' '}
              avant qu&apos;on vous le pique !
            </p>
          </div>
          <ChristmasTree className="hidden sm:block h-32 md:h-36 w-auto shrink-0 drop-shadow-[0_12px_24px_rgba(0,0,0,0.55)]" />
        </div>
      ) : (
        <div className="relative z-10 text-center my-3">
          <h1 className="text-3xl md:text-5xl font-black tracking-tight">
            {quizName || 'Prêts à jouer ?'}
          </h1>
          <p className="text-slate-300 text-sm mt-1">
            Scannez le QR code sur votre téléphone et{' '}
            <strong>{theme.hostLobbyIntro}</strong> avant qu&apos;on vous le
            pique !
          </p>
        </div>
      )}

      <div
        className={`relative z-10 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch my-3 rounded-3xl p-6 md:p-8 shadow-2xl border ${
          isFestive
            ? 'bg-slate-900/85 backdrop-blur-sm border-amber-400/25'
            : 'bg-slate-900/90 border-white/15'
        }`}
      >
        <div className="lg:col-span-2 flex flex-col justify-between space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {pinCode && (
              <div
                className={`bg-slate-950 rounded-2xl px-6 py-3 text-center border ${
                  isFestive
                    ? 'border-amber-400/40 shadow-lg shadow-amber-950/30'
                    : 'border-rose-500/40'
                }`}
              >
                <div className="text-[10px] uppercase tracking-widest text-slate-400">
                  Code PIN de la partie
                </div>
                <div
                  className={`text-3xl md:text-4xl font-mono font-black tracking-widest ${
                    isFestive ? 'text-amber-300' : 'text-rose-400'
                  }`}
                >
                  {pinCode}
                </div>
              </div>
            )}

            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                Personnages en scène
              </span>
              <span className="px-3.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-sm border border-emerald-400/30">
                {participants.length} / {theme.avatars.length} joueurs
              </span>
            </div>
          </div>

          {(jokers || training) && <BotControls players={participants} gameId={gameId} jokers={jokers} />}
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 min-h-[210px] p-4 rounded-2xl border content-start max-h-[340px] overflow-y-auto ${
              isLoveActually
                ? 'bg-slate-950/70 border-amber-400/15'
                : 'bg-slate-950/60 border-white/10'
            }`}
          >
            {participants.length === 0 ? (
              <div className="col-span-full text-slate-400 text-sm m-auto text-center py-12">
                {theme.hostLobbyEmpty}
              </div>
            ) : (
              participants.map((participant) => {
                const idInfo = getParticipantIdentity(participant)
                return (
                  <div
                    className={`flex items-center gap-3 p-3 rounded-2xl text-white shadow-lg border ${
                      isLoveActually
                        ? 'bg-gradient-to-r from-slate-900 via-emerald-950/50 to-rose-950/60 border-amber-400/35'
                        : 'bg-gradient-to-r from-slate-900 via-slate-900 to-rose-950/60 border-rose-400/40'
                    }`}
                    key={participant.id}
                  >
                    {idInfo.avatar ? (
                      <div className="relative flex-shrink-0">
                        <img
                          src={idInfo.avatar.imageUrl}
                          alt={idInfo.avatar.name}
                          className={`w-14 h-14 rounded-full object-cover border-2 shadow-md ${
                            isLoveActually ? 'border-amber-400' : 'border-rose-400'
                          }`}
                        />
                        <span className="absolute -bottom-1 -right-1 text-xs bg-slate-900 rounded-full w-6 h-6 flex items-center justify-center border border-rose-400/50">
                          {idInfo.avatar.emoji}
                        </span>
                      </div>
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-slate-800 flex items-center justify-center text-2xl flex-shrink-0">
                        🎮
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-base font-black text-white truncate">
                        {idInfo.displayName}
                      </div>
                      {idInfo.characterName && (
                        <div className="text-xs font-bold text-rose-300 truncate">
                          {idInfo.characterName}
                        </div>
                      )}
                      {idInfo.avatar?.actor && (
                        <div className="text-[10px] text-slate-400 truncate">
                          {idInfo.avatar.actor}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              className={`flex-1 disabled:opacity-40 py-4 px-8 rounded-2xl font-black text-xl text-white shadow-lg transition ${
                isLoveActually
                  ? 'bg-gradient-to-r from-rose-600 via-amber-500 to-emerald-600 hover:from-rose-500 hover:to-emerald-500 shadow-rose-900/40'
                  : 'bg-gradient-to-r from-rose-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 shadow-rose-600/30'
              }`}
              onClick={onClickStartGame}
              disabled={participants.length === 0}
            >
              🎬 Action ! Démarrer la partie ({participants.length})
            </button>

            {joinUrl && (
              <a
                href={joinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center py-3 px-5 rounded-2xl bg-white/10 hover:bg-white/20 text-xs font-bold text-slate-200 transition"
              >
                📱 Ouvrir une Manette Test ↗
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center bg-white p-6 rounded-2xl text-slate-900 shadow-xl">
          {isLoveActually && (
            <div className="mb-2 px-3 py-1 rounded-full bg-emerald-950 text-amber-200 text-[11px] font-black uppercase tracking-wider">
              🚪 Sonnez au 23 Downing Street
            </div>
          )}
          {joinUrl && (
            <Canvas
              text={joinUrl}
              options={{
                errorCorrectionLevel: 'M',
                margin: 2,
                scale: 4,
                width: 280,
              }}
            />
          )}
          <div className="mt-3 text-xs font-mono text-slate-600 break-all text-center">
            {joinUrl}
          </div>
        </div>
      </div>

      <div className="relative z-10 text-center text-slate-300/80 text-xs">
        {theme.hostLobbyQuote}
      </div>
    </div>
  )
}
