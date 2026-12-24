/** « 🦊 Le renard » : pictogramme agrandi pour les enfants qui ne lisent pas encore. */
export function ChoiceLabel({ body }: { body: string }) {
  const [emoji, ...words] = body.split(' ')
  return words.length
    ? <span className="inline-flex items-center gap-3 text-left leading-tight"><span className="text-[1.7em] leading-none">{emoji}</span>{' '}<span>{words.join(' ')}</span></span>
    : <span className="text-[1.7em] leading-none">{body}</span>
}

/** Une pastille rouge sur un bouton bleu piégerait tout le monde : fond neutre pour les couleurs. */
export const isColorQuestion = (choices: { body: string }[]) =>
  choices.every(({ body }) => /^(🔴|🔵|🟢|🟡|🟠|🟣|⚪) /u.test(body))
