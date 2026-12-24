import { botNames, profiles, type Profile } from '@/bots'

/** Boutons « Ajouter / Retirer » des bots de répétition, communs aux salons TV (D129, D145). */
export function BotButtons({ active, full, busy = false, onToggle }: {
  active: Profile[], full: boolean, busy?: boolean, onToggle: (profile: Profile) => void
}) {
  return <>
    <strong className="mr-2 text-sm">Bots de test</strong>
    {profiles.map(profile => {
      const on = active.includes(profile)
      return <button key={profile} type="button" aria-pressed={on} disabled={busy || (!on && full)}
        onClick={() => onToggle(profile)}
        className={'rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-50 ' +
          (on ? 'bg-teal-300 text-slate-950' : 'bg-slate-700 text-white hover:bg-slate-600')}>
        {on ? 'Retirer' : 'Ajouter'} {botNames[profile]}
      </button>
    })}
  </>
}
