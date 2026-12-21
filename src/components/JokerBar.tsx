import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import {
  attackKindLabel,
  effects,
  fastestBonus,
  inventory,
  race,
  Round,
  speedBonusLabel,
} from '@/jokers'

const positions = {
  bet: '0 0',
  attack: '100% 0',
  shield: '0 100%',
  half: '100% 100%',
}

function Item({ kind }: { kind: keyof typeof positions }) {
  return (
    <span
      aria-hidden
      className="inline-block w-10 h-10 align-middle shrink-0 drop-shadow-lg"
      style={{
        backgroundImage: 'url(/jokers.webp)',
        backgroundSize: '200% 200%',
        backgroundPosition: positions[kind],
      }}
    />
  )
}

export function JokerRules({ first = false }: { first?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        className="fixed bottom-4 left-4 z-50 bg-violet-700 hover:bg-violet-600 text-white rounded-xl px-5 py-3 font-black shadow-xl border border-violet-300 transition"
        onClick={() => ref.current?.showModal()}
      >
        🏁 Règles des jokers · hors classement
      </button>
      <dialog
        aria-label="Règles des jokers"
        ref={ref}
        className="w-[92vw] max-w-5xl rounded-3xl bg-slate-950 text-white backdrop:bg-slate-950/90 p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-4xl font-black italic text-amber-300">
            À vos jokers !
          </h2>
          <Link
            href="/jokers"
            target="_blank"
            className="text-sm font-bold text-violet-300 hover:text-white underline"
          >
            📖 Ouvrir la page complète des règles (/jokers)
          </Link>
        </div>
        <p className="my-4 text-lg text-slate-200">
          Après chaque manche (sauf la dernière), regardez le thème annoncé.
          Jouez un joker sur votre téléphone ou passez. Vous commencez avec un
          exemplaire des quatre objets de base.
        </p>
        <div className="grid sm:grid-cols-2 gap-3 text-base">
          <div className="rounded-2xl bg-amber-950 p-4">
            <Item kind="bet" /> <b>Pari</b>
            <br />
            ×1,5 si juste, ×2 dans les 2 premières secondes des choix. −500
            points si faux ou sans réponse.
          </div>
          <div className="rounded-2xl bg-rose-950 p-4">
            <Item kind="attack" /> <b>Fusée</b>
            <br />
            Bloquez un adversaire pendant 3 secondes. La couronne indique qui
            mène la course.
          </div>
          <div className="rounded-2xl bg-violet-950 p-4">
            <Item kind="half" /> <b>50/50</b>
            <br />
            Gardez deux choix. {first ? 'Un seul ticket pour toute la partie. Le gagnant reçoit un indice sur la prochaine piste.' :
              'Si vous êtes seul à trouver, vous gagnez un ticket (jusqu’à deux en réserve).'}
          </div>
          <div className="rounded-2xl bg-cyan-950 p-4">
            <Item kind="shield" /> <b>Bouclier</b>
            <br />
            Renvoyez toutes les attaques (Fusée, Sablier, Banane, Onde) une
            fois, même après un autre joker. 5 secondes de riposte à la clôture.
          </div>
        </div>
        <div className="mt-3 rounded-2xl bg-emerald-950/80 border border-emerald-400/30 p-4 text-base">
          <b className="text-emerald-300">
            ⚡ Bonus du plus rapide (à chaque manche sauf la dernière) :
          </b>{' '}
          le joueur le plus rapide parmi les bonnes réponses tire au sort un
          objet bonus <b>à jouer tout de suite</b> (non conservable) :{' '}
          <b>⏱️ Sablier</b> (la cible n’a que 8 s pour répondre),{' '}
          <b>🍌 Peau de banane</b> (boutons inversés et couleurs mélangées) ou{' '}
          <b>🍄 Champi</b> (seconde chance à 500 pts en cas d’erreur).
        </div>
        <div className="mt-3 flex gap-4 items-center text-base text-lime-200">
          <Image unoptimized src="/onde.webp" alt="" width={80} height={80} />
          <div>
            <b>Onde de choc</b> · Dans le dernier tiers, un joueur tiré au sort
            dans la moitié basse bloque tous ses adversaires 3 s <b>et</b> gagne
            un Boost Étoile (+500 pts si bonne réponse).
          </div>
        </div>
        <form method="dialog" className="text-right mt-4">
          <button className="rounded-xl bg-violet-600 hover:bg-violet-500 px-6 py-3 font-bold">
            Retour au salon
          </button>
        </form>
      </dialog>
    </>
  )
}

type Player = { id: string; nickname: string }
type Props = {
  first?: boolean
  total: number
  players: Player[]
  history: Round[]
  theme: string
}

export function JokerTV({
  first,
  players,
  history,
  theme,
  countdown,
  total,
}: Props & { countdown: number }) {
  const round = history[history.length - 1]
  const { drop, leader } = race(history, total)
  const name = (id?: string) => players.find((p) => p.id === id)?.nickname
  const wave = players.find((p) => effects(round, p.id).action === 'wave')
  const winner = players.find((p) => inventory(history, p.id, first).earned)
  const fastest = fastestBonus(round)

  const announcements: string[] = []
  for (const p of players) {
    const fx = effects(round, p.id)
    if (fx.action?.startsWith('attack:')) {
      const target = players.find((t) => t.id === fx.action!.slice(7))
      if (target) {
        const targetFx = effects(round, target.id)
        announcements.push(
          targetFx.shielded
            ? `${target.nickname} 🛡️ ↩ ${p.nickname}`
            : `${p.nickname} 🎯 → ${target.nickname}`,
        )
      }
    } else if (fx.action?.startsWith('hourglass:')) {
      const target = players.find((t) => t.id === fx.action!.slice(10))
      if (target) {
        const targetFx = effects(round, target.id)
        announcements.push(
          targetFx.shielded
            ? `${target.nickname} 🛡️ ↩ ⏱️ ${p.nickname}`
            : `${p.nickname} ⏱️ envoie un Sablier à ${target.nickname} !`,
        )
      }
    } else if (fx.action?.startsWith('banana:')) {
      const target = players.find((t) => t.id === fx.action!.slice(7))
      if (target) {
        const targetFx = effects(round, target.id)
        announcements.push(
          targetFx.shielded
            ? `${target.nickname} 🛡️ ↩ 🍌 ${p.nickname}`
            : `${p.nickname} 🍌 glisse une Peau de banane à ${target.nickname} !`,
        )
      }
    } else if (fx.action === 'mushroom') {
      announcements.push(`${p.nickname} 🍄 croque un Champi !`)
    }
    if (wave && p.id !== wave.id && fx.shielded) {
      announcements.push(`${p.nickname} 🛡️ ↩ ${wave.nickname}`)
    }
  }

  return (
    <div className="shrink-0 bg-indigo-950 text-white px-6 py-3 flex items-center justify-between gap-5">
      <div>
        <div className="text-xs font-black uppercase tracking-widest text-violet-300">
          Prochaine manche
        </div>
        <div className="text-2xl font-black">{theme}</div>
      </div>
      <div className="flex items-center -space-x-1">
        {wave || drop ? (
          <Image unoptimized src="/onde.webp" alt="" width={64} height={64} />
        ) : (
          <>
            <Item kind="bet" />
            <Item kind="attack" />
            <Item kind="shield" />
            <Item kind="half" />
          </>
        )}
      </div>
      <div className="flex-1 text-center font-bold space-y-0.5">
        {wave ? (
          <div className="text-lime-300">
            ⚡ {wave.nickname} déclenche l’Onde de choc · 3 s pour tous + Boost
            Étoile (+500)
          </div>
        ) : (
          drop && (
            <div className="text-lime-300">
              🎁 {name(drop)} décroche l’Onde de choc !
            </div>
          )
        )}
        {fastest && (
          <div className="text-emerald-300">
            🏎️ Plus rapide : {name(fastest.participantId)} gagne{' '}
            {speedBonusLabel(fastest.bonus)} (à jouer tout de suite !)
          </div>
        )}
        {winner && (
          <div className="text-amber-300">
            ⭐ {winner.nickname} a donné la seule bonne réponse · +1 joker 50/50
          </div>
        )}
        <div className="text-white">
          {announcements.length
            ? announcements.join('　•　')
            : wave
              ? ''
              : '👑 ' + name(leader) + ' en tête · À vos jokers !'}
        </div>
      </div>
      <div className="text-lg font-black text-cyan-200">
        {countdown > 0
          ? '🛡️ Riposte · ' + countdown + ' s'
          : round.filter((p) => p.text_answer && p.text_answer !== '+shield')
              .length +
            ' / ' +
            players.length +
            ' prêts'}
      </div>
    </div>
  )
}

export function JokerHand({
  first,
  players,
  history,
  theme,
  id,
  questionId,
  gameId,
  sessionId,
  total,
}: Props & {
  gameId: string
  sessionId: string
  id: string
  questionId: string
}) {
  const [target, setTarget] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const round = history[history.length - 1]
  const stock = inventory(history, id, first)
  const { leader, available, drop } = race(history, total)
  const { action, incomingHits, reflectedHits, shielded, closed } = effects(
    round,
    id,
  )
  const playerName = (pid: string) =>
    players.find((p) => p.id === pid)?.nickname || 'Un adversaire'
  const canShield = stock.shield && incomingHits.length > 0 && !closed
  const hasTargetedAttack =
    players.length > 1 &&
    (stock.attack || stock.hourglass > 0 || stock.banana > 0)
  const counterButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (canShield) counterButton.current?.scrollIntoView({ block: 'nearest' })
  }, [canShield])
  const play = async (value: string) => {
    if (saving) return
    setSaving(true)
    const response = await fetch('/api/jokers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameId,
        playerId: id,
        sessionId,
        questionId,
        action: value,
      }),
    }).catch(() => null)
    setMessage(
      response?.ok
        ? 'Choix reçu ✓'
        : response?.status === 409
          ? 'Choix déjà clôturé'
          : 'Envoi impossible, réessaie.',
    )
    setSaving(false)
  }
  const targetName = (prefixLen: number) =>
    players.find((p) => p.id === action?.slice(prefixLen))?.nickname
  const label =
    action === 'bet'
      ? '⚡ Pari engagé (×1,5 / ×2)'
      : action === 'half'
        ? '✂️ 50/50 activé'
        : action === 'mushroom'
          ? '🍄 Champi Seconde chance prêt !'
          : action === 'wave'
            ? '⚡ Onde de choc lancée !'
            : action?.startsWith('attack:')
              ? '🎯 Fusée · ' + targetName(7)
              : action?.startsWith('hourglass:')
                ? '⏱️ Sablier · ' + targetName(10)
                : action?.startsWith('banana:')
                  ? '🍌 Peau de banane · ' + targetName(7)
                  : 'Tour passé'
  const card =
    'min-h-12 rounded-xl px-2 py-2 font-bold disabled:opacity-40 active:scale-95'

  return (
    <section className="w-full max-w-lg sm:max-w-xl rounded-2xl bg-indigo-950 border border-violet-400/40 text-white p-3.5 sm:p-4 text-center space-y-2.5 shrink-0">
      <div className="text-xs font-bold tracking-widest uppercase text-violet-300">
        Prochaine manche
      </div>
      <h3 className="text-xl font-black">{theme}</h3>
      {stock.earnedSpeedBonus && (
        <div className="rounded-xl bg-emerald-900/70 border border-emerald-400/50 px-3 py-2 text-emerald-100 font-bold text-sm">
          <div>
            🏎️ Plus rapide ! Bonus gagné :{' '}
            {speedBonusLabel(stock.earnedSpeedBonus)}
          </div>
          {!action && (
            <div className="text-xs font-medium text-emerald-200/90 mt-0.5">
              À jouer tout de suite (non conservé pour la suite).
            </div>
          )}
        </div>
      )}
      {stock.earned && (
        <p className="text-amber-300 font-bold text-sm">
          Seule bonne réponse ! +1 joker 50/50
        </p>
      )}
      {leader === id && players.length > 1 && (
        <div className="text-sm text-amber-200">
          👑 Tu es en tête, surveille les attaques !
        </div>
      )}
      {drop === id && (
        <div className="text-lime-300 font-bold">
          🎁 Tu as gagné l’Onde de choc !
        </div>
      )}
      {incomingHits.length > 0 &&
        (shielded ? (
          <div
            role="status"
            className="rounded-xl bg-cyan-950/90 border-2 border-cyan-400/80 p-3 text-sm text-cyan-50 space-y-1 shadow-lg"
          >
            <div className="font-black text-cyan-200">
              🛡️ Bouclier réussi · Attaque renvoyée !
            </div>
            <ul className="text-xs text-cyan-100 space-y-0.5">
              {incomingHits.map((hit) => (
                <li key={`${hit.source.id}-${hit.kind}`}>
                  {playerName(hit.source.participant_id)} récupère son propre coup :{' '}
                  <b>{attackKindLabel(hit.kind)}</b>
                </li>
              ))}
            </ul>
            <div className="text-xs font-semibold text-emerald-300">
              Tu es protégé pour la prochaine manche !
            </div>
          </div>
        ) : (
          <div
            role="status"
            className="rounded-xl bg-rose-950/95 border-2 border-rose-400/80 p-3 text-sm text-rose-50 space-y-1.5 shadow-lg"
          >
            <div className="font-black text-rose-200">
              🚨 Sale coup reçu !
            </div>
            <ul className="text-xs sm:text-sm text-white space-y-0.5">
              {incomingHits.map((hit) => (
                <li key={`${hit.source.id}-${hit.kind}`}>
                  <b>{playerName(hit.source.participant_id)}</b> t’envoie :{' '}
                  <span className="font-bold text-amber-200">
                    {attackKindLabel(hit.kind)}
                  </span>
                </li>
              ))}
            </ul>
            {canShield ? (
              <button
                className={card + ' block w-full mt-2 bg-cyan-600 hover:bg-cyan-500 text-white border border-cyan-300/60'}
                disabled={saving}
                ref={counterButton}
                onClick={() => play('shield')}
              >
                <Item kind="shield" /> Renvoyer avec mon bouclier
              </button>
            ) : (
              <div className="text-xs text-rose-200">
                {closed
                  ? 'Riposte clôturée · cet effet s’appliquera à la prochaine manche.'
                  : 'Bouclier déjà utilisé · cet effet s’appliquera à la prochaine manche.'}
              </div>
            )}
          </div>
        ))}
      {reflectedHits.length > 0 && (
        <div
          role="status"
          className="rounded-xl bg-amber-950/90 border-2 border-amber-400/80 p-3 text-sm text-amber-50 space-y-1 shadow-lg"
        >
          <div className="font-black text-amber-300">
            🪃 Bouclier adverse ! Ton coup est renvoyé !
          </div>
          <ul className="text-xs sm:text-sm text-amber-100 space-y-0.5">
            {reflectedHits.map((hit) => (
              <li key={`${hit.target.id}-${hit.kind}`}>
                <b>{playerName(hit.target.participant_id)}</b> s’est protégé : tu subis{' '}
                <b>{attackKindLabel(hit.kind)}</b> à la prochaine manche.
              </li>
            ))}
          </ul>
        </div>
      )}
      {action ? (
        <div className="font-bold text-cyan-200">{label}</div>
      ) : (
        <fieldset disabled={saving} className="space-y-2 text-sm">
          <legend className="text-slate-300 w-full">
            Un joker pour la prochaine manche
          </legend>
          {available === id && (
            <button
              className={
                card +
                ' flex items-center justify-center w-full gap-3 bg-lime-300 text-slate-950'
              }
              onClick={() => play('wave')}
            >
              <Image
                unoptimized
                src="/onde.webp"
                alt=""
                width={50}
                height={50}
              />
              <span>
                Onde de choc · +500 pts
                <br />
                Bloquer tous les adversaires 3 s
              </span>
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={!stock.bet}
              className={card + ' bg-amber-400 text-slate-950'}
              onClick={() => play('bet')}
            >
              <Item kind="bet" /> Pari ×1,5
              <br />
              <small>×2 en 2 s · −500 si faux</small>
            </button>
            <button
              disabled={stock.half < 1}
              className={card + ' bg-violet-600'}
              onClick={() => play('half')}
            >
              <Item kind="half" /> 50/50 · {stock.half}
              <br />
              <small>Deux choix au lieu de quatre</small>
            </button>
          </div>
          {stock.mushroom > 0 && (
            <button
              className={card + ' w-full bg-emerald-600 text-white border border-emerald-300/60'}
              onClick={() => play('mushroom')}
            >
              🍄 Champi 2e chance · immédiat
              <br />
              <small>Un 2e essai à 500 pts en cas d’erreur</small>
            </button>
          )}
          {hasTargetedAttack && (
            <div className="space-y-2 pt-1">
              <select
                aria-label="Adversaire"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="bg-slate-900 rounded-xl px-3 py-2.5 w-full text-white font-bold"
              >
                <option value="">Choisir une cible</option>
                {players
                  .filter((p) => p.id !== id)
                  .map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.id === leader ? '👑 ' : ''}
                      {p.nickname}
                    </option>
                  ))}
              </select>
              <div className="flex flex-wrap gap-2">
                {stock.attack && (
                  <button
                    className={card + ' flex-1 bg-rose-600'}
                    disabled={!target}
                    onClick={() => play('attack:' + target)}
                  >
                    <Item kind="attack" /> Bloquer 3 s
                  </button>
                )}
                {stock.hourglass > 0 && (
                  <button
                    className={card + ' flex-1 bg-orange-600 border border-orange-300/60'}
                    disabled={!target}
                    onClick={() => play('hourglass:' + target)}
                  >
                    ⏱️ Sablier 8 s · immédiat
                  </button>
                )}
                {stock.banana > 0 && (
                  <button
                    className={card + ' flex-1 bg-yellow-400 text-slate-950 border border-yellow-200'}
                    disabled={!target}
                    onClick={() => play('banana:' + target)}
                  >
                    🍌 Banane · immédiat
                  </button>
                )}
              </div>
            </div>
          )}
          <button
            className={card + ' w-full bg-white/10'}
            onClick={() => play('pass')}
          >
            Passer
          </button>
        </fieldset>
      )}
      {!canShield && !shielded && (
        <p className="text-xs text-cyan-200">
          {stock.shield ? (
            <>
              <Item kind="shield" /> Riposte disponible même après avoir joué.
            </>
          ) : (
            'Bouclier déjà utilisé'
          )}
        </p>
      )}
      {message && (
        <div role="status" className="text-sm">
          {message}
        </div>
      )}
    </section>
  )
}
