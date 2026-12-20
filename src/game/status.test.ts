import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { statusText } from './status'

const play = (fen: string, ...moves: string[]) => {
  const g = new Chess(fen)
  for (const m of moves) g.move(m)
  return g
}
const START = new Chess().fen()

describe('regras especiais e fim de jogo', () => {
  it('roque curto e longo', () => {
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'
    expect(play(fen, 'O-O').get('g1')?.type).toBe('k')
    expect(play(fen, 'O-O-O').get('c1')?.type).toBe('k')
  })
  it('en passant', () => {
    expect(play('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'exd6').get('d5')).toBeUndefined()
  })
  it('promoção', () => {
    expect(play('8/P6k/8/8/8/8/8/K7 w - - 0 1', 'a8=Q').get('a8')?.type).toBe('q')
  })
  it('xeque', () => {
    expect(statusText(play('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'Ra8'))).toBe('Pretas em xeque!')
  })
  it('xeque-mate', () => {
    expect(statusText(play(START, 'e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'))).toBe('Xeque-mate! Brancas vencem.')
  })
  it('afogamento', () => {
    expect(statusText(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toMatch(/afogamento/)
  })
  it('regra dos 50 lances', () => {
    expect(statusText(new Chess('4k3/8/8/8/8/8/8/R3K3 w - - 100 80'))).toMatch(/50 lances/)
  })
  it('repetição tripla', () => {
    expect(statusText(play(START, 'Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8'))).toMatch(/repetição/)
  })
  it('início', () => expect(statusText(new Chess())).toBe('Vez das Brancas.'))
})
