'use client'

import { studioDb } from '@/studioDb'
import { usePartyBots, partyBot, createWrapBots } from '@/partyBots'
import { BotButtons } from '@/components/BotButtons'
import { useParams } from 'next/navigation'
import { getParticipantIdentity, preloadAvatarImages } from '@/avatars'
import { Garland, Snowfall } from '@/components/GrooveDecor'
import {
  GiftStackGraphic,
  SelfridgesCounterScene,
} from '@/components/SelfridgesScene'
import {
  applyPlayerFlee,
  buildWrapChronicle,
  computeWrapTrophies,
  createInitialWrapPlayer,
  createMatchRoundPlans,
  FEINT_LINES,
  getKarenProximityForLayer,
  getLayerInfo,
  getReflexWindowMs,
  KarenAlertState,
  KarenProximity,
  MAX_WRAP_LAYER,
  rankWrapPlayers,
  resetPlayersForNextRound,
  resolveWrapRound,
  ROUND_END_PAUSE_MS,
  STEEL_NERVES_BONUS,
  TOTAL_WRAP_ROUNDS,
  WRAP_COUNTDOWN_SEC,
  WRAP_LAYERS,
  WrapPhase,
  WrapPlayerState,
  WrapRoundPlan,
} from '@/wrap'
import { Participant, supabase } from '@/types/types'
import { useQRCode } from 'next-qrcode'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Confetti from 'react-confetti'
import useWindowSize from 'react-use/lib/useWindowSize'

// Bande son grand magasin de Noël (extraits iTunes vérifiés, 100 % sans spoil des quiz)
const SELFRIDGES_LOBBY_MUSIC_URL =
  'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/f9/4c/6f/f94c6f83-1d5d-e043-fb4d-3375a45109e1/mzaf_6619839248238871959.plus.aac.p.m4a'
const SELFRIDGES_ACTION_MUSIC_URL =
  'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/d4/ed/c2/d4edc224-bb43-7293-2eea-07a40eac55b6/mzaf_423588127474880587.plus.aac.p.m4a'

const TV_DESIGN_WIDTH = 1920
const TV_DESIGN_HEIGHT = 1080

// Gamme chromatique montante (Hz) pour faire grimper le suspense à chaque couche ajoutée
const LAYER_PITCHES = [
  523.25, // C5
  554.37, // C#5
  587.33, // D5
  622.25, // D#5
  659.25, // E5
  698.46, // F5
  739.99, // F#5
  783.99, // G5
  880.0, // A5
  1046.5, // C6
]

export default function HostWrapPage() {
  const { id: gameId } = useParams<{ id: string }>()
  const { Canvas } = useQRCode()
  const { width, height } = useWindowSize()

  const [pinCode, setPinCode] = useState<string>('')
  const [joinUrl, setJoinUrl] = useState<string>('')
  const [humans, setHumans] = useState<Participant[]>([])
  const { bots, toggle: toggleBot } = usePartyBots(gameId)
  const participants = useMemo(() => [...humans, ...bots.map(partyBot)], [humans, bots])

  const [phase, setPhase] = useState<WrapPhase>('lobby')
  const [countdownSec, setCountdownSec] = useState<number>(WRAP_COUNTDOWN_SEC)
  const [roundNumber, setRoundNumber] = useState<number>(1)
  const [currentLayer, setCurrentLayer] = useState<number>(1)
  const [karenAlert, setKarenAlert] = useState<KarenAlertState>('calm')
  const [karenProximity, setKarenProximity] = useState<KarenProximity>('far')
  const [feintLine, setFeintLine] = useState<string>(FEINT_LINES[0])
  const [reflexWindowMs, setReflexWindowMs] = useState<number | null>(null)
  const [players, setPlayers] = useState<WrapPlayerState[]>([])
  const [roundBannerText, setRoundBannerText] = useState<string | null>(null)
  const [steelNervesIds, setSteelNervesIds] = useState<string[]>([])
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true)
  const [remPx, setRemPx] = useState<number>(16)

  // Refs synchrones pour l'arbitrage temps réel sans stale closure
  const phaseRef = useRef<WrapPhase>('lobby')
  const countdownRef = useRef<number>(WRAP_COUNTDOWN_SEC)
  const roundNumberRef = useRef<number>(1)
  const currentLayerRef = useRef<number>(1)
  const karenAlertRef = useRef<KarenAlertState>('calm')
  const karenArrivedAtMsRef = useRef<number | null>(null)
  const playersRef = useRef<WrapPlayerState[]>([])
  const roundPlansRef = useRef<WrapRoundPlan[]>([])
  const roundBannerRef = useRef<string | null>(null)
  const steelNervesRef = useRef<string[]>([])
  const roundResolvedRef = useRef<boolean>(false)
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const lobbyMusicRef = useRef<HTMLAudioElement | null>(null)
  const actionMusicRef = useRef<HTMLAudioElement | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const soundEnabledRef = useRef<boolean>(true)
  const roundTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([])

  soundEnabledRef.current = soundEnabled

  const clearRoundTimers = useCallback(() => {
    for (const t of roundTimersRef.current) clearTimeout(t)
    roundTimersRef.current = []
  }, [])

  // Mise à l'échelle TV 1920×1080 en rem (D76)
  useEffect(() => {
    const html = document.documentElement
    const previous = html.style.fontSize
    const apply = () => {
      const scale = Math.min(
        window.innerWidth / TV_DESIGN_WIDTH,
        window.innerHeight / TV_DESIGN_HEIGHT,
      )
      const px = Math.max(8, Math.min(48, 16 * scale))
      html.style.fontSize = `${px}px`
      setRemPx(px)
    }
    apply()
    window.addEventListener('resize', apply)
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null
    observer?.observe(document.body)
    const poll = setInterval(apply, 2000)
    return () => {
      window.removeEventListener('resize', apply)
      observer?.disconnect()
      clearInterval(poll)
      html.style.fontSize = previous
    }
  }, [])

  // Plein écran TV
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false)
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {})
    }
  }

  useEffect(() => {
    preloadAvatarImages('love_actually')
    const origin =
      process.env.NEXT_PUBLIC_APP_URL ||
      (typeof window !== 'undefined' ? window.location.origin : '')
    setJoinUrl(`${origin}/wrap/${gameId}`)
  }, [gameId])

  // Synthétiseur Web Audio : tension chromatique par couche, talons, tiroir-caisse, arrivée Karen
  const playSfx = useCallback(
    (
      type:
        | 'tick'
        | 'go'
        | 'layer'
        | 'feint'
        | 'false_alarm'
        | 'spotting'
        | 'flee'
        | 'busted'
        | 'all_fled'
        | 'jackpot'
        | 'win',
      layerLevel = 1,
    ) => {
      if (!soundEnabledRef.current || typeof window === 'undefined') return
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext
        if (!Ctx) return
        if (!audioCtxRef.current) audioCtxRef.current = new Ctx()
        const ctx = audioCtxRef.current
        if (ctx.state === 'suspended') ctx.resume().catch(() => {})
        const now = ctx.currentTime

        const tone = (
          freq: number,
          startOffset: number,
          duration: number,
          wave: OscillatorType = 'sine',
          gainVal = 0.16,
          endFreq?: number,
        ) => {
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.type = wave
          osc.frequency.setValueAtTime(freq, now + startOffset)
          if (endFreq) {
            osc.frequency.exponentialRampToValueAtTime(
              endFreq,
              now + startOffset + duration,
            )
          }
          gain.gain.setValueAtTime(gainVal, now + startOffset)
          gain.gain.exponentialRampToValueAtTime(
            0.001,
            now + startOffset + duration,
          )
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.start(now + startOffset)
          osc.stop(now + startOffset + duration)
        }

        if (type === 'tick') {
          tone(540, 0, 0.12, 'triangle', 0.18)
        } else if (type === 'go') {
          tone(523.25, 0, 0.12, 'triangle', 0.2)
          tone(659.25, 0.09, 0.12, 'triangle', 0.2)
          tone(783.99, 0.18, 0.26, 'triangle', 0.25)
        } else if (type === 'layer') {
          const idx = Math.max(0, Math.min(LAYER_PITCHES.length - 1, layerLevel - 1))
          const pitch = LAYER_PITCHES[idx]
          // Clochette chic + pizzicato montant
          tone(pitch, 0, 0.16, 'triangle', 0.2)
          tone(pitch * 1.5, 0.05, 0.14, 'sine', 0.11)
          // Battement de cœur sourd dès la couche 4 qui s'intensifie
          if (layerLevel >= 4) {
            const heartGain = Math.min(0.28, 0.1 + (layerLevel - 3) * 0.03)
            tone(88, 0.22, 0.14, 'sine', heartGain, 54)
            tone(78, 0.4, 0.16, 'sine', heartGain * 0.85, 48)
          }
        } else if (type === 'feint') {
          // Petits pas de talons légers (fausse alerte distraite, PAS menaçant)
          tone(1250, 0, 0.04, 'triangle', 0.08, 700)
          tone(1320, 0.19, 0.04, 'triangle', 0.08, 740)
        } else if (type === 'false_alarm') {
          tone(466.16, 0, 0.22, 'sine', 0.12, 349.23)
        } else if (type === 'spotting') {
          // VRAIE ALERTE NETTE : double coup d'alarme strident -> réflexe !
          tone(880, 0, 0.09, 'sawtooth', 0.22)
          tone(1174.66, 0.09, 0.12, 'sawtooth', 0.24)
          tone(1567.98, 0.2, 0.22, 'square', 0.18)
        } else if (type === 'flee') {
          // Cha-ching tiroir-caisse joyeux
          tone(987.77, 0, 0.09, 'triangle', 0.22)
          tone(1318.51, 0.07, 0.26, 'sine', 0.22)
          tone(1975.53, 0.1, 0.22, 'sine', 0.12)
        } else if (type === 'busted') {
          // Accord dramatique DUN-DUN-DUUUN
          tone(220, 0, 0.18, 'sawtooth', 0.24)
          tone(207.65, 0.18, 0.18, 'sawtooth', 0.24)
          tone(155.56, 0.36, 0.55, 'sawtooth', 0.28, 138.59)
          tone(311.13, 0.36, 0.5, 'triangle', 0.16)
        } else if (type === 'all_fled') {
          tone(587.33, 0, 0.12, 'triangle', 0.18)
          tone(659.25, 0.12, 0.12, 'triangle', 0.18)
          tone(523.25, 0.24, 0.24, 'triangle', 0.2)
        } else if (type === 'jackpot' || type === 'win') {
          tone(523.25, 0, 0.12, 'triangle', 0.22)
          tone(659.25, 0.11, 0.12, 'triangle', 0.22)
          tone(783.99, 0.22, 0.12, 'triangle', 0.22)
          tone(1046.5, 0.33, 0.45, 'triangle', 0.28)
          tone(1318.51, 0.42, 0.4, 'sine', 0.18)
        }
      } catch {
        // Ignorer si l'autoplay audio navigateur est bloqué
      }
    },
    [],
  )

  // Gestion de la musique de fond Selfridges (Salon vs Action/Podium)
  const syncMusic = useCallback(
    (curPhase: WrapPhase, curAlert: KarenAlertState) => {
      const lobbyAudio = lobbyMusicRef.current
      const actionAudio = actionMusicRef.current
      if (!soundEnabledRef.current) {
        lobbyAudio?.pause()
        actionAudio?.pause()
        return
      }
      if (curPhase === 'lobby') {
        actionAudio?.pause()
        if (lobbyAudio) {
          lobbyAudio.volume = 0.34
          if (lobbyAudio.paused) lobbyAudio.play().catch(() => {})
        }
        return
      }
      lobbyAudio?.pause()
      if (!actionAudio) return

      if (curPhase === 'countdown') {
        actionAudio.volume = 0.28
        if (actionAudio.paused) actionAudio.play().catch(() => {})
      } else if (curPhase === 'wrapping') {
        actionAudio.volume =
          curAlert === 'spotting' ? 0.06 : curAlert === 'feint' ? 0.22 : 0.36
        if (actionAudio.paused) actionAudio.play().catch(() => {})
      } else if (curPhase === 'round_end') {
        if (curAlert === 'busted') {
          actionAudio.pause()
        } else {
          actionAudio.volume = 0.32
        }
      } else if (curPhase === 'result') {
        actionAudio.volume = 0.5
        if (actionAudio.paused) actionAudio.play().catch(() => {})
      }
    },
    [],
  )

  useEffect(() => {
    syncMusic(phase, karenAlert)
  }, [karenAlert, phase, soundEnabled, syncMusic])

  const broadcastState = useCallback(
    (
      override?: Partial<{
        phase: WrapPhase
        countdownSec: number
        roundNumber: number
        currentLayer: number
        karenAlert: KarenAlertState
        players: WrapPlayerState[]
        roundBannerText: string | null
        steelNervesIds: string[]
      }>,
    ) => {
      const ch = channelRef.current
      if (!ch) return
      const curPhase = override?.phase ?? phaseRef.current
      const curLayer = override?.currentLayer ?? currentLayerRef.current
      const layerInfo = getLayerInfo(curLayer)
      ch.send({
        type: 'broadcast',
        event: 'wrap_state',
        payload: {
          phase: curPhase,
          countdownSec: override?.countdownSec ?? countdownRef.current,
          roundNumber: override?.roundNumber ?? roundNumberRef.current,
          totalRounds: TOTAL_WRAP_ROUNDS,
          currentLayer: curLayer,
          currentPoints: layerInfo.totalPoints,
          layerLabel: layerInfo.label,
          layerEmoji: layerInfo.emoji,
          karenAlert: override?.karenAlert ?? karenAlertRef.current,
          players: override?.players ?? playersRef.current,
          roundBannerText:
            override?.roundBannerText !== undefined
              ? override.roundBannerText
              : roundBannerRef.current,
          steelNervesIds: override?.steelNervesIds ?? steelNervesRef.current,
        },
      }).catch(() => {})
    },
    [],
  )

  const finishMatch = useCallback(async () => {
    clearRoundTimers()
    if (phaseRef.current === 'result') return
    phaseRef.current = 'result'
    setPhase('result')
    playSfx('win')
    broadcastState({ phase: 'result', players: playersRef.current })
    await studioDb()
      .from('quiz_games')
      .update({ phase: 'result' })
      .eq('id', gameId)
  }, [broadcastState, clearRoundTimers, gameId, playSfx])

  // Déclaration anticipée pour enchaîner les manches automatiquement
  const startRoundRef = useRef<(roundIdx: number) => void>(() => {})

  const concludeCurrentRound = useCallback(
    (
      reason: 'busted' | 'all_fled' | 'jackpot',
      plannedBustLayer: number | null,
    ) => {
      if (roundResolvedRef.current) return
      roundResolvedRef.current = true
      clearRoundTimers()

      const now = Date.now()
      if (reason === 'busted') {
        karenArrivedAtMsRef.current = now
        karenAlertRef.current = 'busted'
        setKarenAlert('busted')
      }

      const res = resolveWrapRound(playersRef.current, reason, now)
      playersRef.current = res.players
      setPlayers(res.players)
      steelNervesRef.current = res.steelNervesIds
      setSteelNervesIds(res.steelNervesIds)

      const steelNames = res.steelNervesIds
        .map((id) => {
          const found = res.players.find((p) => p.participantId === id)
          if (!found) return null
          const ident = getParticipantIdentity({
            nickname: found.nickname,
            avatar_id: found.avatarId,
          })
          return ident.displayName
        })
        .filter(Boolean)

      let banner = ''
      if (reason === 'busted') {
        playSfx('busted')
        const bustedTxt =
          res.bustedIds.length === 0
            ? 'Personne n’était plus au comptoir !'
            : `${res.bustedIds.length} joueur${res.bustedIds.length > 1 ? 's' : ''} grillé${res.bustedIds.length > 1 ? 's' : ''} (0 pt) !`
        const steelTxt =
          steelNames.length > 0
            ? ` • 🧊 Nerfs d’acier (+${STEEL_NERVES_BONUS}) : ${steelNames.join(', ')}`
            : ''
        banner = `🚨 KAREN SURGIT AU COMPTOIR ! ${bustedTxt}${steelTxt}`
      } else if (reason === 'all_fled') {
        playSfx('all_fled')
        banner =
          plannedBustLayer !== null
            ? `😂 Tout le monde a fui ! Karen n’arrivait qu’à l’étape ${plannedBustLayer} (${getLayerInfo(plannedBustLayer).totalPoints.toLocaleString('fr-FR')} pts)…`
            : `😂 Tout le monde a paniqué ! Karen ne venait même pas sur cette manche (Jackpot ${getLayerInfo(MAX_WRAP_LAYER).totalPoints.toLocaleString('fr-FR')} pts) !`
      } else {
        playSfx('jackpot')
        banner = `👑 JACKPOT ABSOLU ! Rufus a fini le chef-d’œuvre (+${getLayerInfo(MAX_WRAP_LAYER).totalPoints.toLocaleString('fr-FR')} pts + ${STEEL_NERVES_BONUS} Nerfs d’acier) !`
      }

      roundBannerRef.current = banner
      setRoundBannerText(banner)
      phaseRef.current = 'round_end'
      setPhase('round_end')

      broadcastState({
        phase: 'round_end',
        karenAlert: karenAlertRef.current,
        players: res.players,
        roundBannerText: banner,
        steelNervesIds: res.steelNervesIds,
      })

      const curRound = roundNumberRef.current
      const nextTimer = setTimeout(() => {
        if (phaseRef.current !== 'round_end') return
        if (curRound >= TOTAL_WRAP_ROUNDS) {
          finishMatch()
        } else {
          startRoundRef.current(curRound) // curRound est 1-based -> index suivant = curRound
        }
      }, ROUND_END_PAUSE_MS)
      roundTimersRef.current.push(nextTimer)
    },
    [broadcastState, clearRoundTimers, finishMatch, playSfx],
  )

  // Démarrer une manche spécifique (0-based index)
  const startRound = useCallback(
    (roundIdx: number) => {
      clearRoundTimers()
      const plan =
        roundPlansRef.current[roundIdx] ??
        createMatchRoundPlans()[roundIdx % TOTAL_WRAP_ROUNDS]
      const rNum = roundIdx + 1
      roundResolvedRef.current = false
      karenArrivedAtMsRef.current = null

      const nextPlayers = resetPlayersForNextRound(playersRef.current)
      playersRef.current = nextPlayers
      setPlayers(nextPlayers)

      roundNumberRef.current = rNum
      setRoundNumber(rNum)
      currentLayerRef.current = 1
      setCurrentLayer(1)
      karenAlertRef.current = 'calm'
      setKarenAlert('calm')
      setKarenProximity(getKarenProximityForLayer(1, plan.bustAtLayer, 'calm'))
      setReflexWindowMs(null)
      roundBannerRef.current = null
      setRoundBannerText(null)
      steelNervesRef.current = []
      setSteelNervesIds([])

      phaseRef.current = 'wrapping'
      setPhase('wrapping')
      playSfx('layer', 1)

      broadcastState({
        phase: 'wrapping',
        roundNumber: rNum,
        currentLayer: 1,
        karenAlert: 'calm',
        players: nextPlayers,
        roundBannerText: null,
        steelNervesIds: [],
      })

      const scheduleStep = (layer: number) => {
        if (phaseRef.current !== 'wrapping' || roundResolvedRef.current) return

        // Fausse alerte lisible (D101) : Karen passe de profil vers les vitrines
        if (plan.feintLayers.includes(layer)) {
          const feintStart = setTimeout(() => {
            if (phaseRef.current !== 'wrapping' || roundResolvedRef.current) return
            const pickedLine =
              FEINT_LINES[(roundIdx + layer) % FEINT_LINES.length]
            setFeintLine(pickedLine)
            karenAlertRef.current = 'feint'
            setKarenAlert('feint')
            setKarenProximity('near')
            playSfx('feint')
            broadcastState({ karenAlert: 'feint' })

            const feintEnd = setTimeout(() => {
              if (
                phaseRef.current !== 'wrapping' ||
                roundResolvedRef.current ||
                karenAlertRef.current !== 'feint'
              ) {
                return
              }
              karenAlertRef.current = 'false_alarm'
              setKarenAlert('false_alarm')
              setKarenProximity(
                getKarenProximityForLayer(layer, plan.bustAtLayer, 'false_alarm'),
              )
              playSfx('false_alarm')
              broadcastState({ karenAlert: 'false_alarm' })
            }, Math.round(plan.layerIntervalMs * 0.65))
            roundTimersRef.current.push(feintEnd)
          }, Math.round(plan.layerIntervalMs * 0.22))
          roundTimersRef.current.push(feintStart)
        }

        const stepTimer = setTimeout(() => {
          if (phaseRef.current !== 'wrapping' || roundResolvedRef.current) return
          const nextLayer = layer + 1

          // VRAIE ARRIVÉE IMMINENTE (D101) : Karen pivote face au comptoir et ouvre la fenêtre réflexe !
          if (plan.bustAtLayer !== null && nextLayer >= plan.bustAtLayer) {
            const windowMs = getReflexWindowMs(layer)
            setReflexWindowMs(windowMs)
            karenAlertRef.current = 'spotting'
            setKarenAlert('spotting')
            setKarenProximity('near')
            playSfx('spotting')
            broadcastState({ karenAlert: 'spotting' })

            const bustTimer = setTimeout(() => {
              if (phaseRef.current !== 'wrapping' || roundResolvedRef.current) return
              setReflexWindowMs(null)
              concludeCurrentRound('busted', plan.bustAtLayer)
            }, windowMs)
            roundTimersRef.current.push(bustTimer)
            return
          }

          // Sinon Rufus ajoute la couche suivante et le radar met à jour la distance de Karen !
          currentLayerRef.current = nextLayer
          setCurrentLayer(nextLayer)
          if (karenAlertRef.current === 'false_alarm' || karenAlertRef.current === 'feint') {
            karenAlertRef.current = 'calm'
            setKarenAlert('calm')
          }
          setKarenProximity(
            getKarenProximityForLayer(nextLayer, plan.bustAtLayer, karenAlertRef.current),
          )
          playSfx('layer', nextLayer)
          broadcastState({
            currentLayer: nextLayer,
            karenAlert: karenAlertRef.current,
          })

          if (nextLayer >= MAX_WRAP_LAYER) {
            // Couche 10 atteinte sans Karen -> Jackpot après 1,1 s !
            const jackpotTimer = setTimeout(() => {
              if (phaseRef.current !== 'wrapping' || roundResolvedRef.current) return
              concludeCurrentRound('jackpot', null)
            }, 1100)
            roundTimersRef.current.push(jackpotTimer)
            return
          }

          scheduleStep(nextLayer)
        }, plan.layerIntervalMs)
        roundTimersRef.current.push(stepTimer)
      }

      scheduleStep(1)
    },
    [broadcastState, clearRoundTimers, concludeCurrentRound, playSfx],
  )

  startRoundRef.current = startRound

  // Traitement d'une fuite envoyée par un téléphone
  const handlePlayerFlee = useCallback(
    (participantId: string) => {
      if (phaseRef.current !== 'wrapping' && phaseRef.current !== 'round_end') {
        return
      }
      const now = Date.now()
      const idx = playersRef.current.findIndex(
        (p) => p.participantId === participantId,
      )
      if (idx === -1) return

      const currentPlayer = playersRef.current[idx]
      const { player: updatedPlayer, outcome } = applyPlayerFlee(
        currentPlayer,
        currentLayerRef.current,
        now,
        karenArrivedAtMsRef.current,
      )
      if (outcome !== 'fled') return

      const nextPlayers = [...playersRef.current]
      nextPlayers[idx] = updatedPlayer
      playersRef.current = nextPlayers
      setPlayers(nextPlayers)
      playSfx('flee')

      broadcastState({ players: nextPlayers })

      // Si tout le monde a fui avant l'arrivée de Karen : fin anticipée malicieuse
      if (
        phaseRef.current === 'wrapping' &&
        !roundResolvedRef.current &&
        nextPlayers.length > 0 &&
        nextPlayers.every((p) => p.roundStatus === 'fled')
      ) {
        const plan = roundPlansRef.current[roundNumberRef.current - 1]
        const earlyTimer = setTimeout(() => {
          if (phaseRef.current !== 'wrapping' || roundResolvedRef.current) return
          concludeCurrentRound('all_fled', plan?.bustAtLayer ?? null)
        }, 900)
        roundTimersRef.current.push(earlyTimer)
      }
    },
    [broadcastState, concludeCurrentRound, playSfx],
  )

  // Bots de répétition : ils fuient par le même chemin que les téléphones (D145)
  useEffect(() => {
    if (phase !== 'wrapping' || !bots.length) return
    const flees = createWrapBots()
    const timer = setInterval(() => {
      if (roundResolvedRef.current) return
      for (const player of playersRef.current) {
        if (flees(player, currentLayerRef.current, karenAlertRef.current, Date.now())) {
          handlePlayerFlee(player.participantId)
        }
      }
    }, 50)
    return () => clearInterval(timer)
  }, [phase, bots, handlePlayerFlee])

  // Chargement initial & abonnements Realtime
  useEffect(() => {
    const fetchInitial = async () => {
      const { data: gData } = await supabase
        .from('quiz_games')
        .select()
        .eq('id', gameId)
        .single()
      if (gData) setPinCode(gData.pin_code)

      const { data: pData } = await supabase
        .from('quiz_participants')
        .select()
        .eq('game_id', gameId)
        .order('created_at', { ascending: true })
      if (pData) {
        setHumans(pData)
        if (phaseRef.current === 'lobby') {
          const initial = pData.map(createInitialWrapPlayer)
          playersRef.current = initial
          setPlayers(initial)
        } else {
          const existing = new Set(playersRef.current.map((p) => p.participantId))
          const newcomers = pData
            .filter((p) => !existing.has(p.id))
            .map(createInitialWrapPlayer)
          if (newcomers.length > 0) {
            const merged = [...playersRef.current, ...newcomers]
            playersRef.current = merged
            setPlayers(merged)
          }
        }
      }
    }

    fetchInitial()

    const dbChannel = supabase
      .channel(`host_wrap_db_${gameId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'quiz_participants',
          filter: `game_id=eq.${gameId}`,
        },
        () => {
          fetchInitial()
        },
      )
      .subscribe()

    const syncChannel = supabase
      .channel(`wrap_sync_${gameId}`, {
        config: { broadcast: { ack: false, self: false } },
      })
      .on('broadcast', { event: 'player_flee' }, ({ payload }) => {
        if (payload && typeof payload.participantId === 'string') {
          handlePlayerFlee(payload.participantId)
        }
      })
      .on('broadcast', { event: 'request_sync' }, () => {
        broadcastState()
      })
      .subscribe()

    channelRef.current = syncChannel
    const poll = setInterval(fetchInitial, 2000)

    return () => {
      clearRoundTimers()
      clearInterval(poll)
      supabase.removeChannel(dbChannel)
      supabase.removeChannel(syncChannel)
    }
  }, [broadcastState, clearRoundTimers, gameId, handlePlayerFlee])

  // Démarrer ou relancer une partie complète (5 manches)
  const startMatch = useCallback(async () => {
    clearRoundTimers()
    roundPlansRef.current = createMatchRoundPlans()
    const freshPlayers = participants.map(createInitialWrapPlayer)
    playersRef.current = freshPlayers
    setPlayers(freshPlayers)
    roundNumberRef.current = 1
    setRoundNumber(1)
    currentLayerRef.current = 1
    setCurrentLayer(1)
    karenAlertRef.current = 'calm'
    setKarenAlert('calm')
    roundBannerRef.current = null
    setRoundBannerText(null)
    steelNervesRef.current = []
    setSteelNervesIds([])

    phaseRef.current = 'countdown'
    countdownRef.current = WRAP_COUNTDOWN_SEC
    setPhase('countdown')
    setCountdownSec(WRAP_COUNTDOWN_SEC)

    await studioDb().from('quiz_games').update({ phase: 'quiz' }).eq('id', gameId)

    broadcastState({
      phase: 'countdown',
      countdownSec: WRAP_COUNTDOWN_SEC,
      roundNumber: 1,
      currentLayer: 1,
      karenAlert: 'calm',
      players: freshPlayers,
      roundBannerText: null,
      steelNervesIds: [],
    })
  }, [broadcastState, clearRoundTimers, gameId, participants])

  const returnToLobby = useCallback(async () => {
    clearRoundTimers()
    phaseRef.current = 'lobby'
    setPhase('lobby')
    karenAlertRef.current = 'calm'
    setKarenAlert('calm')
    roundBannerRef.current = null
    setRoundBannerText(null)
    await studioDb()
      .from('quiz_games')
      .update({ phase: 'lobby' })
      .eq('id', gameId)
    broadcastState({ phase: 'lobby', karenAlert: 'calm', roundBannerText: null })
  }, [broadcastState, clearRoundTimers, gameId])

  // Décompte initial 3, 2, 1 -> Manche 1
  useEffect(() => {
    if (phase !== 'countdown') return
    playSfx('tick')
    const interval = setInterval(() => {
      const next = countdownRef.current - 1
      countdownRef.current = Math.max(0, next)
      if (next > 0) {
        setCountdownSec(next)
        playSfx('tick')
        broadcastState({ phase: 'countdown', countdownSec: next })
        return
      }
      clearInterval(interval)
      setCountdownSec(0)
      playSfx('go')
      startRound(0)
    }, 1000)

    return () => clearInterval(interval)
  }, [broadcastState, phase, playSfx, startRound])

  const layerInfo = getLayerInfo(currentLayer)
  const rankedPlayers = rankWrapPlayers(players)
  const trophies = computeWrapTrophies(players)
  const chronicle = buildWrapChronicle(players)

  const waitingOrBusted = players.filter((p) => p.roundStatus !== 'fled')
  const fledPlayers = [...players]
    .filter((p) => p.roundStatus === 'fled')
    .sort((a, b) => (a.fledAtMs ?? 0) - (b.fledAtMs ?? 0))

  const compactCards = players.length > 8

  return (
    <div className="min-h-[100dvh] bg-gradient-to-br from-emerald-950 via-slate-950 to-rose-950 text-white flex flex-col relative overflow-x-hidden">
      {/* Pistes audio grand magasin (TV uniquement, D26) */}
      <audio
        ref={lobbyMusicRef}
        src={SELFRIDGES_LOBBY_MUSIC_URL}
        loop
        preload="auto"
      />
      <audio
        ref={actionMusicRef}
        src={SELFRIDGES_ACTION_MUSIC_URL}
        loop
        preload="auto"
      />

      {/* Neige douce sur le Salon et le Podium */}
      {(phase === 'lobby' || phase === 'result') && <Snowfall flakes={24} />}

      {/* ==================== PHASE 1 : SALON SELFRIDGES ==================== */}
      {phase === 'lobby' && (
        <div className="relative z-10 flex-1 flex flex-col max-w-[92rem] w-full mx-auto px-6 py-4 gap-4">
          <Garland bulbs={22} lit />

          {/* En-tête */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-black uppercase tracking-widest">
                <span>🎁 PARTY-GAME TV • SELFRIDGES LONDON</span>
                <span>•</span>
                <span>STOP OU ENCORE</span>
              </div>
              <h1 className="text-4xl lg:text-5xl font-black tracking-tight mt-1.5 bg-gradient-to-r from-amber-200 via-yellow-300 to-rose-200 bg-clip-text text-transparent">
                L’Emballage de trop
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <BotButtons active={bots} full={participants.length >= 15} onToggle={toggleBot} />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-bold transition"
              >
                {soundEnabled ? '🔊 Son ON' : '🔇 Muet'}
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-bold transition"
              >
                {isFullscreen ? '🗗 Quitter plein écran' : '⛶ Plein écran'}
              </button>
              <Link
                href="/host/dashboard"
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-bold transition"
              >
                🎛️ Studio
              </Link>
            </div>
          </div>

          {/* Corps principal du Salon : QR Code + Aperçu visuel + Casting */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 items-stretch">
            {/* Colonne gauche : QR code & PIN */}
            <div className="lg:col-span-4 bg-slate-900/80 border border-amber-400/30 rounded-3xl p-5 flex flex-col items-center justify-between text-center shadow-2xl">
              <div className="space-y-1">
                <div className="text-xs font-black uppercase tracking-widest text-amber-300">
                  📱 Scannez pour rejoindre le comptoir
                </div>
                <div className="text-5xl font-mono font-black tracking-[0.22em] text-white">
                  {pinCode || '------'}
                </div>
              </div>

              <div className="bg-white p-3.5 rounded-2xl shadow-xl my-3">
                {joinUrl && (
                  <Canvas
                    text={joinUrl}
                    options={{
                      errorCorrectionLevel: 'M',
                      margin: 2,
                      scale: 4,
                      width: Math.round(14 * remPx),
                    }}
                  />
                )}
              </div>

              <div className="w-full space-y-2">
                <div className="text-xs text-slate-300 break-all font-mono bg-black/40 px-3 py-1.5 rounded-lg">
                  {joinUrl}
                </div>
                <button
                  type="button"
                  disabled={participants.length === 0}
                  onClick={startMatch}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-rose-600 to-amber-500 hover:brightness-110 disabled:opacity-40 text-white font-black text-xl shadow-2xl shadow-rose-900/50 transition"
                >
                  🎁 Lancer la partie ({participants.length} joueur
                  {participants.length > 1 ? 's' : ''})
                </button>
              </div>
            </div>

            {/* Colonne droite : Règles illustrées + Casting */}
            <div className="lg:col-span-8 flex flex-col gap-4">
              {/* Carte de règles illustrée avec le paquet doré */}
              <div className="bg-gradient-to-r from-slate-900/90 via-rose-950/60 to-amber-950/70 border border-amber-400/25 rounded-3xl p-5 flex items-center gap-5 shadow-xl">
                <GiftStackGraphic layer={9} className="w-36 h-32 shrink-0 hidden sm:block" />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                  <div className="bg-black/35 border border-white/10 rounded-2xl p-3.5">
                    <div className="text-2xl mb-1">🎀</div>
                    <div className="font-black text-amber-200 text-sm">
                      1. Rufus s’emballe
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                      À chaque nouvelle couche, la valeur du paquet explose (+100 à +3 360 pts) !
                    </p>
                  </div>
                  <div className="bg-black/35 border border-white/10 rounded-2xl p-3.5">
                    <div className="text-2xl mb-1">👀</div>
                    <div className="font-black text-emerald-300 text-sm">
                      2. Observe Karen sur la TV
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                      Elle regarde la vitrine ? <strong>Fausse alerte !</strong> Elle se tourne vers le comptoir ? <strong>Fuis tout de suite !</strong>
                    </p>
                  </div>
                  <div className="bg-black/35 border border-white/10 rounded-2xl p-3.5">
                    <div className="text-2xl mb-1">⚡</div>
                    <div className="font-black text-rose-300 text-sm">
                      3. Réflexe de plus en plus serré
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                      Plus le paquet grossit, plus la fenêtre réflexe rétrécit ! Grillé = <strong>0 pt</strong> • Dernier survivant = <strong>+{STEEL_NERVES_BONUS}</strong>.
                    </p>
                  </div>
                </div>
              </div>

              {/* Liste des joueurs connectés */}
              <div className="flex-1 bg-slate-900/75 border border-white/10 rounded-3xl p-5 flex flex-col">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm font-black uppercase tracking-wider text-amber-200">
                    🛍️ Clients au rayon bijouterie ({participants.length} / 15)
                  </div>
                  <div className="text-xs text-emerald-300 font-bold">
                    5 manches express • ~1 min 15 • Zéro spoil du quiz
                  </div>
                </div>

                {participants.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-400 py-8">
                    <div className="text-5xl mb-2">🎁</div>
                    <p className="text-base font-bold text-slate-200">
                      Rufus prépare ses rubans et son papier de soie…
                    </p>
                    <p className="text-sm mt-1">
                      Scannez le QR code ou saisissez le code PIN sur votre téléphone !
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                    {participants.map((p) => {
                      const info = getParticipantIdentity(p)
                      return (
                        <div
                          key={p.id}
                          className="bg-white/10 border border-white/15 rounded-2xl p-2.5 flex items-center gap-2.5"
                        >
                          {info.avatar?.imageUrl ? (
                            <img
                              src={info.avatar.imageUrl}
                              alt={info.displayName}
                              className="w-11 h-11 rounded-full object-cover border-2 border-amber-300/70 shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-full bg-amber-500/30 flex items-center justify-center text-xl shrink-0">
                              🎁
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-black text-sm truncate">
                              {info.displayName}
                            </div>
                            {info.hasCustomName && info.characterName && (
                              <div className="text-[11px] text-amber-200/80 truncate">
                                {info.characterName}
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PHASE 2 : DÉCOMPTE ==================== */}
      {phase === 'countdown' && (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center p-8 gap-6">
          <div className="px-4 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-sm font-black uppercase tracking-widest">
            🎁 SELFRIDGES LONDON • 5 MANCHES EXPRESS
          </div>
          <h2 className="text-4xl font-black text-white">
            Pouce sur le bouton… Rufus commence à emballer !
          </h2>
          <div className="text-[10rem] leading-none font-black text-amber-300 drop-shadow-[0_0_40px_rgba(251,191,36,0.6)]">
            {countdownSec}
          </div>
          <p className="text-xl text-slate-200 max-w-2xl">
            Attends le plus possible pour faire grimper le paquet… mais fuis{' '}
            <strong className="text-rose-300">avant que Karen n’arrive au comptoir !</strong>
          </p>
        </div>
      )}

      {/* ==================== PHASE 3 : EMBALLAGE EN DIRECT + FIN DE MANCHE ==================== */}
      {(phase === 'wrapping' || phase === 'round_end') && (
        <div
          className="relative z-10 h-[100dvh] overflow-hidden flex flex-col px-5 py-3 gap-2.5 max-w-[116rem] w-full mx-auto"
          data-testid="wrap-live-arena"
        >
          {/* Bandeau supérieur compact */}
          <div className="flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <span className="px-3.5 py-1.5 rounded-xl bg-amber-500/25 border border-amber-400/50 text-amber-200 font-black text-base">
                🎁 Manche {roundNumber} / {TOTAL_WRAP_ROUNDS}
              </span>
              <span
                data-testid="wrap-layer-badge"
                className="px-3.5 py-1.5 rounded-xl bg-white/10 border border-white/15 font-black text-base"
              >
                {layerInfo.emoji} {layerInfo.label} •{' '}
                <span className="text-amber-300">
                  +{layerInfo.totalPoints.toLocaleString('fr-FR')} pts
                </span>
              </span>
            </div>

            {/* Échelle des 10 couches en direct */}
            <div className="hidden xl:flex items-center gap-1.5 flex-1 justify-center max-w-[44rem]">
              {WRAP_LAYERS.map((l) => {
                const reached = l.level <= currentLayer
                const isCurrent = l.level === currentLayer
                return (
                  <div
                    key={l.level}
                    className={`flex-1 rounded-lg py-1 px-1.5 text-center border transition-all ${
                      isCurrent
                        ? 'bg-amber-400 text-slate-950 border-white font-black scale-105 shadow-lg'
                        : reached
                          ? 'bg-amber-500/30 text-amber-100 border-amber-400/50 font-bold'
                          : 'bg-white/5 text-slate-400 border-white/10'
                    }`}
                  >
                    <div className="text-xs leading-none">{l.emoji}</div>
                    <div className="text-[10px] leading-tight mt-0.5 font-mono">
                      {l.totalPoints}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold"
              >
                {soundEnabled ? '🔊' : '🔇'}
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold"
              >
                ⛶
              </button>
              <button
                type="button"
                onClick={finishMatch}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600/80 hover:bg-rose-500 border border-rose-300/40 text-xs font-black transition"
              >
                🏁 Terminer
              </button>
            </div>
          </div>

          {/* Scène principale Selfridges */}
          <div className="relative flex-[1.25] min-h-0 rounded-3xl overflow-hidden border-2 border-amber-400/35 shadow-2xl bg-slate-950 flex items-center justify-center">
            <SelfridgesCounterScene
              layer={currentLayer}
              karenAlert={karenAlert}
              karenProximity={karenProximity}
              feintLine={feintLine}
              reflexWindowMs={reflexWindowMs}
              rufusLine={layerInfo.rufusLine}
              currentPoints={layerInfo.totalPoints}
              className="w-full h-full"
            />

            {/* Bandeau verdict en fin de manche (superposé proprement en bas de la scène) */}
            {roundBannerText && (
              <div
                data-testid="wrap-round-banner"
                className={`absolute inset-x-6 bottom-3 px-5 py-3 rounded-2xl border-2 text-center font-black text-lg shadow-2xl backdrop-blur ${
                  karenAlert === 'busted'
                    ? 'bg-rose-950/92 border-rose-400 text-rose-100'
                    : 'bg-emerald-950/92 border-emerald-400 text-emerald-100'
                }`}
              >
                {roundBannerText}
                <span className="ml-3 text-xs font-bold opacity-80">
                  {roundNumber < TOTAL_WRAP_ROUNDS
                    ? '→ Manche suivante dans quelques secondes…'
                    : '→ Direction le grand podium…'}
                </span>
              </div>
            )}
          </div>

          {/* Deux zones joueurs : Devant le comptoir (en danger) vs Sortis en sécurité */}
          <div className="grid grid-cols-2 gap-3 flex-1 min-h-0">
            {/* Zone danger / grillés */}
            <div
              className={`rounded-3xl border-2 p-3 flex flex-col min-h-0 transition-colors ${
                karenAlert === 'busted' || karenAlert === 'spotting'
                  ? 'bg-rose-950/80 border-rose-500/80'
                  : karenAlert === 'feint'
                    ? 'bg-amber-950/65 border-amber-400/65'
                    : 'bg-slate-900/80 border-amber-400/25'
              }`}
            >
              <div className="flex items-center justify-between mb-2 shrink-0">
                <div className="font-black text-sm uppercase tracking-wider text-amber-200">
                  {karenAlert === 'busted'
                    ? `🚨 Grillés devant le comptoir (${waitingOrBusted.length})`
                    : `😰 Encore devant le comptoir (${waitingOrBusted.length})`}
                </div>
                {karenAlert === 'spotting' && (
                  <span className="px-3 py-0.5 rounded-full bg-red-500 text-white text-xs font-black animate-pulse">
                    👀 ELLE REGARDE ICI ! FUIS !
                  </span>
                )}
                {karenAlert === 'feint' && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-300 text-slate-950 text-xs font-black">
                    🧣 Elle regarde la vitrine…
                  </span>
                )}
              </div>

              <div
                className={`grid gap-2 overflow-y-auto content-start ${
                  compactCards
                    ? 'grid-cols-3 lg:grid-cols-4'
                    : 'grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {waitingOrBusted.map((p) => {
                  const info = getParticipantIdentity({
                    nickname: p.nickname,
                    avatar_id: p.avatarId,
                  })
                  const isBustedPlayer = p.roundStatus === 'busted'
                  const sweating = !isBustedPlayer && currentLayer >= 4
                  return (
                    <div
                      key={p.participantId}
                      data-testid={`wrap-player-${p.participantId}`}
                      data-status={p.roundStatus}
                      className={`rounded-2xl border p-2 flex items-center gap-2.5 transition-all ${
                        isBustedPlayer
                          ? 'bg-rose-900/70 border-rose-400/80'
                          : 'bg-white/10 border-white/15'
                      }`}
                    >
                      <div className="relative shrink-0">
                        {info.avatar?.imageUrl ? (
                          <img
                            src={info.avatar.imageUrl}
                            alt={info.displayName}
                            className={`rounded-full object-cover border-2 ${
                              compactCards ? 'w-9 h-9' : 'w-11 h-11'
                            } ${isBustedPlayer ? 'border-rose-400 grayscale' : 'border-amber-300'}`}
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-amber-500/30 flex items-center justify-center">
                            🎁
                          </div>
                        )}
                        {sweating && (
                          <span className="wrap-sweat-drop absolute -top-1 -right-1 text-sm">
                            💦
                          </span>
                        )}
                        {isBustedPlayer && (
                          <span className="absolute -bottom-1 -right-1 text-sm">
                            😱
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-black text-sm truncate">
                          {info.displayName}
                        </div>
                        <div className="text-xs font-bold">
                          {isBustedPlayer ? (
                            <span className="text-rose-200">🚨 GRILLÉ • 0 pt</span>
                          ) : (
                            <span className="text-amber-300">
                              Total : {p.totalScore.toLocaleString('fr-FR')} pts
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Zone sortis en sécurité */}
            <div className="rounded-3xl border-2 bg-emerald-950/55 border-emerald-400/40 p-3 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-2 shrink-0">
                <div className="font-black text-sm uppercase tracking-wider text-emerald-300">
                  🏃‍♂️ Sortis avec le paquet ({fledPlayers.length})
                </div>
                <span className="text-xs text-emerald-200/80 font-bold">
                  Points sécurisés !
                </span>
              </div>

              <div
                className={`grid gap-2 overflow-y-auto content-start ${
                  compactCards
                    ? 'grid-cols-3 lg:grid-cols-4'
                    : 'grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {fledPlayers.map((p) => {
                  const info = getParticipantIdentity({
                    nickname: p.nickname,
                    avatar_id: p.avatarId,
                  })
                  const isSteel = steelNervesIds.includes(p.participantId)
                  return (
                    <div
                      key={p.participantId}
                      data-testid={`wrap-player-${p.participantId}`}
                      data-status={p.roundStatus}
                      className={`rounded-2xl border p-2 flex items-center gap-2.5 ${
                        isSteel
                          ? 'bg-amber-500/25 border-amber-300 shadow-lg'
                          : 'bg-emerald-900/50 border-emerald-400/45'
                      }`}
                    >
                      {info.avatar?.imageUrl ? (
                        <img
                          src={info.avatar.imageUrl}
                          alt={info.displayName}
                          className={`rounded-full object-cover border-2 border-emerald-300 shrink-0 ${
                            compactCards ? 'w-9 h-9' : 'w-11 h-11'
                          }`}
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-emerald-500/30 flex items-center justify-center shrink-0">
                          ✅
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-black text-sm truncate">
                          {info.displayName}
                        </div>
                        <div className="text-xs font-black text-emerald-200">
                          +{p.roundScore.toLocaleString('fr-FR')} pts
                          {isSteel && (
                            <span className="ml-1 text-amber-300">
                              🧊 +{STEEL_NERVES_BONUS}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PHASE 4 : GRAND PODIUM SELFRIDGES ==================== */}
      {phase === 'result' && (
        <div className="relative z-10 flex-1 flex flex-col max-w-[96rem] w-full mx-auto px-6 py-5 gap-5">
          {width > 0 && height > 0 && (
            <Confetti width={width} height={height} recycle={false} numberOfPieces={280} />
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-black uppercase tracking-widest text-amber-300">
                🎁 SELFRIDGES LONDON • RÉSULTATS FINAUX
              </div>
              <h1 className="text-4xl lg:text-5xl font-black bg-gradient-to-r from-amber-200 via-yellow-300 to-rose-200 bg-clip-text text-transparent">
                Le Grand Podium de l’Emballage de trop
              </h1>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={startMatch}
                className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-600 hover:brightness-110 font-black text-sm shadow-xl transition"
              >
                🔄 Rejouer (mêmes joueurs)
              </button>
              <button
                type="button"
                onClick={returnToLobby}
                className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 font-bold text-sm transition"
              >
                🏠 Retour au salon
              </button>
              <Link
                href="/host/dashboard"
                className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 font-bold text-sm transition"
              >
                🎛️ Studio
              </Link>
            </div>
          </div>

          {/* Podium Top 3 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            {[1, 0, 2].map((rankIdx) => {
              const p = rankedPlayers[rankIdx]
              if (!p) return <div key={rankIdx} />
              const info = getParticipantIdentity({
                nickname: p.nickname,
                avatar_id: p.avatarId,
              })
              const medal = rankIdx === 0 ? '🥇' : rankIdx === 1 ? '🥈' : '🥉'
              const cardStyle =
                rankIdx === 0
                  ? 'bg-gradient-to-b from-amber-500/35 to-amber-950/80 border-amber-300 py-7'
                  : rankIdx === 1
                    ? 'bg-gradient-to-b from-slate-400/25 to-slate-900/80 border-slate-300/60 py-5'
                    : 'bg-gradient-to-b from-orange-700/25 to-slate-900/80 border-orange-400/50 py-4'
              return (
                <div
                  key={p.participantId}
                  className={`rounded-3xl border-2 px-5 text-center shadow-2xl flex flex-col items-center gap-2 ${cardStyle}`}
                >
                  <div className="text-4xl">{medal}</div>
                  {info.avatar?.imageUrl && (
                    <img
                      src={info.avatar.imageUrl}
                      alt={info.displayName}
                      className={`${rankIdx === 0 ? 'w-24 h-24' : 'w-18 h-18'} rounded-full object-cover border-4 border-amber-300 shadow-lg`}
                    />
                  )}
                  <div className="text-2xl font-black">{info.displayName}</div>
                  <div className="text-3xl font-black text-amber-300 font-mono">
                    {p.totalScore.toLocaleString('fr-FR')} pts
                  </div>
                  <div className="text-xs text-slate-300">
                    Record : {p.bestSingleHaul.toLocaleString('fr-FR')} pts •{' '}
                    {p.bustedCount} grillé{p.bustedCount > 1 ? 's' : ''}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Chronique + Trophées + Classement complet */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-slate-900/80 border border-amber-400/30 rounded-3xl p-5">
                <div className="text-xs font-black uppercase tracking-widest text-amber-300 mb-1.5">
                  📰 La Chronique du Comptoir Selfridges
                </div>
                <p className="text-base text-slate-100 leading-relaxed font-medium">
                  {chronicle}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {trophies.map((t) => (
                  <div
                    key={t.id}
                    className="bg-white/10 border border-white/15 rounded-2xl p-4 flex items-start gap-3"
                  >
                    <div className="text-3xl shrink-0">{t.icon}</div>
                    <div className="min-w-0">
                      <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                        {t.title}
                      </div>
                      <div className="font-black text-base text-white truncate">
                        {t.winnerName}
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                        {t.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-900/80 border border-white/15 rounded-3xl p-5">
              <div className="text-xs font-black uppercase tracking-widest text-amber-300 mb-3">
                🏆 Classement complet
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {rankedPlayers.map((p, idx) => {
                  const info = getParticipantIdentity({
                    nickname: p.nickname,
                    avatar_id: p.avatarId,
                  })
                  return (
                    <div
                      key={p.participantId}
                      className="flex items-center justify-between gap-3 bg-white/5 border border-white/10 rounded-xl px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 text-center font-black text-amber-300 text-sm">
                          #{idx + 1}
                        </span>
                        {info.avatar?.imageUrl && (
                          <img
                            src={info.avatar.imageUrl}
                            alt={info.displayName}
                            className="w-8 h-8 rounded-full object-cover border border-white/30"
                          />
                        )}
                        <span className="font-bold text-sm truncate">
                          {info.displayName}
                        </span>
                      </div>
                      <div className="font-mono font-black text-amber-200 text-sm shrink-0">
                        {p.totalScore.toLocaleString('fr-FR')} pts
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
