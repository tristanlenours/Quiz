export const botNames = { casual: '🤖 Casual', competitive: '🤖 Compétitif' }
export type Profile = keyof typeof botNames
export const profiles = Object.keys(botNames) as Profile[]

export function botProfile(p: { client_session_id: string }): Profile | undefined {
  return profiles.find(k => p.client_session_id.startsWith('bot:' + k + ':'))
}

const tactics = ['attack', 'bet', 'half', 'pass'] as const
export type BotDecision = {
  pick: number
  certainty: number
  delay: number
  tactic: typeof tactics[number]
  defend: boolean
}

export type BotPlan = {
  source: 'DeepSeek V4.1' | 'Simulation locale'
  decisions: Record<Profile, BotDecision>
}

export function decision(profile: Profile, raw?: Partial<BotDecision>, random = Math.random): BotDecision {
  const pro = profile === 'competitive'
  const clamp = (v: number | undefined, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min + random() * (max - min)
  return {
    pick: raw?.pick !== undefined && Number.isInteger(raw.pick) && raw.pick >= 0 && raw.pick <= 3 ? raw.pick : -1,
    certainty: pro ? clamp(raw?.certainty, 0.6, 0.94) : clamp(raw?.certainty, 0.3, 0.7),
    delay: Math.round(pro ? clamp(raw?.delay, 800, 3900) : clamp(raw?.delay, 2900, 9800)),
    tactic: raw?.tactic && tactics.includes(raw.tactic) ? raw.tactic : pro ? 'attack' : 'half',
    defend: typeof raw?.defend === 'boolean' ? raw.defend : pro || random() < 0.55,
  }
}

export function localPlan(): BotPlan {
  return {
    source: 'Simulation locale',
    decisions: { casual: decision('casual'), competitive: decision('competitive') },
  }
}

type Stock = { attack: boolean, half: number, bet: boolean, hourglass: number, banana: number, mushroom: number }
export function botAction(d: BotDecision, stock: Stock, target: string | undefined, wave: boolean) {
  if (wave && target) return 'wave'
  if (stock.hourglass && target) return 'hourglass:' + target
  if (stock.banana && target) return 'banana:' + target
  if (stock.mushroom) return 'mushroom'
  if (d.tactic === 'pass') return 'pass'
  const options = {
    attack: stock.attack && target ? 'attack:' + target : null,
    half: stock.half > 0 ? 'half' : null,
    bet: stock.bet ? 'bet' : null,
  }
  return options[d.tactic] || options.attack || options.bet || options.half || 'pass'
}

// Simuler la reconnaissance d’un extrait sans envoyer l’audio ou le corrigé au modèle.
// Pour le texte, retenir sa proposition ou un autre choix en cas d’hésitation.
export function botPick<T extends { is_correct: boolean }>(
  d: BotDecision,
  choices: T[],
  recognition: boolean,
  random = Math.random,
) {
  const guess = (recognition || !choices[d.pick]) ? choices.find(c => c.is_correct)! : choices[d.pick]
  const chance = choices.length === 2 ? Math.max(0.55, d.certainty + 0.09) : d.certainty
  if (random() < chance) return guess
  const rest = choices.filter(c => c !== guess)
  return rest[Math.floor(random() * rest.length)]
}
