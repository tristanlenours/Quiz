import { ReactNode } from 'react'
import { StudioGate } from '@/components/StudioGate'

export default function HostLayout({ children }: { children: ReactNode }) {
  return <StudioGate>{children}</StudioGate>
}
