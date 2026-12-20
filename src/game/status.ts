import type { Chess } from 'chess.js'

const name = (c: 'w' | 'b') => (c === 'w' ? 'Brancas' : 'Pretas')

export function statusText(g: Chess): string {
  if (g.isCheckmate()) return `Xeque-mate! ${name(g.turn() === 'w' ? 'b' : 'w')} vencem.`
  if (g.isStalemate()) return 'Empate por afogamento (rei sem lances e sem xeque).'
  if (g.isThreefoldRepetition()) return 'Empate por repetição de posição.'
  if (g.isInsufficientMaterial()) return 'Empate por material insuficiente.'
  if (g.isDraw()) return 'Empate pela regra dos 50 lances.'
  if (g.inCheck()) return `${name(g.turn())} em xeque!`
  return `Vez das ${name(g.turn())}.`
}
