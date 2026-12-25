'use client'

import { useEffect, useState } from 'react'
import { STUDIO_LOCKED } from '@/studioDb'
import { levels as views, perScene } from '@/observation/scene'
import { allSubjects, cultureLevels, defaults, Generator, generators, maxScenes, maximum, perSubject, Settings, Subject, subjects, validRecent, validSettings } from './settings'

const colors = ['bg-amber-300', 'bg-sky-400', 'bg-pink-400', 'bg-emerald-400', 'bg-orange-400', 'bg-violet-400']
const field = 'mt-1.5 w-full h-11 rounded-xl bg-slate-950/70 border border-white/20 px-3 text-white font-bold'
const storageKey = (kind: Generator) => 'quiz_' + kind

function readLocal(kind: Generator): { settings: Settings, recent: string[] } {
  try {
    const { settings, recent } = JSON.parse(localStorage.getItem(storageKey(kind)) || '{}')
    return {
      settings: validSettings(settings) && settings.kind === kind ? settings : defaults(kind),
      recent: validRecent(recent) ? recent : [],
    }
  } catch {
    return { settings: defaults(kind), recent: [] }
  }
}

export default function QuizStudio({ kind }: { kind: Generator }) {
  const { title, anchor } = generators[kind]
  const [settings, setSettings] = useState(() => defaults(kind))
  const [expanded, setExpanded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const culture = settings.kind === 'culture_mix'
  const observe = settings.kind === 'observe_mix'
  const limit = maximum(settings)
  const button = 'rounded-xl px-4 py-3 font-black text-slate-950 disabled:opacity-60 ' +
    (observe ? 'bg-teal-300 hover:bg-teal-200' : culture ? 'bg-amber-300 hover:bg-amber-200' : 'bg-violet-300 hover:bg-violet-200')

  useEffect(() => {
    setSettings(readLocal(kind).settings)
    if (location.hash === '#' + anchor) {
      setExpanded(true)
      document.getElementById(anchor)?.scrollIntoView()
    }
  }, [anchor, kind])

  function changeTopics(topics: Subject[]) {
    if (!culture) return
    const next = { ...settings, topics }
    setSettings({ ...next, count: topics.length ? Math.min(settings.count, maximum(next)) : settings.count })
  }

  async function launch(asDefi = false) {
    if (!validSettings(settings) || busy) return
    setError('')
    setBusy(true)
    const { recent } = readLocal(kind)
    function save(ids: string[]) {
      try {
        localStorage.setItem(storageKey(kind), JSON.stringify({ settings, recent: ids.slice(-256) }))
      } catch { /* La navigation privée ne bloque pas la partie. */ }
    }
    try {
      const response = await fetch('/api/quiz-mix', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings, recent, defi: asDefi }),
      })
      if (response.status === 401) {
        save(recent)
        location.hash = anchor
        window.dispatchEvent(new Event(STUDIO_LOCKED))
        return
      }
      const result = await response.json()
      if (!response.ok) throw Error(result.error)
      save([...recent, ...result.questionIds])
      window.location.assign(new URL((asDefi ? '/defi/' : '/host/game/') + result.id, location.origin))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tirage impossible, réessayez.')
      setBusy(false)
    }
  }

  return (
    <section id={anchor} className={'scroll-mt-4 rounded-3xl border p-5 sm:p-6 bg-gradient-to-br via-slate-900 to-indigo-950 ' +
      (observe ? 'lg:col-span-2 from-teal-950 border-teal-300/30' : culture ? 'from-amber-950 border-amber-300/30' : 'from-violet-950 border-violet-300/30')}>
      <div className="flex items-center gap-4">
        {observe ? <div aria-hidden className="text-5xl leading-none shrink-0">👀</div> : culture ? (
          <div aria-hidden className="grid grid-cols-3 gap-1 -rotate-6 shrink-0">
            {colors.map(color => <span key={color} className={'w-3.5 h-5 rounded ' + color} />)}
          </div>
        ) : (
          <div aria-hidden className="flex items-end gap-1 shrink-0">
            {[12, 20, 28, 36, 44].map(height =>
              <span key={height} style={{ height }} className="w-1.5 rounded-full bg-gradient-to-b from-violet-200 to-violet-500" />)}
          </div>
        )}
        <h2 className="text-2xl sm:text-3xl font-black tracking-tight">{title}</h2>
      </div>
      <p className="my-4 text-sm text-slate-200 lg:min-h-[40px]">
        {observe ? 'Une scène animée passe à la télé, puis le rideau tombe. Qui portait le cactus ? Trois questions par scène, et les enfants partent favoris.'
          : culture ? 'Composez votre quiz parmi six thèmes, en normal ou en difficile.'
          : 'Repérez les indices et déjouez les pièges. Chaque solution est expliquée.'}
      </p>
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <span className={'text-sm font-bold ' + (observe ? 'text-teal-200' : culture ? 'text-amber-200' : 'text-violet-200')}>
          {observe ? 'Scènes différentes à chaque partie' : culture ? allSubjects.length * perSubject * Object.keys(cultureLevels).length + ' questions' : '5 paliers de difficulté'}
        </span>
        <button type="button" className={button} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Réduire' : observe ? 'Configurer le jeu' : culture ? 'Configurer le quiz' : 'Configurer le défi'}
        </button>
      </div>
      {expanded && <form className="mt-5 border-t border-white/10 pt-5" onSubmit={e => { e.preventDefault(); launch() }}>
        <fieldset disabled={busy} className="space-y-4 min-w-0">
          {culture ? <>
            <fieldset>
              <legend className="font-bold text-sm">Thèmes</legend>
              <button type="button" className="float-right -mt-6 text-sm text-amber-200 underline underline-offset-4"
                onClick={() => changeTopics(settings.topics.length === allSubjects.length ? [] : allSubjects)}>
                {settings.topics.length === allSubjects.length ? 'Tout désélectionner' : 'Tout sélectionner'}
              </button>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2">
                {allSubjects.map((topic, i) => {
                  const active = settings.topics.includes(topic)
                  return <button key={topic} type="button" aria-pressed={active}
                    onClick={() => changeTopics(active ? settings.topics.filter(t => t !== topic) : [...settings.topics, topic])}
                    className={'rounded-xl border text-sm font-bold flex items-center justify-center gap-1.5 min-h-[44px] ' +
                      (active ? 'bg-white/10 text-white border-white/40' : 'border-transparent bg-black/20 text-slate-400')}>
                    <span aria-hidden className={'w-2.5 h-2.5 rounded-full ' + (active ? colors[i] : 'border border-slate-500')} />
                    {subjects[topic]}
                  </button>
                })}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-bold mb-2">Difficulté</legend>
              <div className="flex gap-2">
                {(['normal', 'hard'] as const).map(level =>
                  <button type="button" key={level} aria-pressed={settings.level === level}
                    onClick={() => setSettings({ ...settings, level })}
                    className="flex-1 rounded-xl min-h-[44px] bg-slate-950/70 font-bold aria-pressed:bg-amber-200 aria-pressed:text-slate-950">
                    {cultureLevels[level]}
                  </button>)}
              </div>
            </fieldset>
          </> : settings.kind === 'observe_mix' ? <fieldset>
            <legend className="text-sm font-bold mb-2">Niveau</legend>
            <div className="flex gap-2">
              {(['easy', 'hard'] as const).map(level =>
                <button type="button" key={level} aria-pressed={settings.level === level}
                  onClick={() => setSettings({ ...settings, level })}
                  className="flex-1 rounded-xl min-h-[44px] py-2 bg-slate-950/70 font-bold aria-pressed:bg-teal-200 aria-pressed:text-slate-950">
                  {views[level].label}
                  <span className="block text-xs font-semibold opacity-80">{views[level].cast} personnages, {views[level].view} s pour regarder</span>
                </button>)}
            </div>
          </fieldset> : <div className="rounded-xl p-4 bg-black/20">
            <div className="flex gap-2 mb-2" aria-hidden>
              {[1,2,3,4,5].map(i => <div key={i} style={{ opacity: 0.3 + i * 0.14 }} className="flex-1 h-2 rounded-full bg-violet-300" />)}
            </div>
            <div className="flex justify-between font-bold text-sm text-violet-200"><span>Observation</span><span>Déduction</span></div>
            <p className="mt-2 text-sm text-slate-200">La difficulté monte jusqu’au défi final. Tout le monde joue jusqu’au bout.</p>
          </div>}
          <div className="grid grid-cols-2 gap-3 text-sm">
            {observe ? <label>Scènes
              <select className={field} value={settings.count / perScene}
                onChange={e => setSettings({ ...settings, count: Number(e.target.value) * perScene })}>
                {Array.from({ length: maxScenes }, (_, i) => <option key={i} value={i + 1}>
                  {i + 1} {i ? 'scènes' : 'scène'} · {(i + 1) * perScene} questions</option>)}
              </select>
            </label> : <label>Questions {limit > 0 && '(2 à ' + limit + ')'}
              <input className={field} required type="number" min={2} max={limit || 30} value={settings.count || ''}
                onChange={e => setSettings({ ...settings, count: Number(e.target.value) })} />
            </label>}
            <label>Temps de réponse
              <select className={field} value={settings.seconds} onChange={e => setSettings({ ...settings, seconds: Number(e.target.value) as 20 | 30 })}>
                <option value="20">20 secondes</option>
                <option value="30">30 secondes</option>
              </select>
            </label>
          </div>
          {culture && <p className="text-sm text-amber-100" aria-live="polite">
            {!limit ? 'Sélectionnez au moins un thème.' : settings.count < settings.topics.length
              ? 'Un thème différent sera tiré pour chaque question.' : settings.topics.length === 1 ? 'Un seul thème sélectionné, jusqu’à 12 questions.' : 'Répartition équilibrée entre les thèmes sélectionnés.'}
          </p>}
          <label className="flex items-center gap-2 cursor-pointer font-bold">
            <input type="checkbox" className="w-5 h-5" checked={settings.jokers}
              onChange={e => setSettings({ ...settings, jokers: e.target.checked })} />
            Activer les Jokers
          </label>
          <div className="flex gap-3 flex-wrap items-center justify-between">
            <span className="text-sm text-slate-300">{observe ? 'Live · Hors classement' : 'Live ou Défi 1v1 · Hors classement'}</span>
            <div className="flex flex-wrap gap-2">
              {!observe && (
                <button
                  type="button"
                  disabled={!validSettings(settings)}
                  onClick={() => launch(true)}
                  title="Duel synchronisé 1v1 sur 2 téléphones, sans TV et sans joker"
                  className="rounded-xl bg-rose-500/25 border border-rose-400/40 px-4 py-3 font-black text-rose-100 hover:bg-rose-500/35 disabled:opacity-60"
                >
                  ⚔️ Défi 1v1
                </button>
              )}
              <button type="submit" className={button} disabled={!validSettings(settings)}>
                {busy ? 'Tirage en cours…' : observe ? '▶ Lever le rideau' : culture ? '▶ Lancer le quiz' : '▶ Lancer le défi'}
              </button>
            </div>
          </div>
        </fieldset>
        {error && <p role="alert" className="mt-3 text-rose-200">{error}</p>}
      </form>}
    </section>
  )
}
