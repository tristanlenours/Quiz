import { test, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Salons Manette des packs Lives et Scènes musicales de films (Décision D88) :
 * les 15 avatars de l'univers s'affichent, photos chargées, sans avatar d'un autre univers.
 */

for (const file of ['.env.local', '.env']) {
  const envPath = path.resolve(process.cwd(), file)
  if (!fs.existsSync(envPath)) continue
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim()
  }
}

const db = createClient(
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || ''
)

const UNIVERSES = [
  { theme: 'lives', badge: 'Thème Lives', folder: 'lives' },
  { theme: 'scenes_films', badge: 'Thème Scènes musicales de films', folder: 'scenes-films' },
  { theme: 'la_noelle', badge: 'Thème La Noëlle', folder: 'la-noelle' },
  { theme: 'jeux_video', badge: 'Thème Jeux vidéo', folder: 'jeux-video' },
]
const OTHER_FOLDERS = ['love-actually', 'harry-potter', 'retro-2026', 'lives', 'scenes-films', 'la-noelle', 'jeux-video']

for (const u of UNIVERSES) {
  test(`${u.badge} : le Salon propose les 15 avatars de l’univers`, async ({ page }) => {
    const { data: set } = await db
      .from('quiz_sets')
      .select('id')
      .eq('avatar_theme', u.theme)
      .limit(1)
      .single()
    expect(set?.id, `Un pack ${u.theme} doit exister en base`).toBeTruthy()
    const { data: game, error } = await db
      .from('quiz_games')
      .insert({ quiz_set_id: set!.id, is_training: true })
      .select('id')
      .single()
    expect(error).toBeNull()

    try {
      await page.goto(`/game/${game!.id}`)
      await expect(page.getByText(u.badge)).toBeVisible({ timeout: 30_000 })

      const portraits = page.locator('form button img')
      await expect(portraits).toHaveCount(15)
      await expect(page.locator(`form button img[src*="/avatars/${u.folder}/"]`)).toHaveCount(15)
      for (const other of OTHER_FOLDERS.filter((f) => f !== u.folder)) {
        await expect(page.locator(`form img[src*="/avatars/${other}/"]`)).toHaveCount(0)
      }
      await expect
        .poll(
          () =>
            portraits.evaluateAll((imgs) =>
              imgs.every((img) => (img as HTMLImageElement).naturalWidth > 0)
            ),
          { message: 'Toutes les photos sont chargées', timeout: 20_000 }
        )
        .toBe(true)
      await page.screenshot({ path: `test-results/salon-${u.folder}.png`, fullPage: true })
    } finally {
      await db.from('quiz_games').delete().eq('id', game!.id)
    }
  })
}
