'use client'

import {
  getParticipantIdentity,
  getThemeAvatars,
} from '@/avatars'
import { DEFI_MAX_PLAYERS } from '@/defi'
import { postJson } from '@/playerClient'
import {
  cleanPlayerName,
  PLAYER_NAME_MAX_LENGTH,
  readSavedPlayerName,
  savePlayerName,
} from '@/playerName'
import { getUniverseTheme } from '@/themes'
import { Participant } from '@/types/types'
import { FormEvent, useEffect, useState } from 'react'

export default function DefiLobby({
  gameId,
  packName,
  questionCount,
  themeId,
  participants,
  myParticipant,
  onJoined,
  onStart,
  unlockAudio,
}: {
  gameId: string
  packName: string
  questionCount: number
  themeId: string
  participants: Participant[]
  myParticipant: Participant | null
  onJoined: (p: Participant) => void
  onStart: () => Promise<void>
  unlockAudio: () => void
}) {
  const theme = getUniverseTheme(themeId)
  const avatars = getThemeAvatars(themeId)

  const [nickname, setNickname] = useState('')
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>('')
  const [editing, setEditing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [canShare, setCanShare] = useState(false)

  useEffect(() => {
    setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function')
  }, [])

  useEffect(() => {
    if (myParticipant) {
      const id = getParticipantIdentity(myParticipant)
      setNickname(id.hasCustomName ? id.displayName : readSavedPlayerName())
      if (id.avatarId) setSelectedAvatarId(id.avatarId)
    } else {
      setNickname((prev) => prev || readSavedPlayerName())
    }
  }, [myParticipant])

  const takenByOther = new Set(
    participants
      .filter((p) => !myParticipant || p.id !== myParticipant.id)
      .map((p) => getParticipantIdentity(p).avatarId)
      .filter(Boolean) as string[]
  )

  // Sélectionner par défaut le premier avatar libre
  useEffect(() => {
    if (selectedAvatarId && !takenByOther.has(selectedAvatarId)) return
    const firstFree = avatars.find((a) => !takenByOther.has(a.id))
    if (firstFree) setSelectedAvatarId(firstFree.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatars.length, participants.length])

  const inviteUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/defi/${gameId}` : `/defi/${gameId}`

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      window.prompt('Copie ce lien d’invitation (1 seule place) :', inviteUrl)
    }
  }

  const shareLink = async () => {
    try {
      await navigator.share({
        title: `Défi 1v1 : ${packName}`,
        text: `Je te défie en 1v1 sur « ${packName} » ! Ouvre ce lien sur ton téléphone :`,
        url: inviteUrl,
      })
    } catch {
      // Partage annulé par l'utilisateur
    }
  }

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault()
    const cleaned = cleanPlayerName(nickname)
    if (!cleaned) {
      setError('Entre ton prénom pour entrer dans le défi.')
      return
    }
    if (!selectedAvatarId) {
      setError('Choisis un personnage.')
      return
    }
    unlockAudio()
    setSubmitting(true)
    setError(null)
    try {
      savePlayerName(cleaned)
      const res = await postJson('/api/defi', {
        action: 'join',
        gameId,
        nickname: cleaned,
        avatarId: selectedAvatarId,
      })
      if (!res.ok || !res.data?.participant) {
        throw new Error(res.data?.error || 'Inscription impossible, réessaie.')
      }
      onJoined(res.data.participant as Participant)
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inscription impossible, réessaie.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleStart = async () => {
    unlockAudio()
    setStarting(true)
    setError(null)
    try {
      await onStart()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Démarrage impossible, réessaie.')
      setStarting(false)
    }
  }

  const slot1 = participants[0] ?? null
  const slot2 = participants[1] ?? null
  const isReady = participants.length >= DEFI_MAX_PLAYERS
  const showForm = !myParticipant || editing

  return (
    <main
      className={`min-h-[100dvh] bg-gradient-to-br ${theme.pageBg} text-white px-4 py-5 flex flex-col items-center`}
      style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
    >
      <div className="w-full max-w-xl space-y-5">
        {/* En-tête Défi */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-black uppercase tracking-wider">
            <span>⚔️ Défi 1v1</span>
            <span>·</span>
            <span>Sans TV</span>
            <span>·</span>
            <span>Sans Jokers</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{packName}</h1>
          <p className="text-xs sm:text-sm text-slate-300">
            {questionCount} {questionCount > 1 ? 'manches' : 'manche'} · Hors classement
          </p>
        </div>

        {/* Face-à-face 2 places */}
        <div
          data-testid="defi-versus-bar"
          className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3 bg-slate-900/80 border border-white/15 rounded-2xl p-3.5 shadow-xl"
        >
          {[slot1, slot2].map((slot, idx) => {
            const id = slot ? getParticipantIdentity(slot) : null
            const isMe = Boolean(slot && myParticipant && slot.id === myParticipant.id)
            return (
              <div
                key={idx}
                className={`flex flex-col items-center text-center gap-1.5 p-2 rounded-xl ${
                  slot ? 'bg-white/5 border border-white/10' : 'border border-dashed border-white/20'
                }`}
              >
                {id?.avatar ? (
                  <img
                    src={id.avatar.imageUrl}
                    alt={id.displayName}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-amber-400/70 shadow-md"
                  />
                ) : (
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-slate-800/80 border border-white/10 flex items-center justify-center text-2xl animate-pulse">
                    {idx === 0 ? '👤' : '❓'}
                  </div>
                )}
                <div className="font-black text-sm sm:text-base truncate max-w-full">
                  {id ? id.displayName : idx === 0 ? 'Challenger 1' : 'Adversaire'}
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    slot
                      ? isMe
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-sky-500/25 text-sky-200'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {slot ? (isMe ? 'Toi · Prêt' : 'Prêt') : 'En attente…'}
                </span>
              </div>
            )
          }).reduce<React.ReactNode[]>((acc, el, i) => {
            if (i === 1) {
              acc.push(
                <div
                  key="vs"
                  className="text-xl sm:text-2xl font-black text-amber-400 px-1 select-none"
                >
                  VS
                </div>
              )
            }
            acc.push(el)
            return acc
          }, [])}
        </div>

        {/* Bloc de partage du lien unique */}
        {!isReady ? (
          <div className="bg-indigo-950/80 border border-indigo-400/35 rounded-2xl p-4 space-y-3 shadow-lg">
            <div className="flex items-start gap-2.5">
              <span className="text-xl shrink-0">🔗</span>
              <div className="text-xs sm:text-sm text-indigo-100 leading-snug">
                <strong className="text-white">Invite ton adversaire :</strong> envoie ce lien à{' '}
                <strong className="text-amber-300">une et une seule personne</strong>. Aucun mot de
                passe requis, le lien se verrouille dès que vous êtes 2.
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="defi-copy-link"
                onClick={copyLink}
                className="flex-1 min-w-[160px] py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm shadow transition active:scale-95"
              >
                {copied ? '✅ Lien copié !' : '📋 Copier le lien du défi'}
              </button>
              {canShare && (
                <button
                  type="button"
                  onClick={shareLink}
                  className="py-2.5 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm transition active:scale-95"
                >
                  📤 Partager
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center text-xs font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 rounded-xl py-2 px-3">
            🔒 2/2 joueurs connectés — le lien est verrouillé, personne d’autre ne peut entrer.
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/40 text-red-200 text-sm font-semibold text-center">
            {error}
          </div>
        )}

        {/* Formulaire d'inscription / choix d'avatar */}
        {showForm ? (
          <form
            onSubmit={handleJoin}
            className="bg-slate-900/85 border border-white/15 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl"
          >
            <div>
              <label htmlFor="defi-nickname" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Ton prénom *
              </label>
              <input
                id="defi-nickname"
                type="text"
                required
                maxLength={PLAYER_NAME_MAX_LENGTH}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Ex : Tristan"
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold text-base focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                Choisis ton personnage
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {avatars.map((avatar) => {
                  const taken = takenByOther.has(avatar.id)
                  const selected = selectedAvatarId === avatar.id
                  return (
                    <button
                      key={avatar.id}
                      type="button"
                      disabled={taken}
                      onClick={() => setSelectedAvatarId(avatar.id)}
                      className={`relative flex flex-col items-center p-2 rounded-xl border transition text-center ${
                        taken
                          ? 'opacity-35 grayscale cursor-not-allowed border-white/5 bg-slate-950/50'
                          : selected
                            ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/60 scale-[1.02]'
                            : 'border-white/10 bg-slate-950/60 hover:border-white/30'
                      }`}
                    >
                      <img
                        src={avatar.imageUrl}
                        alt={avatar.name}
                        className="w-12 h-12 rounded-full object-cover mb-1"
                      />
                      <span className="text-[11px] font-bold leading-tight line-clamp-1">
                        {avatar.name}
                      </span>
                      {avatar.actor && (
                        <span className="text-[9px] text-slate-400 leading-tight line-clamp-1">
                          {avatar.actor}
                        </span>
                      )}
                      {taken && (
                        <span className="absolute top-1 right-1 text-[9px] font-black bg-red-600 text-white px-1.5 py-0.5 rounded-full">
                          Pris
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              data-testid="defi-join-btn"
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 disabled:opacity-50 text-white font-black text-base shadow-lg transition active:scale-95"
            >
              {submitting ? 'Connexion…' : myParticipant ? '✅ Mettre à jour' : '⚔️ Rejoindre le défi'}
            </button>
          </form>
        ) : (
          <div className="bg-slate-900/85 border border-white/15 rounded-2xl p-5 text-center space-y-4 shadow-xl">
            {isReady ? (
              <>
                <div className="text-lg font-black text-amber-300">
                  🔥 Vous êtes tous les deux prêts !
                </div>
                <p className="text-xs sm:text-sm text-slate-300">
                  Mets le son sur ton téléphone : les extraits audio et vidéo se jouent directement
                  sur vos écrans.
                </p>
                <button
                  type="button"
                  disabled={starting}
                  data-testid="defi-start-btn"
                  onClick={handleStart}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-50 text-slate-950 font-black text-lg shadow-xl transition active:scale-95"
                >
                  {starting ? 'Lancement…' : '🚀 Lancer le défi !'}
                </button>
              </>
            ) : (
              <>
                <div className="text-base font-bold text-slate-200 animate-pulse">
                  ⏳ En attente de ton adversaire…
                </div>
                <p className="text-xs text-slate-400">
                  Dès qu’il ouvre le lien et valide son prénom, vous pourrez lancer le duel !
                </p>
              </>
            )}
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="text-xs font-semibold text-slate-400 hover:text-white underline underline-offset-4"
            >
              Changer mon prénom ou mon personnage
            </button>
          </div>
        )}
      </div>
    </main>
  )
}
