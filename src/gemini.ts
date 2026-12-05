/**
 * Client serveur partagé pour la génération de chroniques humoristiques via l'API Gemini (D102).
 *
 * Modèle principal : `gemini-4-hydrogen` en mode `thinkingLevel: 'low'` (qualité comique
 * et pertinence maximales tout en évitant la latence du mode `high` par défaut).
 * Replis rapides : `gemini-3.5-flash` puis `gemini-3.5-flash-lite` (`thinkingLevel: 'minimal'`).
 *
 * Ce module est strictement côté serveur : la clé `GEMINI_API_KEY` (ou `GOOGLE_API_KEY`)
 * est transmise par en-tête HTTP `x-goog-api-key` (compatible clés `AQ.` et `AIza`)
 * et jamais exposée au navigateur ni dans les URLs.
 */

export interface GeminiModelConfig {
  model: string
  thinkingLevel: 'low' | 'minimal'
  timeoutMs: number
  minMaxOutputTokens: number
}

export const GEMINI_CHRONICLE_MODELS: readonly GeminiModelConfig[] = [
  {
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'low',
    timeoutMs: 11000,
    minMaxOutputTokens: 2048,
  },
  {
    model: 'gemini-3.5-flash',
    thinkingLevel: 'minimal',
    timeoutMs: 5000,
    minMaxOutputTokens: 1024,
  },
  {
    model: 'gemini-3.5-flash-lite',
    thinkingLevel: 'minimal',
    timeoutMs: 4000,
    minMaxOutputTokens: 1024,
  },
] as const

export interface GeminiChronicleRequest {
  systemInstruction?: string
  prompt: string
  maxOutputTokens?: number
  temperature?: number
}

export interface GeminiChronicleResult {
  headline: string
  chronicle: string
  model: string
}

const CHRONICLE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    headline: { type: 'STRING' },
    chronicle: { type: 'STRING' },
  },
  required: ['headline', 'chronicle'],
} as const

export function getGeminiApiKey(): string {
  const env = process.env
  return (env['GEMINI_API_KEY'] || env['GOOGLE_API_KEY'] || '').trim()
}

export function extractChronicleFromResponse(data: unknown): {
  headline: string
  chronicle: string
} | null {
  const candidates = (data as { candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> })
    ?.candidates
  const parts = candidates?.[0]?.content?.parts
  if (!Array.isArray(parts) || parts.length === 0) return null

  const rawText = parts
    .filter((part) => !part.thought && typeof part.text === 'string')
    .map((part) => part.text as string)
    .join('')
    .trim()

  if (!rawText) return null

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim()

  try {
    const parsed = JSON.parse(cleaned) as { headline?: unknown; chronicle?: unknown }
    if (
      typeof parsed?.headline === 'string' &&
      typeof parsed?.chronicle === 'string' &&
      parsed.headline.trim().length >= 5 &&
      parsed.chronicle.trim().length > 20
    ) {
      return {
        headline: parsed.headline.trim(),
        chronicle: parsed.chronicle.trim(),
      }
    }
  } catch {
    return null
  }
  return null
}

export async function generateGeminiChronicle({
  systemInstruction,
  prompt,
  maxOutputTokens = 2048,
  temperature = 0.9,
}: GeminiChronicleRequest): Promise<GeminiChronicleResult | null> {
  const apiKey = getGeminiApiKey()
  if (!apiKey) return null

  for (const cfg of GEMINI_CHRONICLE_MODELS) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs)
    try {
      const body: Record<string, unknown> = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature,
          maxOutputTokens: Math.max(maxOutputTokens, cfg.minMaxOutputTokens),
          responseMimeType: 'application/json',
          responseSchema: CHRONICLE_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: cfg.thinkingLevel,
          },
        },
      }

      if (systemInstruction) {
        body.systemInstruction = { parts: [{ text: systemInstruction }] }
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        }
      )

      if (!res.ok) continue
      const data = await res.json()
      const parsed = extractChronicleFromResponse(data)
      if (parsed) {
        return { ...parsed, model: cfg.model }
      }
    } catch {
      // Timeout ou erreur réseau : on bascule sur le modèle suivant, puis sur le repli déterministe
    } finally {
      clearTimeout(timer)
    }
  }

  return null
}
