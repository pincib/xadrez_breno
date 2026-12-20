import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { coach, cpText, describeMove, lineText } from './coach'

const mv = (fen: string, san: string) => new Chess(fen).move(san)

describe('coach', () => {
  it('descreve captura e o que a peça passa a atacar', () => {
    const fen = '4k3/8/8/3p4/8/2N5/8/4K3 w - - 0 1'
    expect(describeMove(fen, mv(fen, 'Nxd5'))).toBe('O cavalo capturou o peão em d5.')
    const fen2 = '4k3/8/8/8/8/8/8/R3K3 w - - 0 1'
    expect(describeMove(fen2, mv(fen2, 'Ra8+'))).toMatch(/dando xeque/)
  })
  it('linha numerada em português', () => {
    expect(lineText(new Chess().fen(), ['e2e4', 'e7e5', 'g1f3'])).toBe('1. e4 e5 2. Cf3')
    expect(lineText('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', ['e7e5', 'g1f3'])).toBe('1… e5 2. Cf3')
  })
  it('avaliação em texto', () => {
    expect(cpText(130)).toBe('+1,3')
    expect(cpText(-50)).toBe('-0,5')
    expect(cpText(9999)).toBe('mate a seu favor')
  })
  it('lance ruim: mostra ameaça e o melhor lance com sequência', () => {
    // Dh5 deixa a dama no ataque do cavalo f6
    const fen = 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 2 3'
    const r = coach(fen, mv(fen, 'Qh5'), 'Capivara', { cp: 30, best: 'g1f3', pv: ['g1f3', 'b8c6'] }, { cp: -900, best: 'f6h5', pv: ['f6h5'] })
    const kinds = r.sections.map((s) => s.kind)
    expect(kinds).toEqual(['move', 'eval', 'threat', 'better', 'tip'])
    expect(r.sections[2].text).toMatch(/Cxh5, capturando a dama em h5/)
    expect(r.sections[3].text).toMatch(/^Cf3/)
    expect(r.sections[3].text).toMatch(/Sequência provável: 3\. Cf3 Cc6/)
    expect(r.sections[4].text).toMatch(/protegido/)
  })
  it('lance bom: só elogia e mostra o plano (sem ameaça)', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    const r = coach(fen, mv(fen, 'Nf3'), 'Ótimo', { cp: 30, best: 'g1f3', pv: ['g1f3'] }, { cp: 30, best: 'b8c6', pv: ['b8c6', 'f1b5'] })
    expect(r.sections.map((s) => s.kind)).toEqual(['move', 'eval', 'better', 'plan', 'tip'])
    expect(r.sections[3].text).toBe('2… Cc6 3. Bb5')
  })
})
