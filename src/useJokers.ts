import { isQuizMix } from '@/quizMix/settings'
import { postJson } from './playerClient'
import { STUDIO_LOCKED } from './studioDb'
import { useEffect, useState } from 'react'
import { Round } from './jokers'
import { Question, supabase } from './types/types'
import hints from './jokerHints.json'

export function nextTheme(q: Question, themeId?: string | null) {
  if (isQuizMix(themeId) && q.reveal_artist) return q.reveal_artist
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

// D139 : la manette reçoit les scores de tous, mais seulement son propre
// choix tant que l’intermanche est ouvert. Les tours passés restent complets.
async function readRecap(ids: string[], questionId: string): Promise<Round> {
  const { data, error } = await supabase
    .from('quiz_answers')
    .select('id,participant_id,created_at,score')
    .in('participant_id', ids)
    .eq('question_id', questionId)
  if (error) throw error
  return data.map((p) => ({ ...p, text_answer: null }))
}

// Au récapitulatif seulement. Les réponses d'une partie sont limitées aux
// participants de cette session, y compris si le même pack est joué ailleurs.
export function useJokers(
  questions: Question[] | undefined,
  index: number,
  revealed: boolean,
  ids: string[],
  playerId?: string,
) {
  const [history, setHistory] = useState<Round[]>()
  const [offline, setOffline] = useState(false)
  const key = ids.join(',')
  useEffect(() => {
    if (!questions || !key || (!revealed && !index)) return
    let past: Round[] | undefined
    let recap: Round | undefined
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const refresh = async () => {
      try {
        const ids = key.split(',')
        const current = questions[index]
        let rounds: Round[]
        if (revealed && playerId) {
          const [previous, scores, [mine]] = await Promise.all([
            past ?? (index ? readHistory(ids, questions.slice(0, index)) : []),
            recap ?? readRecap(ids, current.id),
            readHistory([playerId], [current]),
          ])
          if (scores.length === ids.length) recap = scores
          rounds = [...previous, scores.map(p => p.participant_id === playerId ? mine[0] ?? p : p)]
        } else {
          const latest = await readHistory(
            ids, questions.slice(past ? index : 0, index + Number(revealed)),
          )
          rounds = past ? [...past, ...latest] : latest
        }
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
  }, [questions, index, revealed, key, playerId])
  return { history, offline }
}

// Abstentions posées par le serveur, sans écraser une réponse reçue (D138) : ni une réponse
// tardive ni un appareil tiers ne peuvent modifier la manche close.
export async function sealAnswers(gameId: string, questionId: string) {
  const { ok, status } = await postJson('/api/studio/seal', { gameId, questionId })
  if (status === 401) window.dispatchEvent(new Event(STUDIO_LOCKED))
  if (!ok) throw new Error('Clôture impossible')
}

export async function closeJokers(gameId: string, questionId: string) {
  const { ok } = await postJson('/api/jokers', { gameId, questionId, action: 'finish' })
  if (!ok) throw new Error('Clôture impossible')
}
