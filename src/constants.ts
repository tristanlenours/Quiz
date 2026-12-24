/** Time until the choices for the question are revealed in ms */
export const TIME_TIL_CHOICE_REVEAL = 5000
/**
 * Cadence propre à un univers (D83, D84, D85) : dans les quiz Lives et Scènes musicales de films, on écoute 10 s avant que les
 * 4 réponses n'apparaissent, et la manche va toujours au bout du chrono, même quand tout le
 * monde a répondu, l'extrait couvrant écoute et chrono. Les autres univers : 5 s, fin anticipée.
 */
const THEME_PACING: Record<string, { choiceRevealMs: number; playsFullRound: boolean }> = {
  lives: { choiceRevealMs: 10000, playsFullRound: true },
  scenes_films: { choiceRevealMs: 10000, playsFullRound: true },
}
/** Œil de lynx (D149) : lever de rideau puis tombée de rideau autour de la scène à mémoriser. */
export const SCENE_INTRO_MS = 3000
export const SCENE_CLOSE_MS = 1500
/** Temps passé sur la scène avant la question, en ms. 0 hors Œil de lynx et pour les questions suivantes d'une scène. */
export function sceneLeadMs(sceneRef?: string | null): number {
  const view = /^scene:[^:]+:0:(\d+)$/.exec(sceneRef ?? '')
  return view ? SCENE_INTRO_MS + Number(view[1]) * 1000 + SCENE_CLOSE_MS : 0
}
/** Délai avant l'apparition des choix (scène éventuelle, puis lecture / écoute), en ms */
export function getChoiceRevealMs(themeId?: string | null, sceneRef?: string | null): number {
  return sceneLeadMs(sceneRef) + (THEME_PACING[themeId ?? '']?.choiceRevealMs ?? TIME_TIL_CHOICE_REVEAL)
}
/** La manche va-t-elle au bout du chrono, réponses de tous les joueurs ou non ? (D84) */
export function playsFullRound(themeId?: string | null): boolean {
  return THEME_PACING[themeId ?? '']?.playsFullRound ?? false
}
/**
 * Durée de l'extrait vidéo, en s : le temps de réponse (D81) ; pour un univers qui joue la
 * manche en entier, l'écoute plus le chrono, pour que le live tourne jusqu'au bout (D84).
 */
export function getExtractDurationSec(themeId: string | null | undefined, answerDurationSec: number): number {
  return playsFullRound(themeId) ? getChoiceRevealMs(themeId) / 1000 + answerDurationSec : answerDurationSec
}
/** Default answer time / excerpt duration of a question in seconds (Décision D20) */
export const DEFAULT_QUESTION_DURATION_SEC = 30
/**
 * Marge laissée au lecteur YouTube pour charger avant de masquer un extrait terminé (D81) :
 * l'extrait part dès l'affichage de la question, il finit donc avant le chrono.
 */
export const VIDEO_END_GRACE_MS = 1000
/** Time that the users have to answer a question in ms */
export const QUESTION_ANSWER_TIME = DEFAULT_QUESTION_DURATION_SEC * 1000
