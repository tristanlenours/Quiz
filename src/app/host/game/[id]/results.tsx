import { generators, isQuizMix, isTemporary } from '@/quizMix/settings'
import { STUDIO_LOCKED } from '@/studioDb'
import { FunPodiumAndAnalysis } from '@/components/FunPodiumAndAnalysis'
import { useCeremony } from '@/components/Celebrations'
import { compareStandings } from '@/jokers'
import { resolveAvatarTheme } from '@/avatars'
import { getUniverseTheme } from '@/themes'
import {
  GameResult,
  Participant,
  QuizSet,
  supabase,
} from '@/types/types'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import Confetti from 'react-confetti'
import useWindowSize from 'react-use/lib/useWindowSize'

export default function Results({
  show,
  participants,
  quizSet,
  jokers,
  gameId,
}: {
  participants: Participant[]
  show: ReturnType<typeof useCeremony>
  quizSet: QuizSet
  jokers?: boolean
  gameId: string
}) {
  const [gameResults, setGameResults] = useState<GameResult[]>([])
  const [isMusicPlaying, setIsMusicPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const { width, height } = useWindowSize()
  const theme = getUniverseTheme(resolveAvatarTheme(quizSet))

  useEffect(() => {
    const getResults = async () => {
      const { data, error } = await supabase
        .from('quiz_game_results')
        .select()
        .eq('game_id', gameId)
        .order('total_score', { ascending: false })
      if (error) {
        return alert(error.message)
      }
      if (data) setGameResults(data.sort(compareStandings))
    }
    getResults()

    // Lancer la musique du final propre à l'univers du pack (D29)
    if (audioRef.current) {
      audioRef.current.volume = 0.6
      audioRef.current
        .play()
        .then(() => setIsMusicPlaying(true))
        .catch(() => setIsMusicPlaying(false))
    }
  }, [gameId])

  const toggleMusic = () => {
    if (!audioRef.current) return
    if (audioRef.current.paused) {
      audioRef.current.play().then(() => setIsMusicPlaying(true))
    } else {
      audioRef.current.pause()
      setIsMusicPlaying(false)
    }
  }

  const handleReplayGame = async () => {
    if (audioRef.current) {
      audioRef.current.pause()
    }
    if (jokers) {
      const response = await fetch('/api/jokers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId, action: 'replay' }),
      }).catch(() => null)
      if (!response?.ok) alert('Rejeu impossible. Utilisez le navigateur qui a lancé la partie.')
      return
    }
    // Suppression des réponses réservée au serveur (D136)
    const response = await fetch('/api/replay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gameId }),
    }).catch(() => null)
    if (response?.status === 401) {
      window.dispatchEvent(new Event(STUDIO_LOCKED))
    } else if (!response?.ok) {
      alert('Rejeu impossible. Vérifiez la connexion puis réessayez.')
    }
  }

  return (
    <div className={`min-h-screen bg-gradient-to-br ${theme.pageBg} text-white p-6 md:p-8 flex flex-col justify-between`}>
      {theme.podiumTrack && <audio
        ref={audioRef}
        src={theme.podiumTrack.url}
        loop
        preload="auto"
      />}

      <div className="text-center pt-2 space-y-2">
        <div className="flex justify-center items-center gap-3 flex-wrap">
          <span className="text-xs uppercase tracking-widest text-amber-300 font-bold px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30">
            🏆 GRAND PODIUM & CÉRÉMONIE DES AWARDS
          </span>
          {theme.podiumTrack && <button
            type="button"
            onClick={toggleMusic}
            className="text-xs font-bold px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 transition"
          >
            {isMusicPlaying
              ? `🔊 Final : ${theme.podiumTrack.title} (Pause)`
              : '🎵 Jouer la musique du Podium'}
          </button>}
        </div>
        <h1 className="text-3xl md:text-4xl font-black py-2.5 px-8 bg-white text-slate-900 inline-block rounded-2xl shadow-xl">
          {quizSet.name}
        </h1>
      </div>

      <div className="my-6">
        <FunPodiumAndAnalysis
          themeId={theme.id}
          show={show}
          gameId={gameId}
          gameResults={gameResults}
          participants={participants}
        />
      </div>

      <div className="text-center pb-4 flex justify-center gap-4">
        {isTemporary(theme.id) ? (
          <Link
            href={'/host/dashboard#' + (isQuizMix(theme.id) ? generators[theme.id].anchor : 'blind-test')}
            className="px-6 py-3 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 font-bold text-white"
          >
            {isQuizMix(theme.id) ? '↻' : '🎧'} Nouveau tirage
          </Link>
        ) : <button
          onClick={handleReplayGame}
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-rose-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 font-bold text-white shadow-lg transition"
        >
          🔄 Rejouer ce Pack
        </button>}
        <Link
          href="/host/dashboard"
          className="inline-block px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 font-bold text-white transition"
        >
          ← Retour au Studio Hôte
        </Link>
      </div>

      <Confetti width={width} height={height} recycle={true} />
    </div>
  )
}
