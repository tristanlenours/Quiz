import { test, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { openStudio } from './studio'
import pack from '../../packs/love-actually-warmup.json'

// Accès aux écritures d'hôte (D137). Partie de training, supprimée à la fin.
const db = createClient(
  (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)
const relay = '/api/studio/rest/v1/'

async function training() {
  const { data: set } = await db.from('quiz_sets').select('id').eq('name', pack.name).single().throwOnError()
  const { data } = await db.from('quiz_games')
    .insert({ quiz_set_id: set!.id, is_training: true }).select('id').single().throwOnError()
  return { id: data!.id as string, setId: set!.id as string }
}
const phase = async (id: string) =>
  (await db.from('quiz_games').select('phase').eq('id', id).single()).data!.phase

test('sans mot de passe, rien ne s’écrit', async ({ request }) => {
  const { id, setId } = await training()
  try {
    expect((await request.post('/api/host-auth', { data: { password: 'inconnu' } })).status()).toBe(401)
    expect((await request.patch(relay + 'quiz_games?id=eq.' + id, { data: { phase: 'quiz' } })).status()).toBe(401)
    expect((await request.post('/api/studio/cleanup')).status()).toBe(401)
    expect((await request.post('/api/jokers', { data: { action: 'create', setId } })).status()).toBe(401)
    const forged = await request.patch(relay + 'quiz_games?id=eq.' + id, {
      data: { phase: 'quiz' }, headers: { cookie: 'blind-studio=9999999999999.' + '0'.repeat(64) },
    })
    expect(forged.status()).toBe(401)
    expect(await phase(id)).toBe('lobby')
  } finally {
    await db.from('quiz_games').delete().eq('id', id)
  }
})

test('le relais se limite aux tables du quiz et exige un filtre', async ({ context, baseURL }) => {
  const { id } = await training()
  try {
    await openStudio(context, baseURL)
    const api = context.request
    // Filtre impossible à satisfaire : sans effet même si la liste blanche cédait
    const nobody = '?id=eq.00000000-0000-4000-8000-000000000000'
    for (const table of ['quiz_answers', 'quiz_participants', 'une_autre_table'])
      expect((await api.patch(relay + table + nobody, { data: {} })).status()).toBe(403)
    expect((await api.patch(relay + 'quiz_games' + nobody + '&select=id,quiz_sets(id)', { data: { phase: 'quiz' } })).status()).toBe(403)
    expect((await api.patch(relay + 'quiz_games?select=id', { data: { une_colonne_inconnue: 1 } })).status()).toBe(400)
    expect((await api.patch(relay + 'quiz_games?id=eq.' + id, { data: { phase: 'quiz' } })).ok()).toBe(true)
    expect(await phase(id)).toBe('quiz')
  } finally {
    await db.from('quiz_games').delete().eq('id', id)
  }
})

test('la TV demande le mot de passe, puis le redemande sans perdre la partie', async ({ page, context }) => {
  const { id } = await training()
  const unlock = async () => {
    await page.getByPlaceholder('Mot de passe...').fill(process.env.SITE_PASSWORD!)
    await page.getByRole('button', { name: 'Déverrouiller le Studio' }).click()
    await expect(page.getByPlaceholder('Mot de passe...')).toHaveCount(0)
  }
  const reveal = page.getByRole('button', { name: /Révéler maintenant/ })
  try {
    await db.from('quiz_games').update({ phase: 'quiz' }).eq('id', id).throwOnError()
    await page.goto('/host/game/' + id)
    await expect(page.getByPlaceholder('Mot de passe...')).toBeVisible()
    await expect(reveal).toHaveCount(0)
    await unlock()
    await expect(reveal).toBeVisible()

    await context.clearCookies()
    await reveal.click()
    await expect(page.getByPlaceholder('Mot de passe...')).toBeVisible()
    await unlock()
    await expect.poll(async () =>
      (await db.from('quiz_games').select('is_answer_revealed').eq('id', id).single()).data!.is_answer_revealed,
    ).toBe(true)
  } finally {
    await db.from('quiz_games').delete().eq('id', id)
  }
})

test('selfie : refus des faux JPEG et des parties terminées', async ({ request }) => {
  const { id } = await training()
  const send = (bytes: number[], gameId = id) => request.post('/api/selfie-avatar', {
    data: { gameId, imageDataUrl: 'data:image/jpeg;base64,' + Buffer.from(bytes).toString('base64') },
  })
  try {
    expect((await send([60, 104, 116, 109, 108])).status()).toBe(400)
    await db.from('quiz_games').update({ phase: 'result' }).eq('id', id).throwOnError()
    expect((await send([255, 216, 255, 224])).status()).toBe(404)
  } finally {
    await db.from('quiz_games').delete().eq('id', id)
  }
})

test('le Studio crée, modifie et supprime un pack par le relais', async ({ page, context, baseURL }) => {
  const name = 'E2E Studio ' + Date.now()
  const read = async () =>
    (await db.from('quiz_sets').select('id,name,quiz_games(id),quiz_questions(id,is_disabled,quiz_choices(id))')
      .like('name', name + '%').throwOnError()).data!
  page.on('dialog', (dialog) => dialog.accept())
  try {
    await openStudio(context, baseURL)
    await page.goto('/host/dashboard')
    await page.getByRole('button', { name: '➕ Nouveau Pack' }).click()
    const title = page.locator('input[type="text"]').first()
    await title.fill(name)
    await page.getByRole('button', { name: '💾 Enregistrer le Pack' }).click()
    const card = page.locator('div').filter({ hasText: name })
      .filter({ has: page.getByRole('button', { name: '✏️ Éditer' }) }).last()
    await expect(card).toBeVisible({ timeout: 20_000 })
    const [created] = await read()
    expect(created.quiz_questions).toHaveLength(1)
    expect(created.quiz_questions[0].quiz_choices).toHaveLength(4)

    // Une modification efface les parties du pack (D70)
    await db.from('quiz_games').insert({ quiz_set_id: created.id, is_training: true }).throwOnError()
    await card.getByRole('button', { name: '✏️ Éditer' }).click()
    await title.fill(name + ' bis')
    await page.getByRole('button', { name: '💾 Enregistrer le Pack' }).click()
    await expect(card).toContainText(name + ' bis', { timeout: 20_000 })
    const [updated] = await read()
    expect(updated.id).toBe(created.id)
    expect(updated.quiz_games).toHaveLength(0)
    expect(updated.quiz_questions).toHaveLength(1)
    expect(updated.quiz_questions[0].id).not.toBe(created.quiz_questions[0].id)

    await card.getByRole('button').filter({ hasText: '🗑' }).click()
    await expect.poll(async () => (await read()).length).toBe(0)
  } finally {
    await db.from('quiz_sets').delete().like('name', name + '%')
  }
})
