// Camada 2 do tutor: IA da NVIDIA (API compatível com OpenAI em integrate.api.nvidia.com).
// A chave fica só no localStorage deste aparelho (PRD RF20): nunca vai para o Supabase nem para logs.
const KEY = 'xm.nvidia.key'
const MODEL = 'xm.nvidia.model'
export const DEFAULT_MODEL = 'meta/llama-3.3-70b-instruct'

const TUTOR_SYSTEM =
  'Você é um tutor de xadrez paciente para iniciantes. Responda sempre em português do Brasil, ' +
  'em até 5 frases curtas, explicando qualquer termo técnico. Use notação em português (R, D, T, B, C).'

function read(k: string) {
  try {
    return localStorage.getItem(k) ?? ''
  } catch {
    return ''
  }
}

export function getNvidiaConfig() {
  return { key: read(KEY), model: read(MODEL) || DEFAULT_MODEL }
}

export function saveNvidiaConfig(key: string, model: string) {
  try {
    if (key.trim()) localStorage.setItem(KEY, key.trim())
    else localStorage.removeItem(KEY)
    localStorage.setItem(MODEL, model.trim() || DEFAULT_MODEL)
  } catch {
    /* storage bloqueado (aba anônima): não dá para salvar */
  }
}

export async function askNvidia(prompt: string, system = TUTOR_SYSTEM): Promise<string> {
  const { key, model } = getNvidiaConfig()
  if (!key) throw new Error('Chave da NVIDIA não configurada.')
  const res = await fetch('/api/nvidia/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      temperature: 0.4,
      max_tokens: 450,
    }),
  })
  if (!res.ok) throw new Error(`A NVIDIA respondeu com erro ${res.status}.`)
  const data = await res.json()
  return data.choices?.[0]?.message?.content?.trim() ?? ''
}

/**
 * Para o coach: a IA NÃO calcula xadrez (LLMs alucinam peças olhando só o FEN).
 * Recebe os fatos já provados pelo Stockfish e só os traduz em explicação didática.
 */
export function explainMove(fenBefore: string, san: string, bestSan?: string, facts?: string) {
  return askNvidia(
    `Lance jogado: ${san}` +
      (bestSan ? `\nMelhor lance segundo o Stockfish: ${bestSan}` : '') +
      (facts ? `\nFatos calculados pelo Stockfish (corretos; use SÓ estes fatos, não invente peças, casas ou ameaças):\n${facts}` : '') +
      `\n(FEN só como referência, não analise a posição por conta própria: ${fenBefore})` +
      '\nExplique para um iniciante, usando as linhas e motivos acima, por que o lance foi bom ou ruim e o que observar na próxima vez.',
  )
}
