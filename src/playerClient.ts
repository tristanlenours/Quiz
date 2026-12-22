import { useEffect, useState } from 'react'

let known: string | undefined
let pending: Promise<string> | undefined

export async function postJson(url: string, data: object) {
  const response = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data), signal: AbortSignal.timeout(8000),
  }).catch(() => null)
  return { status: response?.status ?? 0, ok: Boolean(response?.ok), data: await response?.json().catch(() => null) }
}

/**
 * Identifiant public de cet appareil (`client_session_id`). La preuve d'identité est un cookie
 * signé que seul le serveur lit (D138) : cet identifiant sert uniquement à se retrouver dans une liste.
 */
export function loadPlayerSession(): Promise<string> {
  if (known) return Promise.resolve(known)
  pending ??= fetch('/api/player', { cache: 'no-store' })
    .then(async (response) => {
      const { sessionId } = await response.json()
      if (!response.ok || !sessionId) throw new Error('Session indisponible')
      return (known = sessionId as string)
    })
    .finally(() => { pending = undefined })
  return pending
}

export function usePlayerSession(): string | null {
  const [sessionId, setSessionId] = useState<string | null>(known ?? null)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    let disposed = false
    const load = () => loadPlayerSession()
      .then((id) => { if (!disposed) setSessionId(id) })
      .catch(() => { if (!disposed) timer = setTimeout(load, 1500) })
    void load()
    return () => {
      disposed = true
      clearTimeout(timer)
    }
  }, [])
  return sessionId
}
