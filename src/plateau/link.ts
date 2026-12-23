import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { supabase } from '@/types/types'
import type { Input, Snapshot } from './game'

export type Message = { type: 'sync' } | { type: 'input'; input: Input } | { type: 'state'; state: Snapshot }

export function useLink(id: string, receive: (message: Message) => void) {
  const onMessage = useEffectEvent(receive)
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const [online, setOnline] = useState(false)
  const send = useCallback((payload: Message) => {
    void channel.current?.send({ type: 'broadcast', event: 'plateau', payload })
  }, [])
  useEffect(() => {
    const link = supabase.channel('plateau:' + id)
    channel.current = link
    link.on('broadcast', { event: 'plateau' }, ({ payload }) => {
      if (channel.current === link && payload?.type) onMessage(payload)
    }).subscribe(status => {
      if (channel.current !== link) return
      setOnline(status === 'SUBSCRIBED')
      if (status === 'SUBSCRIBED') send({ type: 'sync' })
    })
    return () => {
      channel.current = null
      void supabase.removeChannel(link)
    }
  }, [id, send])
  return { send, online }
}
