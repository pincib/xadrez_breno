import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { material, openingName } from './info'

describe('informações da partida', () => {
  it('abertura pelo prefixo mais longo', () => {
    expect(openingName(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'])).toBe('Ruy López (Espanhola)')
    expect(openingName(['e4', 'c5'])).toBe('Defesa Siciliana')
    expect(openingName(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'])).toBe('Giuoco Piano (Italiana)')
    expect(openingName(['a3'])).toBeNull()
    expect(openingName([])).toBeNull()
  })
  it('material capturado e saldo', () => {
    const g = new Chess('rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2') // brancas capturaram um peão
    const m = material(g)
    expect(m.capturedBy.w).toEqual(['p'])
    expect(m.capturedBy.b).toEqual([])
    expect(m.diff).toBe(1)
    expect(material(new Chess('4k3/8/8/8/8/8/8/R3K3 w - - 0 1')).diff).toBe(5)
  })
})

it('livro de aberturas', async () => {
  const { Chess } = await import('chess.js')
  const { bookName } = await import('./info')
  const g = new Chess(); g.move('e4'); g.move('c5')
  expect(bookName(g.fen())).toBe('Defesa Siciliana')
  g.move('Qh5')
  expect(bookName(g.fen())).toBeNull()
})
