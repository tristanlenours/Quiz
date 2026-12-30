'use client'

import { FormEvent, ReactNode, useEffect, useState } from 'react'
import { STUDIO_LOCKED } from '@/studioDb'
import { setRuntimeSupabaseConfig } from '@/types/types'

/**
 * Compte de l'hôte, ou mot de passe Hôte partagé, pour le Studio et les écrans TV (D137, D162). C'est le cookie signé du serveur qui fait foi ;
 * `quiz_host_unlocked` ne sert plus qu'à l'affichage du solo (`SoloGate`).
 */
export function StudioGate({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState(false)
  const [locked, setLocked] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sending, setSending] = useState(false)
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
    setSending(true)
    const response = await fetch('/api/host-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }).catch(() => null)
    const answer = await response?.json().catch(() => null)
    setSending(false)
    if (response?.ok) return unlock()
    setError(answer?.error ?? 'Connexion impossible, réessayez.')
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
              Connectez-vous avec votre compte. Sans adresse, saisissez le mot de passe Hôte.
            </p>
            <form onSubmit={submit} className="space-y-4">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Adresse e-mail"
                aria-label="Adresse e-mail"
                autoComplete="username"
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-white"
                autoFocus
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mot de passe..."
                aria-label="Mot de passe"
                autoComplete="current-password"
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
              {error && <div role="alert" className="text-red-400 text-sm">{error}</div>}
              <button
                type="submit"
                disabled={sending}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-bold text-white"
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
