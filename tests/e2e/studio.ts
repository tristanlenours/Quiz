import { createHmac } from 'node:crypto'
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
  await context.route(/supabase\.co\/rest\/v1\/quiz_(sets|questions|choices|games|participants|answers)\b/, (route) =>
    ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method())
      ? route.fallback()
      : route.fulfill({ status: 403, json: { message: 'écriture directe refusée (D137, D138)' } }),
  )
}

/** Donne à ce téléphone l'identité signée d'un joueur déjà créé en base par le test (D138). */
export async function openPlayer(context: BrowserContext, baseURL: string | undefined, sessionId: string) {
  const signature = createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY!)
    .update('quiz-player:' + sessionId).digest('hex')
  await context.addCookies([{
    name: 'quiz-player', value: sessionId + '.' + signature,
    domain: new URL(baseURL!).hostname, path: '/api', httpOnly: true, sameSite: 'Strict',
  }])
}
