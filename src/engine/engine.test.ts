import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'
import { describe, expect, it } from 'vitest'
import { BOT_LEVELS, pickMove } from './bot'
import { Engine, whiteCp } from './engine'

const require = createRequire(import.meta.url)

// Mesmo build lite-single do navegador, rodando no Node.
function nodeEngine() {
  const path = require('stockfish').findEngine('lite-single')
  const child = spawn(process.execPath, [path], { stdio: 'pipe' })
  const engine = new Engine({
    send: (c) => child.stdin.write(c + '\n'),
    onLine: (cb) => createInterface({ input: child.stdout }).on('line', cb),
  })
  return { engine, child }
}

describe('pickMove', () => {
  const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  it('sem sorteio de erro, joga o melhor lance', () => {
    expect(pickMove(start, BOT_LEVELS[4], ['e2e4', 'd2d4'], () => 0.5)).toBe('e2e4')
  })
  it('no erro do Aprendiz, joga um lance legal', () => {
    const m = pickMove(start, BOT_LEVELS[0], ['e2e4'], () => 0.01)
    expect(m).toMatch(/^[a-h][1-8][a-h][1-8]$/)
  })
  it('no erro com MultiPV, sorteia entre as linhas do motor', () => {
    expect(['a', 'b', 'c']).toContain(pickMove(start, BOT_LEVELS[1], ['a', 'b', 'c'], () => 0.1))
  })
})

describe('whiteCp', () => {
  it('converte para o ponto de vista das brancas', () => {
    expect(whiteCp({ cp: 50 }, 'b')).toBe(-50)
    expect(whiteCp({ mate: 1 }, 'w')).toBe(9999)
    expect(whiteCp({ mate: -2 }, 'w')).toBe(-9998)
  })
})

describe('Engine (Stockfish real)', () => {
  it('acha o mate em 1', async () => {
    const { engine, child } = nodeEngine()
    const [best] = await engine.search('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', { depth: 6 })
    const lines = await engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { depth: 4, multiPv: 3, skill: 3 })
    child.kill()
    expect(best.move).toBe('a1a8')
    expect(best.score).toEqual({ mate: 1 })
    expect(lines).toHaveLength(3)
  }, 30000)
})
