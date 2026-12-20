import { describe, expect, it } from 'vitest'
import { EMPTY } from '../progress/rules'
import { mergeProgress, type Cloud } from './merge'

const cloud = (o: Partial<Cloud> = {}): Cloud => ({ xp: 0, streak: 0, lastActive: '', lessons: [], puzzles: [], badges: [], games: [], ...o })

describe('migração convidado → conta', () => {
  it('soma o XP do convidado uma única vez', () => {
    const first = mergeProgress({ ...EMPTY, xp: 120 }, cloud({ xp: 500 }))
    expect(first.xp).toBe(620)
    // sincronizar de novo sem jogar não duplica
    const again = mergeProgress(first, cloud({ xp: 620 }))
    expect(again.xp).toBe(620)
    // jogou mais 30 localmente
    expect(mergeProgress({ ...again, xp: 650 }, cloud({ xp: 620 })).xp).toBe(650)
  })
  it('outro aparelho ganhou XP na nuvem enquanto este também ganhou', () => {
    expect(mergeProgress({ ...EMPTY, xp: 650, cloudBase: 620 }, cloud({ xp: 700 })).xp).toBe(730)
  })
  it('une aulas, puzzles, badges e partidas sem repetir', () => {
    const g = { id: 'a', date: '2026-12-01', mode: 'bot' as const, playerColor: 'w' as const, result: '1-0', pgn: '' }
    const m = mergeProgress({ ...EMPTY, lessons: ['x'], games: [g] }, cloud({ lessons: ['x', 'y'], games: [g, { ...g, id: 'b', date: '2026-12-02' }] }))
    expect(m.lessons).toEqual(['x', 'y'])
    expect(m.games.map((x) => x.id)).toEqual(['b', 'a'])
  })
  it('ofensiva vem do lado mais recente', () => {
    expect(mergeProgress({ ...EMPTY, streak: 2, lastActive: '2026-12-10' }, cloud({ streak: 9, lastActive: '2026-12-01' })).streak).toBe(2)
  })
})
