import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'
import { Chess } from 'chess.js'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { Engine } from './engine'

// Stockfish real (mesmo build do navegador) no lugar do Worker; Cloud Eval desligada para ser determinístico.
const require = createRequire(import.meta.url)
const child = spawn(process.execPath, [require('stockfish').findEngine('lite-single')], { stdio: 'pipe' })
const eng = new Engine({ send: (c) => child.stdin.write(c + '\n'), onLine: (cb) => createInterface({ input: child.stdout }).on('line', cb) })
vi.mock('./engine', async (orig) => ({ ...(await orig<object>()), getEngine: () => eng }))
vi.stubGlobal('fetch', async () => ({ ok: false }))
afterAll(() => { child.kill() })

async function judge(fen: string, san: string) {
  const { judgeMove } = await import('./analysis')
  const g = new Chess(fen)
  const m = g.move(san)
  return judgeMove(fen, m, g.fen(), 12)
}

describe('judgeMove com Stockfish', { timeout: 30000 }, () => {
  it('xeque-mate dado tem precisão 100', async () => {
    const f = await judge('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'Ra8#')
    expect(GOODish(f.cls)).toBe(true)
    expect(f.acc).toBeGreaterThan(99)
  })
  it('mate em 1 perdido é Erro', async () => {
    expect((await judge('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'h3')).cls).toBe('Erro')
  })
  it('Dh5 cedo não é livro', async () => {
    expect((await judge('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Qh5')).cls).not.toBe('Livro')
  })
  it('Siciliana é livro', async () => {
    expect((await judge('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 'c5')).cls).toBe('Livro')
  })
  it('recaptura de dama não vira Bom/Imprecisão', async () => {
    const f = await judge('rnb1kbnr/pppp1ppp/8/4p3/4P3/5q2/PPPP1PPP/RNBQKB1R w KQkq - 0 3', 'Qxf3')
    expect(['Ótimo', 'Grande']).toContain(f.cls)
  })
  it('única recaptura que salva = Grande lance', async () => {
    expect((await judge('6k1/5ppp/5Q2/8/8/8/5PPP/6K1 b - - 0 1', 'gxf6')).cls).toBe('Grande')
  })
  it('fatos para a IA em português', async () => {
    const f = await judge('rnbqkb1r/pppp1ppp/5n2/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 2 3', 'Qh5')
    expect(f.cls).toBe('Capivara')
    expect(f.facts).toMatch(/Peça pendurada: dama em h5/)
    expect(f.facts).not.toMatch(/peão em h7 não pode sair/)
  })
})

const GOODish = (c?: string) => ['Ótimo', 'Grande', 'Brilhante'].includes(c ?? '')
