'use client'

import { FormEvent, ReactNode, useEffect, useState } from 'react'
import { STUDIO_LOCKED } from '@/studioDb'
import { setRuntimeSupabaseConfig } from '@/types/types'

/**
 * Mot de passe du Studio et des écrans TV (D137). C'est le cookie signé du serveur qui fait foi ;
 * `quiz_host_unlocked` ne sert plus qu'à l'affichage du solo (`SoloGate`).
 */
export function StudioGate({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState(false)
  const [locked, setLocked] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const unlock = () => {
    try {
      window.sessionStorage.setItem('quiz_host_unlocked', '1')
    } catch {
      // stockage bloqué : le cookie suffit pour le Studio
    }
    setPassword('')
    setError(null)
    setOpened(true)
    setLocked(false)
  }

  useEffect(() => {
    let disposed = false
    let retry: ReturnType<typeof setTimeout> | undefined
    const check = async () => {
      try {
        const response = await fetch('/api/host-auth', { cache: 'no-store' })
        const data = await response.json()
        if (disposed) return
        if (data.supabaseUrl && data.supabaseAnonKey) {
          setRuntimeSupabaseConfig(data.supabaseUrl, data.supabaseAnonKey)
        }
        if (data.unlocked) unlock()
        else setLocked(true)
      } catch {
        if (!disposed) retry = setTimeout(check, 2000)
      }
    }
    void check()
    const lock = () => setLocked(true)
    window.addEventListener(STUDIO_LOCKED, lock)
    return () => {
      disposed = true
      clearTimeout(retry)
      window.removeEventListener(STUDIO_LOCKED, lock)
    }
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const response = await fetch('/api/host-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    }).catch(() => null)
    if (response?.ok) return unlock()
    setError(
      !response ? 'Connexion impossible, réessayez.'
        : response.status === 503 ? 'SITE_PASSWORD ou SUPABASE_SERVICE_ROLE_KEY manque sur le serveur.'
          : 'Mot de passe Hôte invalide.',
    )
  }

  return (
    <>
      {opened && children}
      {!opened && !locked && <div className="p-8 text-slate-400">Chargement du Studio...</div>}
      {locked && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 p-4">
          <div className="w-full max-w-md bg-slate-900 border border-white/15 rounded-2xl p-8 shadow-2xl text-white">
            <h2 className="text-2xl font-black mb-2">🔒 Accès Studio Hôte</h2>
            <p className="text-slate-400 text-sm mb-6">
              Entrez le mot de passe Hôte pour gérer vos packs et piloter une partie sur la TV.
            </p>
            <form onSubmit={submit} className="space-y-4">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mot de passe..."
                autoComplete="current-password"
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-white"
                autoFocus
              />
              {error && <div className="text-red-400 text-sm">{error}</div>}
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-white"
              >
                Déverrouiller le Studio
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
