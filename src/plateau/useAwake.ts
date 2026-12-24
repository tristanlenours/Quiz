import { useEffect } from 'react'

// Un téléphone en veille perd la liaison et rate son buzz (D144). Le navigateur relâche le
// verrou dès que la page est masquée : le redemander au retour. Sans effet si non supporté.
export function useAwake() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | undefined
    let left = false
    const hold = async () => {
      if (document.visibilityState !== 'visible') return
      const granted = await navigator.wakeLock?.request('screen').catch(() => undefined)
      if (left) void granted?.release()
      else lock = granted
    }
    const touch = () => { if (!lock) void hold() }
    const visible = () => { lock = undefined; void hold() }
    void hold()
    // Certains navigateurs n’accordent le verrou qu’après un geste
    document.addEventListener('pointerup', touch)
    document.addEventListener('visibilitychange', visible)
    return () => {
      left = true
      document.removeEventListener('pointerup', touch)
      document.removeEventListener('visibilitychange', visible)
      void lock?.release()
    }
  }, [])
}
