'use client'

import './style.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { SCENE_CLOSE_MS, SCENE_INTRO_MS } from '@/constants'
import { Question } from '@/types/types'
import { Character, Decor, GagArt, SceneArt } from './Drawing'
import { ask, buildScene, colors, places, readRef } from './scene'
import { playScene } from './sound'

function Curtain({ open }: { open: boolean }) {
  return <>{(['left', 'right'] as const).map((side) => <div key={side} aria-hidden
    className={`absolute inset-y-0 ${side === 'left' ? 'left-0' : 'right-0'} w-[51%] transition-transform duration-700 ease-in-out`}
    style={{
      transform: open ? `translateX(${side === 'left' ? '-' : ''}102%)` : 'none',
      background: 'repeating-linear-gradient(90deg, #8f1531 0, #c4224a 3.2vw, #8f1531 6.4vw)',
      boxShadow: '0 0 60px #0009',
    }} />)}</>
}

/** « Regardez bien ! » : rideau, scène animée, rideau. Couvre la TV jusqu'à la question. */
export function SceneShow({ question }: { question: Question }) {
  const scene = useMemo(() => {
    const ref = readRef(question.reveal_cover_url)
    return ref && { ...ref, art: buildScene(ref) }
  }, [question.reveal_cover_url])
  const [phase, setPhase] = useState<'intro' | 'show' | 'close'>('intro')
  const view = scene?.view ?? 0

  useEffect(() => {
    let stop: (() => void) | undefined
    const timers = [
      setTimeout(() => { setPhase('show'); stop = playScene(view) }, SCENE_INTRO_MS),
      setTimeout(() => setPhase('close'), SCENE_INTRO_MS + view * 1000),
    ]
    return () => { timers.forEach(clearTimeout); stop?.() }
  }, [view])

  if (!scene) return null
  return <div className="fixed inset-0 z-30 overflow-hidden bg-slate-950 text-white" data-testid="scene-show" data-phase={phase}>
    {phase !== 'intro' && <SceneArt scene={scene.art} live seconds={view} className="absolute inset-0 w-full h-full" />}
    <Curtain open={phase === 'show'} />
    {phase === 'show' && <div className="absolute top-[2vh] inset-x-[8vw] h-[1.8vh] rounded-full bg-slate-950/60 border-2 border-white/80 overflow-hidden">
      <div className="h-full bg-amber-300 origin-left" style={{ animation: `obs-time ${view}s linear both` }} />
    </div>}
    {phase !== 'show' && <div key={phase} className="obs-pop absolute inset-0 flex flex-col items-center justify-center text-center gap-[2vh] drop-shadow-lg">
      <div className="text-[14vh] leading-none">{phase === 'intro' ? '👀' : '🙈'}</div>
      <div className="text-[9vh] leading-tight font-black">{phase === 'intro' ? places[scene.place].title : 'Rideau !'}</div>
      <div className="text-[4vh] font-bold text-amber-200">
        {phase === 'intro' ? 'Regardez bien… tout va disparaître !' : 'Alors, qu’avez-vous retenu ?'}
      </div>
    </div>}
  </div>
}

/**
 * Révélation sur la TV. Entre deux questions d'une même scène, seul le sujet passe sous le
 * projecteur : revoir la scène donnerait les réponses suivantes. À la dernière, elle revient entière.
 */
export function SceneReveal({ question }: { question: Question }) {
  const data = useMemo(() => {
    const ref = readRef(question.reveal_cover_url)
    return ref && { ref, scene: buildScene(ref), answer: ask(ref) }
  }, [question.reveal_cover_url])
  if (!data) return null
  const { ref, scene, answer } = data
  const last = ref.step === 2
  const actor = answer.actor === undefined ? undefined : scene.cast[answer.actor]
  return <figure className="obs-pop flex-1 min-w-0 max-w-[46vw] rounded-3xl overflow-hidden border-4 border-amber-300 bg-slate-950 shadow-2xl"
    data-testid="scene-reveal" data-full={last}>
    {last
      ? <SceneArt scene={scene} focus={answer.actor} highlightItems={ref.kind === 'count'} className="w-full block aspect-video max-h-[42vh]" />
      : <svg viewBox="0 0 1600 900" className="w-full block aspect-video max-h-[42vh]" aria-hidden>
        <rect width="1600" height="900" fill="#1b1538" />
        <path d="M800-60 330 830H1270Z" fill="#fff6c8" opacity=".3" /><ellipse cx="800" cy="826" rx="480" ry="62" fill="#fff6c8" opacity=".55" />
        {actor && <g transform="translate(790 830) scale(1.75)"><g className="obs-sway"><Character actor={actor} /></g></g>}
        {ref.kind === 'gag' && <g transform="translate(800 480) scale(3)"><g className="obs-bounce"><GagArt gag={scene.gag} /></g></g>}
        {ref.kind === 'decor' && (scene.place === 'disco'
          ? <Decor place="disco" color={colors[scene.decor].hex} />
          : <g transform="translate(-480 60) scale(1.6)"><Decor place={scene.place} color={colors[scene.decor].hex} /></g>)}
        {answer.absent && <g transform="translate(790 830) scale(1.75)"><g className="obs-sway">
          <Character actor={{ animal: answer.absent, sweater: 'white', hat: 'tophat', held: 'icecream' }} /></g></g>}
      </svg>}
    <figcaption className="px-4 py-2.5 text-center text-lg font-black text-amber-200" data-testid="scene-caption">{question.reveal_title}</figcaption>
  </figure>
}
