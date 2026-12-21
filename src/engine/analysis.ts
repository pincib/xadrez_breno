import { Chess, type Move } from 'chess.js'
import { bookName } from '../game/info'
import { coach, cpText, lineText, type CoachReport } from '../tutor/coach'
import { tactics } from '../tutor/tactics'
import { classify, explain, GOOD, hangingPieces, LABEL, moveAccuracy, winPct, type Classification } from '../tutor/tutor'
import { getEngine, whiteCp } from './engine'

export type PvLine = { move: string; cp: number; pv: string[] } // cp do ponto de vista das Brancas
export type Analysis = { cp: number; best?: string; pv: string[]; lines: PvLine[] }
export type Feedback = {
  cls?: Classification; text: string; fenBefore?: string; san?: string; best?: string; ai?: string; report?: CoachReport
  acc?: number // precisão do lance (0-100, fórmula do Lichess)
  facts?: string // fatos provados pelo motor, para a IA só traduzir (não calcular)
}

const MULTI_PV = 3
const PIECE = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' } as const
const cache = new Map<string, Promise<Analysis>>()
const CACHE_MAX = 500
let cloudOffUntil = 0

/** Lichess Cloud Eval (grátis, profundidade 30+) para posições conhecidas; null se não houver. */
async function cloudEval(fen: string, depth: number): Promise<PvLine[] | null> {
  if (Date.now() < cloudOffUntil) return null
  try {
    const r = await fetch(`https://lichess.org/api/cloud-eval?fen=${encodeURIComponent(fen)}&multiPv=${MULTI_PV}`, { signal: AbortSignal.timeout(1000) })
    if (r.status === 429 || r.status >= 500) throw new Error('cloud')
    if (!r.ok) return null // 404: posição desconhecida, a nuvem segue ok
    const d = await r.json()
    if (!(d.depth >= depth) || !d.pvs?.length) return null
    // a nuvem já devolve do ponto de vista das Brancas
    return d.pvs.map((p: { moves: string; cp?: number; mate?: number }) => {
      const pv = p.moves.split(' ')
      return { move: pv[0], pv, cp: p.mate != null ? whiteCp({ mate: p.mate }, 'w') : p.cp ?? 0 }
    })
  } catch {
    cloudOffUntil = Date.now() + 5 * 60_000 // circuit breaker: pula a nuvem por 5 min
    return null // offline, limite de uso, timeout ou CORS: cai no Stockfish local
  }
}

/** Avaliação MultiPV com cache por FEN+profundidade. 13 no jogo, 16 na revisão. */
export function analyze(fen: string, depth = 13): Promise<Analysis> {
  const k = `${depth} ${fen}`
  if (!cache.has(k)) {
    const turn = fen.split(' ')[1] as 'w' | 'b'
    cache.set(k, (async () => {
      const lines = (await cloudEval(fen, depth)) ??
        (await getEngine().search(fen, { depth, multiPv: MULTI_PV })).map((l) => ({ move: l.move, pv: l.pv, cp: whiteCp(l.score, turn) }))
      const [l] = lines
      // vazio fora de fim de jogo = cancelado/motor morto: não fica preso no cache como 0.0
      if (!l && !new Chess(fen).isGameOver()) cache.delete(k)
      return l ? { cp: l.cp, best: l.move, pv: l.pv, lines } : { cp: 0, pv: [], lines: [] }
    })().catch((e) => { cache.delete(k); throw e }))
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!)
  }
  return cache.get(k)!
}

function play(fen: string, uci?: string): Move | null {
  if (!uci) return null
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return null
  }
}

/** Avalia um lance já jogado: classificação, frase curta, relatório do coach e fatos para a IA. */
export async function judgeMove(fenBefore: string, m: Move, fenAfter: string, depth = 13): Promise<Feedback> {
  const [a, b] = await Promise.all([analyze(fenBefore, depth), analyze(fenAfter, depth)])
  const sign = m.color === 'w' ? 1 : -1
  const after = new Chess(fenAfter)
  const uci = m.from + m.to + (m.promotion ?? '')
  const mate = after.isCheckmate()
  const isBest = a.best === uci || mate
  const sacrifice = isBest && hangingPieces(after, m.color).length > 0
  // se o lance está no MultiPV, usa a nota da mesma busca: evita ruído de profundidade entre duas buscas
  const line = a.lines.find((l) => l.move === uci)
  const bestCp = a.cp * sign
  const playedCp = mate ? bestCp : line ? line.cp * sign : b.cp * sign // após o mate não há linha: cp viria 0
  const wBefore = winPct(bestCp), wAfter = winPct(playedCp)
  // único lance: o 2º melhor perde 20+ pontos de Win% e a posição não estava ganha de qualquer jeito
  const second = a.lines[1] ? winPct(a.lines[1].cp * sign) : null
  const onlyMove = second != null && wBefore - second >= 20 && second < 90
  const drop = Math.max(0, wBefore - wAfter)
  const book = bookName(fenAfter)
  let cls: Classification = book && drop < 5 ? 'Livro' : classify(bestCp, playedCp, isBest, sacrifice, onlyMove)
  // mate em até 3 perdido: para iniciante isso é Erro, mesmo seguindo ganho
  if (bestCp >= 9997 && playedCp < 9000 && GOOD.concat('Imprecisão').includes(cls)) cls = 'Erro'
  const report = coach(fenBefore, m, cls, { ...a, cp: a.cp * sign }, { ...b, cp: b.cp * sign })
  if (cls === 'Livro') report.headline = `Lance de livro: ${book}.`
  const text = cls === 'Livro' ? `Lance de livro (${book}).` : explain(fenBefore, m, a.best, cls)

  // fatos para a IA: tudo já calculado, ela só explica
  const reply = play(fenAfter, b.best)
  const motifs = [
    ...tactics(fenBefore, m),
    ...(reply ? tactics(fenAfter, reply).map((t) => `(resposta do adversário) ${t}`) : []),
    ...hangingPieces(after, m.color).map((h) => `Peça pendurada: ${PIECE[h.type]} em ${h.square}.`),
  ]
  const facts = [
    `Avaliação antes: ${cpText(a.cp * sign)} (Win% ${wBefore.toFixed(0)}) · depois: ${cpText(b.cp * sign)} (Win% ${wAfter.toFixed(0)})`,
    `Classificação: ${LABEL[cls]}${book ? ` (abertura: ${book})` : ''}`,
    a.pv.length ? `Linha do melhor lance: ${lineText(fenBefore, a.pv, 5)}` : '',
    b.pv.length ? `Linha principal após o lance jogado (refutação, se o lance foi ruim): ${lineText(fenAfter, b.pv, 5)}` : '',
    motifs.length ? `Motivos táticos detectados: ${motifs.join(' ')}` : 'Nenhum motivo tático detectado.',
  ].filter(Boolean).join('\n')

  return { cls, text, fenBefore, san: m.san, best: a.best, report, acc: moveAccuracy(drop), facts }
}
