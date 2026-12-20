import { Chess } from 'chess.js'
import { expect, it } from 'vitest'
import { tactics } from './tactics'

const t = (fen: string, san: string) => tactics(fen, new Chess(fen).move(san)).join(' ')

it('garfo rei e torre', () => expect(t('3k4/r7/8/8/1N6/8/8/4K3 w - - 0 1', 'Nc6+')).toMatch(/Garfo: o cavalo em c6/))
it('cravada no rei', () => expect(t('4k3/4n3/8/8/8/8/8/R5K1 w - - 0 1', 'Re1')).toMatch(/Cravada: o cavalo em e7/))
it('espeto', () => expect(t('2q5/8/8/8/2k5/8/8/R5K1 w - - 0 1', 'Rc1+')).toMatch(/Espeto: .*dama em c8/))
it('ataque descoberto', () => expect(t('4k3/8/8/8/8/4N3/8/4R1K1 w - - 0 1', 'Nc4')).toMatch(/Ataque descoberto: .*torre em e1/))
it('lance quieto sem motivo', () => expect(t(new Chess().fen(), 'e4')).toBe(''))
