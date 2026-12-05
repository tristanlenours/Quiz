import { getParticipantIdentity, resolveAvatarTheme } from '@/avatars'
import { generateGeminiChronicle } from '@/gemini'
import {
  buildDeterministicSoloComment,
  buildSoloPrompt,
  buildSoloSystemInstruction,
  computeSoloStats,
} from '@/soloAnalysis'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * Commentaire humoristique de fin de partie solo (D66, D102).
 *
 * Fondé uniquement sur la performance du joueur (précision, vitesse, séries, manches
 * laissées au chrono, début contre fin), dans le ton de l'univers du pack.
 * Zéro spoil : ni intitulé ni réponse ne sont lus ici, seulement des scores et des numéros de manche.
 * Gemini 4 Hydrogen (`src/gemini.ts`) si une clé existe, sinon texte déterministe.
 */

type SoloAnalysisPayload = { headline: string; chronicle: string; source: 'gemini' | 'deterministic' }

const MAX_CACHE_ENTRIES = 200
const analysisCache = new Map<string, SoloAnalysisPayload>()
const inFlightAnalysis = new Map<string, Promise<SoloAnalysisPayload | NextResponse>>()

function setCachedSoloAnalysis(gameId: string, payload: SoloAnalysisPayload) {
  if (analysisCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = analysisCache.keys().next().value
    if (oldestKey) analysisCache.delete(oldestKey)
  }
  analysisCache.set(gameId, payload)
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const gameId: string | undefined = body?.gameId
    if (!gameId) return NextResponse.json({ error: 'Missing gameId' }, { status: 400 })

    const cached = analysisCache.get(gameId)
    if (cached) return NextResponse.json(cached)

    const existingFlight = inFlightAnalysis.get(gameId)
    if (existingFlight) {
      const result = await existingFlight
      return result instanceof NextResponse ? result : NextResponse.json(result)
    }

    const computePromise = (async (): Promise<SoloAnalysisPayload | NextResponse> => {
      const env = process.env
      const url = (env['SUPABASE_URL'] || env['NEXT_PUBLIC_SUPABASE_URL'] || '').trim()
      const key = (
        env['SUPABASE_SERVICE_ROLE_KEY'] ||
        env['SUPABASE_ANON_KEY'] ||
        env['NEXT_PUBLIC_SUPABASE_ANON_KEY'] ||
        ''
      ).trim()
      if (!url || !key) return NextResponse.json({ error: 'Supabase credentials missing' }, { status: 500 })
      const db = createClient(url, key)

      const { data: game } = await db
        .from('quiz_games')
        .select('id, play_mode, quiz_set_id, quiz_sets(*)')
        .eq('id', gameId)
        .single()
      if (!game || (game as any).play_mode !== 'solo') {
        return NextResponse.json({ error: 'Solo game not found' }, { status: 404 })
      }
      const set = (game as any).quiz_sets
      const [{ data: participant }, { data: questions }] = await Promise.all([
        db.from('quiz_participants').select('*').eq('game_id', gameId).limit(1).maybeSingle(),
        db.from('quiz_questions').select('id, order, is_disabled').eq('quiz_set_id', game.quiz_set_id).order('order'),
      ])
      if (!participant) return NextResponse.json({ error: 'Player not found' }, { status: 404 })
      const { data: answers } = await db
        .from('quiz_answers')
        .select('question_id, score')
        .eq('participant_id', participant.id)

      const active = (questions ?? []).filter((q: any) => !q.is_disabled)
      const scoreByQuestion = new Map((answers ?? []).map((a: any) => [a.question_id, a.score as number]))
      const identity = getParticipantIdentity(participant)
      const stats = computeSoloStats(
        { displayName: identity.displayName, characterName: identity.characterName },
        active.map((q: any) => (scoreByQuestion.has(q.id) ? scoreByQuestion.get(q.id)! : null))
      )
      const themeId = resolveAvatarTheme(set)

      const gemini = await generateGeminiChronicle({
        systemInstruction: buildSoloSystemInstruction(themeId),
        prompt: buildSoloPrompt(themeId, set?.name ?? 'Quiz', stats),
        maxOutputTokens: 2048,
      })
      const payload: SoloAnalysisPayload = gemini
        ? { headline: gemini.headline, chronicle: gemini.chronicle, source: 'gemini' }
        : { ...buildDeterministicSoloComment(themeId, stats), source: 'deterministic' }
      setCachedSoloAnalysis(gameId, payload)
      return payload
    })()

    inFlightAnalysis.set(gameId, computePromise)
    try {
      const result = await computePromise
      return result instanceof NextResponse ? result : NextResponse.json(result)
    } finally {
      inFlightAnalysis.delete(gameId)
    }
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
