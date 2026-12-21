import { test, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { loadEnvConfig } from '@next/env'
import pack from '../../packs/love-actually-warmup.json'

loadEnvConfig(process.cwd())
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

test('Bots en live Jokers · salon, réponses, actions et manche suivante', async ({ page, request }) => {
  const { data: set } = await db.from('quiz_sets').select('id').eq('name', pack.name).single()
  const auth = await page.request.post('/api/host-auth', { data: { password: process.env.SITE_PASSWORD } })
  expect(auth.ok()).toBe(true)
  const create = await page.request.post('/api/jokers', { data: { action: 'create', setId: set!.id } })
  const { id } = await create.json()
  expect(id).toBeTruthy()
  try {
    const data = { gameId: id, action: 'add', profile: 'casual' }
    expect((await request.post('/api/jokers/bots', { data })).status()).toBe(403)
    await page.goto('/host/game/' + id)
    const button = (name: RegExp) => page.getByRole('button', { name })
    await button(/Ajouter .*Casual/).click()
    await button(/Retirer .*Casual/).click()
    await button(/Ajouter .*Casual/).click()
    await expect(button(/Retirer .*Casual/)).toBeVisible()
    expect((await page.request.post('/api/jokers/bots', { data })).status()).toBe(409)
    await button(/Ajouter .*Compétitif/).click()
    await button(/Démarrer la partie \(2\)/).click()
    const badge = page.getByTestId('bot-status')
    await expect(badge).toHaveText(/DeepSeek V4.1|Simulation locale/)
    console.log(await badge.innerText())
    expect((await page.request.post('/api/jokers/bots', { data })).status()).toBe(409)
    await expect(page.getByText('2 / 2 prêts')).toBeVisible({ timeout: 26000 })
    const { data: players } = await db.from('quiz_participants').select('id').eq('game_id', id)
    const answers = () => db.from('quiz_answers').select('choice_id,text_answer').in('participant_id', players!.map(p => p.id))
    const { data: round } = await answers()
    expect(round).toHaveLength(2)
    expect(round!.every(r => r.choice_id && r.text_answer)).toBe(true)
    await button(/Clore les jokers/).click()
    await expect.poll(async () => (await answers()).data?.length, { timeout: 35000 }).toBe(4)
  } finally {
    await db.from('quiz_games').delete().eq('id', id).eq('is_training', true)
  }
})
