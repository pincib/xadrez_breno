import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'

export type Classification = 'Brilhante' | 'Grande' | 'Livro' | 'Ótimo' | 'Bom' | 'Imprecisão' | 'Erro' | 'Capivara'
export const GOOD: Classification[] = ['Brilhante', 'Grande', 'Livro', 'Ótimo', 'Bom']
export const LABEL: Record<Classification, string> = {
  Brilhante: 'Brilhante!!', Grande: 'Grande lance!', Livro: 'Lance de livro', Ótimo: 'Ótimo lance', Bom: 'Bom lance',
  Imprecisão: 'Imprecisão', Erro: 'Erro', Capivara: 'Capivara — Erro grave',
}

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const NAME: Record<PieceSymbol, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' }
const ART: Record<PieceSymbol, string> = { p: 'seu', n: 'seu', b: 'seu', r: 'sua', q: 'sua', k: 'seu' }
/** SAN em português: R rei, D dama, T torre, B bispo, C cavalo. */
export const pt = (san: string) => san.replace(/[KQRN]/g, (c) => ({ K: 'R', Q: 'D', R: 'T', N: 'C' })[c]!)

/** Chance de vitória (0–100) a partir de centipeões de quem jogou — curva do Lichess. */
export const winPct = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1)
/** Precisão de um lance (0–100) pela queda de Win% — fórmula do Lichess. */
export const moveAccuracy = (drop: number) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, drop)) - 3.1669 + 1))

/**
 * Classifica pela queda de Win% (do ponto de vista de quem jogou), como Lichess/Chess.com:
 * cair de +6 para +4,5 quase não muda a chance de vitória; cair de +0,5 para -1 muda muito.
 * `onlyMove`: o 2º melhor lance (MultiPV) era bem pior — achar o único lance é "Grande lance".
 */
export function classify(bestCp: number, playedCp: number, isBest: boolean, sacrifice = false, onlyMove = false): Classification {
  const drop = Math.max(0, winPct(bestCp) - winPct(playedCp))
  if (isBest || drop <= 2) return isBest && sacrifice && playedCp > -50 ? 'Brilhante' : isBest && onlyMove ? 'Grande' : 'Ótimo'
  if (drop < 5) return 'Bom'
  if (drop < 10) return 'Imprecisão'
  if (drop < 20) return 'Erro'
  return 'Capivara'
}

/** Peça de `color` atacada e sem proteção suficiente (atacante mais barato ou ninguém defendendo). */
export function hangingPieces(g: Chess, color: Color) {
  const enemy = color === 'w' ? 'b' : 'w'
  const out: { square: Square; type: PieceSymbol }[] = []
  for (const p of g.board().flat()) {
    if (!p || p.color !== color || p.type === 'k') continue
    const attackers = g.attackers(p.square, enemy)
    if (!attackers.length) continue
    // rei só captura peça sem defesa: vale "infinito" como atacante
    const cheapest = Math.min(...attackers.map((s) => VALUE[g.get(s)!.type] || 100))
    if (!g.attackers(p.square, color).length || cheapest < VALUE[p.type]) out.push({ square: p.square, type: p.type })
  }
  return out.sort((a, b) => VALUE[b.type] - VALUE[a.type])
}

/** Sacrifício: a peça que acabou de jogar (cavalo ou maior) fica pendurada e vale mais do que capturou. */
export function isSacrifice(after: Chess, m: Move) {
  const type = m.promotion ?? m.piece
  return VALUE[type] >= 3 && VALUE[type] > (m.captured ? VALUE[m.captured] : 0)
    && hangingPieces(after, m.color).some((h) => h.square === m.to)
}

/** Captura que ganha material: peça sem defesa ou mais valiosa que a atacante. */
function isFreeCapture(before: Chess, m: Move) {
  if (!m.captured) return false
  const after = new Chess(before.fen())
  after.move(m)
  return !after.attackers(m.to, after.turn()).length || VALUE[m.captured] > VALUE[m.piece]
}

function uciToMove(fen: string, uci: string): Move | null {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return null
  }
}

const CENTER = ['d4', 'e4', 'd5', 'e5']

/** Frase curta descrevendo o que um lance tem de bom (usada no elogio e na Dica). */
export function describeGood(fenBefore: string, m: Move): string | null {
  const g = new Chess(fenBefore)
  const after = new Chess(fenBefore)
  after.move(m)
  if (after.isCheckmate()) return `${pt(m.san)} é xeque-mate! O rei adversário não tem para onde fugir.`
  if (isFreeCapture(g, m)) return `${pt(m.san)} captura ${NAME[m.captured!]} e ganha material.`
  if (m.isKingsideCastle() || m.isQueensideCastle()) return 'Roque! O rei fica protegido e a torre entra no jogo.'
  const fullMove = Number(fenBefore.split(' ')[5])
  if (fullMove <= 10 && (m.piece === 'n' || m.piece === 'b') && (m.from[1] === '1' || m.from[1] === '8'))
    return `Bom desenvolvimento: ${m.piece === 'n' ? 'o cavalo' : 'o bispo'} sai da casa inicial e ajuda no jogo.`
  if (CENTER.includes(m.to) && fullMove <= 12) return `${pt(m.san)} briga pelo centro do tabuleiro.`
  if (after.inCheck()) return `${pt(m.san)} dá xeque e obriga o rei a reagir.`
  return null
}

/**
 * Explicação em português para o lance jogado. Nunca contradiz o motor:
 * se a classificação é boa, só elogia; se é ruim, só aponta o problema.
 */
export function explain(fenBefore: string, played: Move, bestUci: string | undefined, cls: Classification): string {
  const best = bestUci ? uciToMove(fenBefore, bestUci) : null
  if (GOOD.includes(cls)) {
    return describeGood(fenBefore, played) ?? (cls === 'Ótimo' || cls === 'Brilhante' ? 'Exatamente o lance que o motor escolheria. Muito bem!' : 'Lance sólido. Continue assim!')
  }

  const before = new Chess(fenBefore)
  if (best) {
    const afterBest = new Chess(fenBefore)
    afterBest.move(best)
    if (afterBest.isCheckmate()) return `Você tinha xeque-mate em 1 com ${pt(best.san)}! Sempre procure xeques primeiro.`
  }

  const after = new Chess(fenBefore)
  after.move(played)
  const hanging = hangingPieces(after, played.color)[0]
  if (hanging) {
    return `Cuidado! ${ART[hanging.type][0].toUpperCase() + ART[hanging.type].slice(1)} ${NAME[hanging.type]} em ${hanging.square} ficou sem proteção e pode ser capturad${ART[hanging.type] === 'sua' ? 'a' : 'o'}.`
  }
  if (best && isFreeCapture(before, best)) return `Você podia capturar ${NAME[best.captured!]} em ${best.to} de graça com ${pt(best.san)}.`
  if (best) return `O melhor era ${pt(best.san)}. ${describeGood(fenBefore, best) ?? ''}`.trim()
  return 'Esse lance piorou sua posição.'
}

/** Texto da Dica (RF09) a partir do melhor lance. */
export function hintText(fen: string, bestUci: string): string {
  const m = uciToMove(fen, bestUci)
  if (!m) return 'Pense em quais peças estão atacadas.'
  return describeGood(fen, m) ?? `Procure um bom lance com ${ART[m.piece]} ${NAME[m.piece]} em ${m.from}.`
}
