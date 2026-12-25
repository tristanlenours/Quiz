'use client'

import { getParticipantIdentity } from '@/avatars'
import { computeDuelSummary, DefiAnswerRow } from '@/defi'
import { getUniverseTheme } from '@/themes'
import { Participant, Question } from '@/types/types'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import Confetti from 'react-confetti'

export default function DefiResult({
  packName,
  themeId,
  participants,
  myParticipant,
  questions,
  answers,
  onRematch,
}: {
  packName: string
  themeId: string
  participants: Participant[]
  myParticipant: Participant
  questions: Question[]
  answers: DefiAnswerRow[]
  onRematch: () => Promise<void>
}) {
  const theme = getUniverseTheme(themeId)
  const [rematching, setRematching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showConfetti, setShowConfetti] = useState(false)

  const summary = computeDuelSummary(
    participants.map((p) => p.id),
    answers,
    questions.map((q) => q.id)
  )

  const isWinner = summary.winnerId === myParticipant.id
  const isTie = summary.winnerId === null

  useEffect(() => {
    if (!isWinner && !isTie) return
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!reduced) setShowConfetti(true)
  }, [isWinner, isTie])

  const participantById = new Map(participants.map((p) => [p.id, p]))

  const handleRematch = async () => {
    setRematching(true)
    setError(null)
    try {
      await onRematch()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de relancer la revanche.')
      setRematching(false)
    }
  }

  return (
    <main
      data-testid="defi-result-screen"
      className={`min-h-[100dvh] bg-gradient-to-br ${theme.pageBg} text-white px-4 py-6 flex flex-col items-center`}
      style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
    >
      {showConfetti && <Confetti recycle={false} numberOfPieces={180} />}

      <div className="w-full max-w-xl space-y-5">
        {/* Verdict personnalisé */}
        <div className="text-center space-y-2">
          <div className="text-5xl">
            {isTie ? '🤝' : isWinner ? '🏆' : '😤'}
          </div>
          <h1
            data-testid="defi-verdict"
            className="text-3xl sm:text-4xl font-black tracking-tight"
          >
            {isTie ? 'Égalité parfaite !' : isWinner ? 'Victoire !' : 'Défaite !'}
          </h1>
          <p className="text-sm text-slate-300">
            {packName}
            {!isTie && ` · Écart : ${summary.margin} pts`}
          </p>
        </div>

        {/* Face-à-face final */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {summary.players.map((stats, idx) => {
            const p = participantById.get(stats.participantId)
            if (!p) return null
            const id = getParticipantIdentity(p)
            const won = summary.winnerId === p.id
            const isMe = p.id === myParticipant.id
            return (
              <div
                key={p.id}
                className={`rounded-2xl p-4 border flex items-center gap-3.5 shadow-xl ${
                  won
                    ? 'bg-amber-500/20 border-amber-400/60'
                    : 'bg-slate-900/80 border-white/15'
                }`}
              >
                {id.avatar && (
                  <img
                    src={id.avatar.imageUrl}
                    alt={id.displayName}
                    className="w-16 h-16 rounded-full object-cover border-2 border-white/30 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {won && <span title="Vainqueur">👑</span>}
                    <span className="font-black text-lg truncate">{id.displayName}</span>
                    {isMe && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/15">
                        Toi
                      </span>
                    )}
                  </div>
                  <div className="text-2xl font-mono font-black text-amber-300">
                    {stats.totalScore} pts
                  </div>
                  <div className="text-xs text-slate-300">
                    {stats.correctCount}/{questions.length} bonnes réponses
                  </div>
                </div>
                <div className="text-2xl font-black text-white/30">#{idx + 1}</div>
              </div>
            )
          })}
        </div>

        {/* Détail manche par manche */}
        <div className="bg-slate-900/80 border border-white/15 rounded-2xl p-4 space-y-2.5">
          <div className="text-xs font-black uppercase tracking-wider text-slate-400">
            Détail manche par manche
          </div>
          <div className="space-y-1.5">
            {questions.map((q, idx) => {
              const p1 = summary.players[0]
              const p2 = summary.players[1]
              const s1 = p1?.byQuestion[q.id]?.score ?? 0
              const s2 = p2?.byQuestion[q.id]?.score ?? 0
              return (
                <div
                  key={q.id}
                  className="flex items-center justify-between gap-2 text-xs bg-white/5 rounded-xl px-3 py-2"
                >
                  <span className="font-bold text-slate-300 truncate flex-1">
                    M{idx + 1}. {q.body}
                  </span>
                  <div className="flex items-center gap-2 font-mono font-bold shrink-0">
                    <span className={s1 > 0 ? 'text-emerald-300' : 'text-slate-500'}>
                      {s1 > 0 ? `+${s1}` : '0'}
                    </span>
                    <span className="text-slate-600">/</span>
                    <span className={s2 > 0 ? 'text-sky-300' : 'text-slate-500'}>
                      {s2 > 0 ? `+${s2}` : '0'}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/40 text-red-200 text-sm text-center">
            {error}
          </div>
        )}

        {/* Actions finales */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={rematching}
            data-testid="defi-rematch-btn"
            onClick={handleRematch}
            className="flex-1 py-4 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 disabled:opacity-50 text-white font-black text-lg shadow-xl transition active:scale-95"
          >
            {rematching ? 'Relance…' : '⚔️ Revanche !'}
          </button>
          <Link
            href="/"
            className="py-4 px-6 rounded-2xl bg-white/10 hover:bg-white/20 text-center font-bold text-sm flex items-center justify-center transition"
          >
            🏠 Accueil
          </Link>
        </div>
      </div>
    </main>
  )
}
