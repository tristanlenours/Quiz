import { BrowserContext, expect } from '@playwright/test'
import { loadEnvConfig } from '@next/env'

loadEnvConfig(process.cwd())

/**
 * Déverrouille le Studio et les écrans TV pour ce contexte (D137), et refuse, comme la base,
 * toute écriture directe d'un pack ou d'une partie avec la clé publique.
 */
export async function openStudio(context: BrowserContext, baseURL?: string) {
  const login = await context.request.post(new URL('/api/host-auth', baseURL).href, {
    data: { password: process.env.SITE_PASSWORD },
  })
  expect(login.ok(), 'SITE_PASSWORD et SUPABASE_SERVICE_ROLE_KEY requis').toBe(true)
  await context.route(/supabase\.co\/rest\/v1\/quiz_(sets|questions|choices|games)\b/, (route) =>
    ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method())
      ? route.fallback()
      : route.fulfill({ status: 403, json: { message: 'écriture directe refusée (D137)' } }),
  )
}
