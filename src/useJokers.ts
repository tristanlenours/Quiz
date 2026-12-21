import { useEffect, useState } from 'react'
import { effects, inventory, Round, DEFENCE_MS } from './jokers'
import { Question, supabase } from './types/types'
import hints from './jokerHints.json'

export function nextTheme(q: Question) {
  return (
    (hints as Record<string, string>)[q.body] ||
    (q.question_type === 'blind_test'
      ? 'Blind test'
      : q.video_url
        ? 'Extrait vidéo'
        : q.image_url
          ? 'En images'
          : 'Question mystère')
  )
}

async function readHistory(ids: string[], questions: Question[]) {
  const { data, error } = await supabase
    .from('quiz_answers')
    .select('id,participant_id,question_id,created_at,score,text_answer')
    .in('participant_id', ids)
    .in(
      'question_id',
      questions.map((q) => q.id),
    )
  if (error) throw error
  return questions.map((q) => data.filter((a) => a.question_id === q.id))
}

// Au récapitulatif seulement. Les réponses d'une partie sont limitées aux
// participants de cette session, y compris si le même pack est joué ailleurs.
export function useJokers(
  questions: Question[] | undefined,
  index: number,
  revealed: boolean,
  ids: string[],
) {
  const [history, setHistory] = useState<Round[]>()
  const [offline, setOffline] = useState(false)
  const key = ids.join(',')
  useEffect(() => {
    if (!questions || !key || (!revealed && !index)) return
    let past: Round[] | undefined
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const refresh = async () => {
      try {
        const current = await readHistory(
          key.split(','),
          questions.slice(past ? index : 0, index + Number(revealed)),
        )
        const rounds = past ? [...past, ...current] : current
        past = rounds.slice(0, index)
        if (cancelled) return
        setHistory(rounds)
        setOffline(false)
        if (!revealed || index === questions.length - 1) return
      } catch {
        if (cancelled) return
        setOffline(true)
      }
      timer = setTimeout(refresh, 900)
    }
    refresh()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [questions, index, revealed, key])
  return { history, offline }
}

// INSERT sans écrasement. Une réponse arrivée après la clôture ne peut
// remplacer ni une abstention ni un joker déjà validé.
// Un parieur qui s'abstient subit la même pénalité de -500 qu'une erreur.
export async function sealAnswers(
  ids: string[],
  questionId: string,
  bettorIds: string[] = [],
) {
  if (!ids.length) return
  const bettors = new Set(bettorIds)
  const { error } = await supabase.from('quiz_answers').upsert(
    ids.map((participant_id) => ({
      participant_id,
      question_id: questionId,
      score: bettors.has(participant_id) ? -500 : 0,
    })),
    { onConflict: 'participant_id,question_id', ignoreDuplicates: true },
  )
  if (error) throw error
}

export async function closeJokers(
  gameId: string,
  ids: string[],
  questions: Question[],
  index: number,
  countdown: (n: number) => void,
) {
  if (!ids.length) return
  const lock = async (action: string) => {
    const response = await fetch('/api/jokers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gameId, questionId: questions[index].id, action }),
    })
    if (!response.ok) throw new Error('Clôture impossible')
  }
  await lock('freeze')
  const history = await readHistory(ids, questions.slice(0, index + 1))
  const round = history[index]
  if (
    round.some(
      ({ participant_id: id }) =>
        effects(round, id).attackers.length &&
        !effects(round, id).closed &&
        inventory(history, id).shield,
    )
  ) {
    for (let n = DEFENCE_MS / 1000; n > 0; n--) {
      countdown(n)
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }
  await lock('finish')
}
