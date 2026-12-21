import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { LESSONS, matches } from '../lessons/lessons'
import { checkMove, PUZZLES } from './puzzles'

const play = (g: Chess, uci: string) => g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? 'q' })

describe('puzzles.json', () => {
  it('30 puzzles por tema', () => {
    for (const t of ['mateIn1', 'mateIn2', 'fork', 'pin', 'skewer', 'hangingPiece'])
      expect(PUZZLES.filter((p) => p.theme === t)).toHaveLength(30)
  })
  it.each(PUZZLES.map((p) => [p.id, p] as const))('%s: lance inicial + solução legais, mate termina em mate', (_, p) => {
    const g = new Chess(p.fen)
    play(g, p.setup)
    for (const u of p.solution) play(g, u)
    if (p.theme.startsWith('mate')) expect(g.isCheckmate()).toBe(true)
    expect(p.accept).toContain(p.solution[0])
  })
})

describe('checkMove', () => {
  const mate2 = PUZZLES.find((p) => p.theme === 'mateIn2' && p.solution.length === 3)!
  it('fluxo completo do mate em 2', () => {
    const g = new Chess(mate2.fen)
    play(g, mate2.setup)
    expect(checkMove(mate2, 0, g.fen(), mate2.solution[0])).toBe('correct')
    play(g, mate2.solution[0]); play(g, mate2.solution[1])
    expect(checkMove(mate2, 2, g.fen(), mate2.solution[2])).toBe('solved')
  })
  it('lance errado', () => {
    const p = PUZZLES.find((x) => x.theme === 'fork')!
    const g = new Chess(p.fen)
    play(g, p.setup)
    const wrong = g.moves({ verbose: true }).find((m) => m.lan !== p.solution[0])!
    expect(checkMove(p, 0, g.fen(), wrong.lan)).toBe('wrong')
  })
})

describe('aulas', () => {
  for (const l of LESSONS)
    for (const [i, s] of l.steps.entries())
      it(`${l.id} passo ${i + 1}: lances esperados são legais`, () => {
        const legal = new Chess(s.fen).moves({ verbose: true }).map((m) => m.lan)
        for (const e of s.expect ?? []) expect(legal.some((u) => u.startsWith(e))).toBe(true)
      })

  it('passo de mate realmente dá mate', () => {
    const s = LESSONS.find((l) => l.id === 'mates')!.steps[0]
    const g = new Chess(s.fen)
    play(g, s.expect![0])
    expect(g.isCheckmate()).toBe(true)
    expect(matches(s, 'a1a8')).toBe(true)
    expect(matches(s, 'a1a7')).toBe(false)
  })
})

describe('aulas novas', () => {
  const step = (id: string, i: number) => LESSONS.find((l) => l.id === id)!.steps[i]
  it('mate com rei e torre termina em mate', () => {
    const s = step('mate_torre', 2)
    const g = new Chess(s.fen)
    play(g, s.expect![0])
    expect(g.isCheckmate()).toBe(true)
  })
  it('xeque duplo: dois atacantes no rei', () => {
    const s = step('descoberto', 2)
    for (const e of s.expect!) {
      const g = new Chess(s.fen)
      play(g, e)
      expect(g.attackers('e8', 'w')).toHaveLength(2)
    }
  })
  it('posições das aulas começam sem rei de quem não joga em xeque', () => {
    for (const l of LESSONS)
      for (const s of l.steps) {
        const [b, turn, , , ...rest] = s.fen.split(' ')
        const flipped = [b, turn === 'w' ? 'b' : 'w', '-', '-', ...rest].join(' ')
        expect(new Chess(flipped).inCheck(), `${l.id}: ${s.fen}`).toBe(false)
      }
  })
  it('18 aulas em 2 trilhas, sem ids perdidos', () => {
    expect(LESSONS).toHaveLength(18)
    expect(LESSONS.every(Boolean)).toBe(true)
  })
  it.each([['armadilhas', 1], ['empate', 1], ['defensor', 2], ['sufocado', 1]] as const)('%s passo %i termina em mate', (id, i) => {
    const s = step(id, i)
    const g = new Chess(s.fen)
    play(g, s.expect![0])
    expect(g.isCheckmate()).toBe(true)
  })
  it('afogamento é empate', () => expect(new Chess(step('empate', 0).fen).isStalemate()).toBe(true))
})
