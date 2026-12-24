import { studioDb } from '@/studioDb'
import { useEffect, useMemo, useState } from 'react'
import { QuizSet, supabase } from '@/types/types'
import { catalog, compose } from './catalog'
import { PLATEAU_SEQUENCE, storageKey, Card } from './game'

const colors = ['#67e8f9','#f9a8d4','#c4b5fd','#fde047']
const blank = (): Card => ({ prompt: '', choices: ['', '', '', ''], correct: 0 })
const field = 'rounded-xl border border-white/20 bg-slate-950 text-white p-2.5 w-full text-sm'

export default function PlateauStudio({ sets }: { sets: QuizSet[] }) {
  const pools = useMemo(() => catalog(sets), [sets])
  const [expanded, setExpanded] = useState(false)
  const [teams, setTeams] = useState(false)
  const [size, setSize] = useState(10)
  const [rows, setRows] = useState(() => [0,1,2,3].map(pool => ({
    pool, buzz: pool === 1, title: '', cards: Array.from({ length: 10 }, blank),
  })))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const open = () => {
      if (location.hash !== '#dernier-buzz') return
      setExpanded(true)
      document.getElementById('dernier-buzz')?.scrollIntoView()
    }
    open()
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [])
  function change(index: number, patch: Partial<typeof rows[number]>) {
    setRows(old => old.map((row,i) => i === index ? { ...row, ...patch } : row))
  }
  const rounds = rows.map(r => ({
    ...(pools[r.pool] || { title: r.title.trim() || 'Spéciale invités', cards: r.cards.slice(0,size) }),
    buzz: r.buzz,
  }))
  const invalid = rounds.findIndex(r => r.cards.length < size || r.cards.some(c => !c.prompt.trim() ||
    c.choices.some(s => !s.trim()) || new Set(c.choices.map(s => s.trim().toLowerCase())).size !== 4))

  async function launch() {
    setBusy(true)
    setError('')
    try {
      const id = crypto.randomUUID()
      const program = compose(rounds, size, teams, id)
      sessionStorage.setItem(storageKey(id), JSON.stringify({ program }))
      const { error } = await studioDb().from('quiz_games').insert({
        id, quiz_set_id: (sets.find(s => s.avatar_theme === 'pop_culture') || sets[0]).id,
        current_question_sequence: PLATEAU_SEQUENCE, is_training: true, play_mode: 'live',
        pin_code: String(Math.floor(100000 + Math.random()*900000)),
      })
      if (error) {
        sessionStorage.removeItem(storageKey(id))
        throw error
      }
      window.location.assign('/host/plateau/' + id)
    } catch {
      setError('Ouverture impossible. Vérifiez la connexion et le stockage de cet onglet.')
      setBusy(false)
    }
  }

  return <section id="dernier-buzz" className="scroll-mt-4 rounded-3xl border border-cyan-300/30 bg-gradient-to-br from-indigo-900 via-slate-900 to-fuchsia-950 p-5 space-y-5">
    <div className="flex flex-wrap justify-between items-center gap-4">
      <div>
        <p className="text-xs font-black text-cyan-200 tracking-[.22em]">JEU TV &nbsp; / &nbsp; 4 MANCHES</p>
        <h2 className="text-3xl font-black uppercase italic">Dernier <span className="text-yellow-300">Buzz</span></h2>
        <p className="text-sm text-indigo-100">Un téléphone par joueur ou équipe · Sans arbitre ni élimination · Finale ×2</p>
      </div>
      <button aria-expanded={expanded} className="rounded-xl bg-yellow-300 text-slate-950 font-black px-5 py-3" onClick={()=>setExpanded(!expanded)}>
        {expanded ? 'Réduire' : 'Composer le plateau'}
      </button>
    </div>
    {expanded && <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Participants<select aria-label="Participants" className={field} value={Number(teams)} onChange={e=>setTeams(e.target.value==='1')}>
          <option value="0">Chacun pour soi</option><option value="1">En équipes · un téléphone par équipe</option>
        </select></label>
        <label>Questions par manche<select aria-label="Questions par manche" className={field} value={size} onChange={e=>setSize(+e.target.value)}>
          <option value="10">10 · Soirée (25 à 45 min)</option><option value="5">5 · Partie courte (15 à 20 min)</option><option value="1">1 · Répétition (5 min)</option>
        </select></label>
      </div>
      {rows.map((r,i) => <div key={i} className="rounded-xl bg-black/20 border-l-4 p-3" style={{borderColor:colors[i]}}>
        <div className="flex gap-3 flex-wrap items-center">
          <strong style={{color:colors[i]}} className="w-24">{i===3 ? 'Finale ×2' : 'Manche '+(i+1)}</strong>
          <select aria-label={'Épreuve '+(i+1)} className={field+' flex-1 min-w-[12rem]'} value={r.pool} onChange={e=>change(i,{pool:+e.target.value})}>
            {pools.map((p,j)=><option key={j} value={j} disabled={p.cards.length<size}>{p.title}{p.cards.length<size && ' · '+p.cards.length+' dispo.'}</option>)}
            <option value={-1}>Sur mesure · Écrire mes questions</option>
          </select>
          <select aria-label={'Réponse '+(i+1)} className={field+' sm:w-48'} value={Number(r.buzz)} onChange={e=>change(i,{buzz:e.target.value==='1'})}>
            <option value="0">Tous ensemble</option><option value="1">Premier au buzzer</option>
          </select>
        </div>
        {r.pool===-1 && <div className="mt-3 space-y-3">
          <input className={field} placeholder="Titre de la manche" maxLength={54} value={r.title} onChange={e=>change(i,{title:e.target.value})}/>
          <p className="text-sm text-indigo-100">La première réponse est la bonne. Les quatre choix seront mélangés. Les questions restent dans cet onglet.</p>
          {r.cards.slice(0,size).map((card,j)=>{
            const edit=(patch:Partial<Card>)=>change(i,{cards:r.cards.map((c,k)=>k===j?{...c,...patch}:c)})
            return <div key={j}>
              <input className={field} placeholder={'Question '+(j+1)} maxLength={140} value={card.prompt} onChange={e=>edit({prompt:e.target.value})}/>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-1 mt-1">
                {card.choices.map((choice,k)=><input key={k} className={field} value={choice} maxLength={55}
                  placeholder={k===0?'Bonne réponse':'Leurre '+k} onChange={e=>edit({choices:card.choices.map((c,n)=>k===n?e.target.value:c)})}/>)}
              </div>
            </div>
          })}
        </div>}
      </div>)}
      <p className="text-sm text-indigo-100">En simultané, chacun peut marquer 100 points. Au buzzer, le plus rapide a 7 secondes pour gagner 150 points. En cas d’erreur, les autres peuvent buzzer à nouveau.</p>
      {invalid>=0 && <p role="alert" className="text-yellow-200">Manche {invalid+1} · Prévoyez {size} question(s) avec quatre choix distincts ou changez d’épreuve.</p>}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy || invalid>=0} className="rounded-xl bg-cyan-300 text-slate-950 font-black px-5 py-3 disabled:opacity-40" onClick={launch}>
        Ouvrir le salon · {size*4} questions
      </button>
    </>}
  </section>
}
