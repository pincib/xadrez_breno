import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { pt, classify, winPct, moveAccuracy, explain, hangingPieces, hintText, isSacrifice } from './tutor'

const mv = (fen: string, san: string) => new Chess(fen).move(san)

describe('classify', () => {
  it('faixas de perda', () => {
    expect(classify(30, 30, true)).toBe('Ótimo')
    expect(classify(30, 0, false)).toBe('Bom')
    expect(classify(30, -50, false)).toBe('Imprecisão')
    expect(classify(30, -100, false)).toBe('Erro')
    expect(classify(30, -400, false)).toBe('Capivara')
  })
  it('melhor lance com sacrifício = Brilhante', () => expect(classify(200, 200, true, true)).toBe('Brilhante'))
  it('único lance = Grande', () => expect(classify(50, 50, true, false, true)).toBe('Grande'))
  it('Win%: +6 → +4,5 é leve; +0,5 → -1 é grave', () => {
    expect(classify(600, 450, false)).toBe('Imprecisão') // antes era Erro
    expect(classify(50, -100, false)).toBe('Erro')
    expect(winPct(0)).toBe(50)
    expect(moveAccuracy(0)).toBeCloseTo(100, 0)
  })
  it('muito ganho, mate longo perdido não é Capivara', () => expect(classify(9990, 900, false)).not.toBe('Capivara'))
})

it('notação em português', () => {
  expect(pt('Nxe5+')).toBe('Cxe5+')
  expect(pt('e8=Q')).toBe('e8=D')
  expect(pt('Kxb2')).toBe('Rxb2')
})

describe('heurísticas', () => {
  it('peça pendurada', () => {
    // dama branca em h5 atacada pelo cavalo f6, sem defesa
    const g = new Chess('rnbqkb1r/pppp1ppp/5n2/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 2 3')
    expect(hangingPieces(g, 'w')[0]).toMatchObject({ square: 'h5', type: 'q' })
  })
  it('peça defendida encostada no rei não é pendurada', () => {
    // torre preta d5 defendida pelo bispo f7, atacada só pelo rei branco e4
    const g = new Chess('8/5b2/8/3r4/4K3/8/8/7k w - - 0 1')
    expect(hangingPieces(g, 'b')).toEqual([])
  })
  it('sacrifício só quando a peça jogada fica pendurada', () => {
    // Bxf7+: bispo capturado pelo rei sem defesa = sacrifício
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'
    const g = new Chess(fen); const m = g.move('Bxf7+')
    expect(isSacrifice(g, m)).toBe(true)
    // lance calmo com um peão preto já pendurado em outro lugar não é sacrifício
    const q = new Chess('rnbqkbnr/ppp2ppp/8/3pp3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3'); const m2 = q.move('Nc3')
    expect(isSacrifice(q, m2)).toBe(false)
  })
  it('explica peça pendurada após lance ruim', () => {
    const fen = 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 2 3'
    const txt = explain(fen, mv(fen, 'Qh5'), 'g1f3', 'Capivara')
    expect(txt).toMatch(/dama em h5 ficou sem proteção/)
  })
  it('mate em 1 perdido', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1'
    expect(explain(fen, mv(fen, 'h3'), 'a1a8', 'Erro')).toMatch(/xeque-mate em 1 com Ta8/)
  })
  it('captura grátis perdida', () => {
    const fen = '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1'
    expect(explain(fen, mv(fen, 'Kf2'), 'd1d5', 'Erro')).toMatch(/capturar cavalo em d5 de graça/)
  })
  it('roque elogiado', () => {
    const fen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'
    expect(explain(fen, mv(fen, 'O-O'), 'e1g1', 'Ótimo')).toMatch(/Roque/)
  })
  it('desenvolvimento elogiado', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    expect(explain(fen, mv(fen, 'Nf3'), 'g1f3', 'Ótimo')).toMatch(/desenvolvimento/)
  })
  it('lance bom nunca recebe crítica', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    expect(explain(fen, mv(fen, 'Qg4'), 'g1f3', 'Bom')).not.toMatch(/Cuidado|melhor era/)
  })
  it('dica descreve o melhor lance', () => {
    expect(hintText('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'a1a8')).toMatch(/xeque-mate/)
  })
})
