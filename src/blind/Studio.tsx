'use client'

import { useEffect, useState } from 'react'
import { defaults, families, levels, MixSettings, scoringModes, validSettings } from './mix'

const storageKey = 'quiz_blind_mix'
const field = 'mt-1.5 w-full rounded-xl bg-slate-950/80 border border-white/20 px-3 h-12 text-white font-semibold focus:outline-none focus:ring-2 focus:ring-teal-300'
const help = {
  easy: 'Retrouvez l’artiste parmi quatre interprètes.',
  normal: 'Retrouvez le titre parmi quatre morceaux du même univers.',
  hard: 'Départagez quatre titres du même artiste.',
}

function readLocal() {
  try {
    const { settings, recent } = JSON.parse(localStorage.getItem(storageKey) || '{}')
    return {
      settings: validSettings(settings) ? settings : defaults,
      recent: Array.isArray(recent) ? recent.filter(Number.isSafeInteger).slice(-2000) : [],
    }
  } catch {
    return { settings: defaults, recent: [] }
  }
}

export default function BlindStudio({ onUnlock }: { onUnlock: () => void }) {
  const [settings, setSettings] = useState<MixSettings>(defaults)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [maxByFamily, setMaxByFamily] = useState<Record<string, number>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)
  const { family, level, scoring, seconds, count, jokers } = settings
  const oral = scoring === 'oral'
  const maxCount = maxByFamily[family] ? Math.max(2, maxByFamily[family]) : 30

  useEffect(() => {
    setSettings(readLocal().settings)
    if (location.hash === '#blind-test') {
      setExpanded(true)
      document.getElementById('blind-test')?.scrollIntoView()
    }
    fetch('/api/blind-test').then(r => r.json()).then(data => {
      if (data?.maxByFamily && typeof data.maxByFamily === 'object') {
        setMaxByFamily(data.maxByFamily)
      }
      setCounts(data)
    }).catch(() => {})
  }, [])

  const launch = async (asDefi = false) => {
    setError('')
    setBusy(true)
    const { recent } = readLocal()
    const save = (tracks: number[]) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ settings, recent: tracks.slice(-2000) }))
      } catch { /* Navigation privée. La partie reste jouable. */ }
    }
    try {
      const response = await fetch('/api/blind-test', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings, recent, defi: asDefi }),
      })
      if (response.status === 401) {
        save(recent)
        location.hash = 'blind-test'
        onUnlock()
        return
      }
      const result = await response.json()
      if (!response.ok) throw Error(result.error)
      save([...recent, ...result.tracks])
      window.location.assign(
        asDefi ? '/defi/' + result.id : oral ? '/oral/' + result.id + '?tv=1' : '/host/game/' + result.id
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tirage impossible, réessayez.')
      setBusy(false)
    }
  }

  return (
    <section id="blind-test" className="scroll-mt-4 rounded-3xl border border-teal-300/30 bg-gradient-to-br from-teal-950 via-slate-900 to-indigo-950 p-5 sm:p-6">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div className="flex gap-4 items-center">
          <div aria-hidden className="hidden sm:flex items-center gap-1">
            {[14, 28, 44, 24, 36, 54, 30, 18].map(h =>
              <span key={h} style={{ height: h }} className="w-1.5 rounded-full bg-gradient-to-b from-teal-200 to-teal-500" />
            )}
          </div>
          <div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">Blind test <span className="text-teal-300">à la carte</span></h2>
            <p className="mt-1 text-sm text-slate-200">
              {counts.all && counts.all.toLocaleString('fr-FR') + ' titres · '}Nouveau tirage à chaque partie · Avec ou sans Jokers
            </p>
          </div>
        </div>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
          className="rounded-xl bg-teal-300 px-5 py-3 font-black text-slate-950 hover:bg-teal-200">
          {expanded ? 'Réduire' : 'Configurer le blind test'}
        </button>
      </div>
      {expanded && <form onSubmit={e => { e.preventDefault(); launch() }} className="mt-5 border-t border-white/10 pt-5">
        <fieldset disabled={busy} className="grid gap-4 text-sm text-slate-200 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr_1fr]">
          <label>Thème
            <select className={field} value={family} onChange={e => {
              const nextFamily = e.target.value as MixSettings['family']
              const nextMax = maxByFamily[nextFamily] ? Math.max(2, maxByFamily[nextFamily]) : 30
              setSettings({ ...settings, family: nextFamily, count: Math.min(count || 10, nextMax) })
            }}>
              {Object.entries(families).map(([v, name]) => (
                <option key={v} value={v}>
                  {name}{maxByFamily[v] ? ` (${maxByFamily[v]} max)` : ''}
                </option>
              ))}
            </select>
          </label>
          <label>Difficulté
            <select className={field} value={level} onChange={e => setSettings({ ...settings, level: e.target.value as MixSettings['level'] })}>
              {Object.entries(levels).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
            </select>
          </label>
          <label>Questions (2 à {maxCount})
            <input required type="number" min={2} max={maxCount} className={field} value={count || ''}
              onChange={e => setSettings({ ...settings, count: Number(e.target.value) })} />
          </label>
          <label>Mode de score
            <select className={field} value={scoring} onChange={e => setSettings({
              ...settings, scoring: e.target.value as MixSettings['scoring'],
              jokers: e.target.value === 'oral' ? false : jokers,
            })}>
              {Object.entries(scoringModes).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
            </select>
          </label>
          {!oral && <label>Temps de réponse
            <select value={seconds} className={field} onChange={e => setSettings({ ...settings, seconds: Number(e.target.value) as 20 | 30 })}>
              <option value="20">20 secondes</option>
              <option value="30">30 secondes</option>
            </select>
          </label>}
        </fieldset>
        <p className="mt-4 text-sm text-teal-100" aria-live="polite">
          {oral ? 'Buzzez et donnez ' + (level === 'easy' ? 'l’artiste' : 'le titre') + ' à voix haute. Un arbitre volontaire valide (+1 000) ou redonne la main aux autres.' : help[level]} {oral ? '' : scoring === 'first'
            ? 'La première bonne réponse rapporte 1 000 points de base et clôt la manche.'
            : 'Chacun peut marquer 1 000 points et jusqu’à 25 points de vitesse.'}
        </p>
        <div className="mt-5 flex flex-wrap gap-4 items-center justify-between">
          {!oral && <label className="flex items-center gap-2 font-bold cursor-pointer">
            <input type="checkbox" className="h-5 w-5 accent-teal-300" checked={jokers} disabled={busy}
              onChange={e => setSettings({ ...settings, jokers: e.target.checked })} />
            Jokers « Mario Kart »
          </label>}
          <span className="text-sm text-slate-300">{oral ? 'QR commun · 1 arbitre · Sans Jokers' : '5 s d’écoute avant les choix'} · Hors classement</span>
          <div className="flex flex-wrap gap-2">
            {!oral && (
              <button
                type="button"
                disabled={busy}
                onClick={() => launch(true)}
                title="Duel synchronisé 1v1 sur 2 téléphones, sans TV et sans joker"
                className="rounded-xl bg-rose-500/25 border border-rose-400/40 px-4 py-3 font-black text-rose-100 hover:bg-rose-500/35 disabled:opacity-70"
              >
                ⚔️ Défi 1v1
              </button>
            )}
            <button disabled={busy} className="rounded-xl bg-teal-300 px-5 py-3 font-black text-slate-950 hover:bg-teal-200 disabled:opacity-70">
              {busy ? 'Vérification des extraits…' : '▶ Lancer le blind test'}
            </button>
          </div>
        </div>
        {error && <p role="alert" className="mt-3 text-rose-200">{error}</p>}
      </form>}
    </section>
  )
}
