import { temporaryThemes } from '@/quizMix/settings'
import { NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Database } from '@/types/supabase'
import { isSelfieAvatarId } from '@/avatars'
import { hasStudioAccess } from '../../liveSession'

const SELFIES = 'avatars/selfies'

// Ménage à l'ouverture du Studio : training de plus de 24 h (D64), tirages sans
// session (D125), selfies de plus de 24 h qu'aucun joueur enregistré n'utilise (D137).
export async function POST(request: NextRequest) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!key || !url) return Response.json({ ok: false }, { status: 503 })
  if (!hasStudioAccess(request)) return Response.json({ ok: false }, { status: 401 })
  const db = createClient<Database>(url, key)
  const cutoff = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  try {
    await db.from('quiz_games').delete().eq('is_training', true).lt('created_at', cutoff).throwOnError()

    const { data: sets } = await db.from('quiz_sets')
      .select('id, quiz_games(id)')
      .in('avatar_theme', temporaryThemes)
      .or('and(avatar_theme.eq.blind_mix,mode.eq.blind_test),and(avatar_theme.neq.blind_mix,mode.eq.quiz)')
      .lt('created_at', cutoff)
      .is('quiz_games', null)
      .throwOnError()
    if (sets?.length) {
      await db.from('quiz_sets').delete()
        .in('avatar_theme', temporaryThemes)
        .in('id', sets.map((set) => set.id))
        .throwOnError()
    }

    const bucket = db.storage.from('quiz-media')
    const { data: files, error } = await bucket.list(SELFIES, {
      limit: 100, sortBy: { column: 'created_at', order: 'asc' },
    })
    if (error) throw error
    const old = files
      .filter((f) => f.created_at && Date.parse(f.created_at) < Date.parse(cutoff))
      .map((f) => f.name.replace(/\.jpg$/, ''))
      .filter(isSelfieAvatarId)
    if (old.length) {
      const { data: used } = await db.from('quiz_participants')
        .select('avatar_id').in('avatar_id', old).throwOnError()
      const kept = new Set(used!.map((p) => p.avatar_id))
      const unused = old.filter((id) => !kept.has(id))
      if (unused.length) {
        const removed = await bucket.remove(unused.map((id) => `${SELFIES}/${id}.jpg`))
        if (removed.error) throw removed.error
      }
    }
    return Response.json({ ok: true })
  } catch {
    return Response.json({ ok: false }, { status: 500 })
  }
}
