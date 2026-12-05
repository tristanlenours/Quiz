'use client'

import Lobby from '@/app/game/[id]/lobby'
import { getParticipantIdentity, preloadAvatarImages } from '@/avatars'
import { Garland, Snowfall } from '@/components/GrooveDecor'
import { GiftStackGraphic } from '@/components/SelfridgesScene'
import { GROOVE_SEQUENCE_MARKER } from '@/groove'
import {
  buildWrapChronicle,
  computeWrapTrophies,
  getLayerInfo,
  KarenAlertState,
  rankWrapPlayers,
  STEEL_NERVES_BONUS,
  TOTAL_WRAP_ROUNDS,
  WRAP_COUNTDOWN_SEC,
  WRAP_SEQUENCE_MARKER,
  WrapPhase,
  WrapPlayerState,
} from '@/wrap'
import { getClientSessionId, Participant, supabase } from '@/types/types'
import { useCallback, useEffect, useRef, useState } from 'react'

function vibrateSafe(pattern: number | number[]) {
  if (typeof navigator === 'undefined' || !navigator.vibrate) return
  try {
    navigator.vibrate(pattern)
  } catch {
    // Ignorer sur iOS / navigateurs sans vibration
  }
}

export default function PlayerWrapPage({
  params: { id: gameId },
}: {
  params: { id: string }
}) {
  const [participant, setParticipant] = useState<Participant | null>(null)
  const participantRef = useRef<Participant | null>(null)
  participantRef.current = participant

  const [phase, setPhase] = useState<WrapPhase>('lobby')
  const [countdownSec, setCountdownSec] = useState<number>(WRAP_COUNTDOWN_SEC)
  const [roundNumber, setRoundNumber] = useState<number>(1)
  const [currentLayer, setCurrentLayer] = useState<number>(1)
  const [karenAlert, setKarenAlert] = useState<KarenAlertState>('calm')
  const [players, setPlayers] = useState<WrapPlayerState[]>([])
  const [roundBannerText, setRoundBannerText] = useState<string | null>(null)
  const [steelNervesIds, setSteelNervesIds] = useState<string[]>([])
  const [localFledRound, setLocalFledRound] = useState<number | null>(null)

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const lastFleeSentRef = useRef<number>(0)
  const prevKarenAlertRef = useRef<KarenAlertState>('calm')

  useEffect(() => {
    preloadAvatarImages('love_actually')
  }, [])

  // Vibrations tactiles discrètes sur l'approche / arrivée de Karen
  useEffect(() => {
    const prev = prevKarenAlertRef.current
    prevKarenAlertRef.current = karenAlert
    if (prev === karenAlert) return
    if (karenAlert === 'approaching') vibrateSafe([50, 40, 50])
    if (karenAlert === 'busted') vibrateSafe(200)
  }, [karenAlert])

  const syncFromDatabase = useCallback(async () => {
    const sessionId = getClientSessionId()
    const { data: pList } = await supabase
      .from('quiz_participants')
      .select()
      .eq('game_id', gameId)
    if (pList) {
      const mine = pList.find((p) => p.client_session_id === sessionId)
      if (mine && !participantRef.current) {
        setParticipant(mine)
        participantRef.current = mine
      }
    }

    const { data: gData } = await supabase
      .from('quiz_games')
      .select('phase, current_question_sequence')
      .eq('id', gameId)
      .single()

    if (gData && gData.current_question_sequence !== WRAP_SEQUENCE_MARKER) {
      if (gData.current_question_sequence === GROOVE_SEQUENCE_MARKER) {
        window.location.replace(`/groove/${gameId}`)
      } else {
        window.location.replace(`/game/${gameId}`)
      }
      return
    }

    if (gData && participantRef.current) {
      if (gData.phase === 'result') {
        setPhase('result')
      } else if (gData.phase === 'lobby') {
        setPhase('lobby')
      }
    }
  }, [gameId])

  useEffect(() => {
    syncFromDatabase()

    const syncChannel = supabase
      .channel(`wrap_sync_${gameId}`, {
        config: { broadcast: { ack: false, self: false } },
      })
      .on('broadcast', { event: 'wrap_state' }, ({ payload }) => {
        if (!payload) return
        if (participantRef.current && payload.phase) {
          const nextPhase = payload.phase as WrapPhase
          setPhase(nextPhase)
        }
        if (typeof payload.countdownSec === 'number') {
          setCountdownSec(payload.countdownSec)
        }
        if (typeof payload.roundNumber === 'number') {
          setRoundNumber((prev) => {
            if (prev !== payload.roundNumber) setLocalFledRound(null)
            return payload.roundNumber
          })
        }
        if (typeof payload.currentLayer === 'number') {
          setCurrentLayer(payload.currentLayer)
        }
        if (payload.karenAlert) {
          setKarenAlert(payload.karenAlert as KarenAlertState)
        }
        if (Array.isArray(payload.players)) {
          setPlayers(payload.players as WrapPlayerState[])
        }
        if (payload.roundBannerText !== undefined) {
          setRoundBannerText(payload.roundBannerText)
        }
        if (Array.isArray(payload.steelNervesIds)) {
          setSteelNervesIds(payload.steelNervesIds as string[])
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          syncChannel
            .send({
              type: 'broadcast',
              event: 'request_sync',
              payload: {},
            })
            .catch(() => {})
        }
      })

    channelRef.current = syncChannel
    const poll = setInterval(syncFromDatabase, 2000)

    return () => {
      clearInterval(poll)
      supabase.removeChannel(syncChannel)
    }
  }, [gameId, syncFromDatabase])

  const sendFlee = useCallback(() => {
    const me = participantRef.current
    const ch = channelRef.current
    if (!me || !ch) return
    const now = Date.now()
    // Dédoublonner pointerdown + click
    if (now - lastFleeSentRef.current < 180) return
    lastFleeSentRef.current = now

    setLocalFledRound(roundNumber)
    vibrateSafe([25, 30, 45])

    ch.send({
      type: 'broadcast',
      event: 'player_flee',
      payload: {
        participantId: me.id,
        roundNumber,
      },
    }).catch(() => {})
  }, [roundNumber])

  // Avant inscription : réutiliser le Salon Love Actually (avatar exclusif + prénom obligatoire + cookie D72)
  if (!participant) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-br from-emerald-950 via-slate-950 to-rose-950">
        <Lobby
          gameId={gameId}
          themeId="love_actually"
          onRegisterCompleted={(p) => {
            setParticipant(p)
            participantRef.current = p
            channelRef.current
              ?.send({ type: 'broadcast', event: 'request_sync', payload: {} })
              .catch(() => {})
          }}
        />
      </div>
    )
  }

  const myIdentity = getParticipantIdentity(participant)
  const myState = players.find((p) => p.participantId === participant.id)
  const rankedPlayers = rankWrapPlayers(players)
  const myRank =
    rankedPlayers.findIndex((p) => p.participantId === participant.id) + 1
  const layerInfo = getLayerInfo(currentLayer)

  const hasFled =
    myState?.roundStatus === 'fled' || localFledRound === roundNumber
  const isBusted = myState?.roundStatus === 'busted'
  const isSteelNerves = steelNervesIds.includes(participant.id)

  // ==================== SALON D'ATTENTE MOBILE ====================
  if (phase === 'lobby') {
    return (
      <div
        className="min-h-[100dvh] bg-gradient-to-br from-emerald-950 via-slate-950 to-rose-950 text-white flex flex-col relative overflow-hidden p-4"
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      >
        <Snowfall flakes={14} />
        <Garland bulbs={10} lit className="mb-2" />

        <div className="relative z-10 flex-1 flex flex-col items-center justify-center max-w-md w-full mx-auto text-center gap-4">
          {myIdentity.avatar?.imageUrl && (
            <img
              src={myIdentity.avatar.imageUrl}
              alt={myIdentity.displayName}
              className="w-24 h-24 rounded-full object-cover border-4 border-amber-300 shadow-2xl"
            />
          )}
          <div>
            <div className="text-xs font-black uppercase tracking-widest text-amber-300">
              🎁 L’Emballage de trop • Selfridges
            </div>
            <h1 className="text-3xl font-black mt-1">{myIdentity.displayName}</h1>
          </div>

          <div className="w-full bg-slate-900/80 border border-amber-400/35 rounded-3xl p-5 space-y-2.5 text-left">
            <div className="font-black text-amber-200 text-sm text-center">
              ⏳ En attente du lancement sur la TV…
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">
              🎀 Regarde la TV : Rufus rajoute couche après couche et le paquet vaut de plus en plus de points.
            </p>
            <p className="text-xs text-slate-200 leading-relaxed">
              🏃‍♂️ Appuie sur ton gros bouton pour <strong>prendre le paquet et fuir</strong> avant que Karen n’arrive au comptoir !
            </p>
          </div>
        </div>
      </div>
    )
  }

  // ==================== DÉCOMPTE MOBILE ====================
  if (phase === 'countdown') {
    return (
      <div className="h-[100dvh] bg-gradient-to-br from-emerald-950 via-slate-950 to-rose-950 text-white flex flex-col items-center justify-center text-center p-6 gap-4">
        <div className="text-sm font-black uppercase tracking-widest text-amber-300">
          🎁 Prépare ton pouce !
        </div>
        <div className="text-9xl font-black text-amber-300">{countdownSec}</div>
        <p className="text-base text-slate-200 max-w-xs">
          Rufus sort l’écrin velours… garde les yeux sur la TV !
        </p>
      </div>
    )
  }

  // ==================== MANCHE EN COURS & BILAN DE MANCHE ====================
  if (phase === 'wrapping' || phase === 'round_end') {
    return (
      <div
        className={`h-[100dvh] overflow-hidden text-white flex flex-col px-4 pt-3 transition-colors duration-200 ${
          isBusted
            ? 'bg-gradient-to-b from-rose-950 via-red-950 to-slate-950'
            : hasFled
              ? 'bg-gradient-to-b from-emerald-950 via-teal-950 to-slate-950'
              : karenAlert === 'approaching'
                ? 'bg-gradient-to-b from-amber-950 via-rose-950 to-slate-950'
                : 'bg-gradient-to-b from-emerald-950 via-slate-950 to-rose-950'
        }`}
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      >
        {/* Bandeau compact joueur + score */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {myIdentity.avatar?.imageUrl && (
              <img
                src={myIdentity.avatar.imageUrl}
                alt={myIdentity.displayName}
                className="w-9 h-9 rounded-full object-cover border-2 border-amber-300 shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="font-black text-sm truncate">
                {myIdentity.displayName}
              </div>
              <div className="text-[11px] font-bold text-amber-300">
                Manche {roundNumber} / {TOTAL_WRAP_ROUNDS}
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">
              Score total
            </div>
            <div className="font-mono font-black text-lg text-amber-300 leading-none">
              {(myState?.totalScore ?? 0).toLocaleString('fr-FR')} pts
            </div>
          </div>
        </div>

        {/* Statut du paquet en cours */}
        <div className="py-3 flex flex-col items-center text-center shrink-0">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-200">
            <span>
              Étape {currentLayer} / 10 • {layerInfo.emoji} {layerInfo.label}
            </span>
          </div>
          <div className="text-4xl font-black font-mono text-white mt-0.5">
            +{layerInfo.totalPoints.toLocaleString('fr-FR')} pts
          </div>
          <div className="h-6 mt-1 flex items-center justify-center">
            {karenAlert === 'approaching' && phase === 'wrapping' && (
              <span className="px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black animate-pulse">
                👠 Bruit de talons dans l’allée !
              </span>
            )}
            {karenAlert === 'false_alarm' && phase === 'wrapping' && (
              <span className="px-3 py-0.5 rounded-full bg-emerald-500/30 text-emerald-200 text-xs font-bold">
                😮‍💨 Fausse alerte… Rufus continue !
              </span>
            )}
          </div>
        </div>

        {/* Zone centrale : GROS BOUTON FUIR ou VERDICT DE MANCHE */}
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center py-2">
          {isBusted ? (
            <div
              data-testid="wrap-player-busted"
              className="w-full max-w-sm rounded-3xl bg-rose-900/70 border-2 border-rose-400 p-6 text-center space-y-3 shadow-2xl"
            >
              <div className="text-6xl">😱</div>
              <div className="text-2xl font-black text-rose-100">
                GRILLÉ PAR KAREN !
              </div>
              <div className="text-4xl font-black font-mono text-rose-300">
                0 pt
              </div>
              <p className="text-sm text-rose-100/90">
                Tu as attendu un ruban de trop devant le comptoir…
              </p>
            </div>
          ) : hasFled ? (
            <div
              data-testid="wrap-player-fled"
              className="w-full max-w-sm rounded-3xl bg-emerald-900/70 border-2 border-emerald-400 p-6 text-center space-y-2.5 shadow-2xl"
            >
              <div className="text-5xl">🏃‍♂️💨</div>
              <div className="text-xl font-black text-emerald-100">
                PAQUET SÉCURISÉ !
              </div>
              <div className="text-4xl font-black font-mono text-amber-300">
                +{(myState?.roundScore ?? layerInfo.totalPoints).toLocaleString('fr-FR')} pts
              </div>
              {isSteelNerves && (
                <div className="inline-block px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-xs">
                  🧊 BONUS NERFS D’ACIER : +{STEEL_NERVES_BONUS} PTS !
                </div>
              )}
              <p className="text-xs text-emerald-100/90 pt-1">
                {phase === 'wrapping'
                  ? 'Regarde la TV pour voir qui ose encore rester devant Rufus…'
                  : 'Prépare-toi pour la suite !'}
              </p>
            </div>
          ) : (
            <button
              type="button"
              data-testid="wrap-flee-btn"
              disabled={phase !== 'wrapping'}
              onPointerDown={sendFlee}
              onClick={sendFlee}
              className="w-full max-w-md flex-1 max-h-[340px] rounded-[2.2rem] bg-gradient-to-b from-amber-400 via-amber-500 to-rose-600 active:scale-95 disabled:opacity-50 border-4 border-amber-200/80 shadow-[0_14px_45px_rgba(245,158,11,0.45)] flex flex-col items-center justify-center gap-2 p-6 text-slate-950 touch-manipulation select-none transition-transform"
            >
              <GiftStackGraphic layer={currentLayer} className="w-28 h-24" />
              <span className="text-2xl sm:text-3xl font-black tracking-tight text-white drop-shadow">
                🏃‍♂️ PRENDRE ET FUIR !
              </span>
              <span className="px-4 py-1 rounded-full bg-slate-950/85 text-amber-300 font-mono font-black text-xl">
                Encaisser +{layerInfo.totalPoints.toLocaleString('fr-FR')} pts
              </span>
            </button>
          )}
        </div>

        {/* Petit rappel de verdict en bas */}
        {roundBannerText && (
          <div className="pt-2 text-center text-xs font-bold text-amber-100/90 shrink-0 line-clamp-2">
            {roundBannerText}
          </div>
        )}
      </div>
    )
  }

  // ==================== PODIUM FINAL MOBILE ====================
  const trophies = computeWrapTrophies(players)
  const chronicle = buildWrapChronicle(players)

  return (
    <div
      className="min-h-[100dvh] bg-gradient-to-br from-emerald-950 via-slate-950 to-rose-950 text-white p-4 flex flex-col"
      style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
    >
      <div className="max-w-md w-full mx-auto space-y-4">
        <div className="text-center pt-2">
          <div className="text-xs font-black uppercase tracking-widest text-amber-300">
            🎁 Partie Terminée • Selfridges London
          </div>
          <h1 className="text-3xl font-black mt-1">
            {myRank === 1
              ? '🥇 1re Place !'
              : myRank > 0
                ? `${myRank}e Place`
                : 'Bravo !'}
          </h1>
          <div className="text-4xl font-black font-mono text-amber-300 mt-1">
            {(myState?.totalScore ?? 0).toLocaleString('fr-FR')} pts
          </div>
        </div>

        <div className="bg-slate-900/80 border border-amber-400/30 rounded-3xl p-4 text-sm text-slate-200 leading-relaxed">
          {chronicle}
        </div>

        {trophies.length > 0 && (
          <div className="space-y-2">
            {trophies.map((t) => (
              <div
                key={t.id}
                className="bg-white/10 border border-white/15 rounded-2xl p-3 flex items-center gap-3"
              >
                <span className="text-2xl">{t.icon}</span>
                <div className="min-w-0">
                  <div className="text-[11px] font-black uppercase text-amber-300">
                    {t.title}
                  </div>
                  <div className="font-black text-sm truncate">
                    {t.winnerName}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
