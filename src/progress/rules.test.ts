import { describe, expect, it } from 'vitest'
import { apply, currentStreak, EMPTY, levelInfo, touchStreak, type SavedGame } from './rules'

const game = (o: Partial<SavedGame> = {}): SavedGame => ({ id: 'g', date: '', mode: 'bot', playerColor: 'w', result: '1-0', pgn: '', botLevel: 400, ...o })

describe('nível', () => {
  it('100×n por nível', () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, into: 0, need: 100, title: 'Peão' })
    expect(levelInfo(100).level).toBe(2)
    expect(levelInfo(299).level).toBe(2)
    expect(levelInfo(300)).toMatchObject({ level: 3, title: 'Cavalo Curioso' })
  })
})

describe('ofensiva', () => {
  it('dias seguidos somam, mesmo dia não', () => {
    let p = touchStreak(EMPTY, '2026-12-01')
    p = touchStreak(p, '2026-12-01')
    p = touchStreak(p, '2026-12-02')
    expect(p.streak).toBe(2)
  })
  it('vira o mês corretamente', () => {
    expect(touchStreak({ ...EMPTY, streak: 3, lastActive: '2026-11-30' }, '2026-12-01').streak).toBe(4)
  })
  it('1 dia perdido usa o congelamento; o segundo na mesma semana zera', () => {
    let p = touchStreak({ ...EMPTY, streak: 3, lastActive: '2026-12-07' }, '2026-12-09')
    expect(p.streak).toBe(4)
    p = touchStreak(p, '2026-12-11')
    expect(p.streak).toBe(1)
  })
  it('2+ dias perdidos zeram', () => {
    expect(touchStreak({ ...EMPTY, streak: 9, lastActive: '2026-12-01' }, '2026-12-05').streak).toBe(1)
    expect(currentStreak({ ...EMPTY, streak: 9, lastActive: '2026-12-01' }, '2026-12-05')).toBe(0)
  })
})

describe('XP e anti-farm', () => {
  const T = '2026-12-20'
  it('vitória contra bot: 50 + missão 50 + lances bons', () => {
    const r = apply(EMPTY, { type: 'game', game: game(), moves: 20, won: true, mate: true, goodMoves: 2, capivaras: 0, brilliants: 1 }, T)
    expect(r.gained).toBe(50 + 6 + 50)
    expect(r.newBadges).toEqual(expect.arrayContaining(['first_game', 'first_win', 'first_mate', 'zero_capivara', 'brilliant', 'beat_400']))
    expect(r.p.stats).toMatchObject({ games: 1, wins: 1, mates: 1, botWins: [400] })
    expect(r.p.streak).toBe(1)
  })
  it('partida curta não dá XP de partida', () => {
    const r = apply({ ...EMPTY, daily: { ...EMPTY.daily, date: T, claimed: ['bot'] } }, { type: 'game', game: game(), moves: 4, won: false, mate: false, goodMoves: 0, capivaras: 0, brilliants: 0 }, T)
    expect(r.gained).toBe(0)
  })
  it('puzzle só dá XP na primeira vez', () => {
    const a = apply(EMPTY, { type: 'puzzle', id: 'p1', theme: 'fork', firstTry: true }, T)
    expect(a.gained).toBe(10)
    const b = apply(a.p, { type: 'puzzle', id: 'p1', theme: 'fork', firstTry: true }, T)
    expect(b.gained).toBe(0)
    expect(b.p.stats.themes.fork).toBe(1) // repetir não conta de novo
  })
  it('aula: 30 + missão 30, repetir não dá XP de aula', () => {
    const a = apply(EMPTY, { type: 'lesson', id: 'l1', totalLessons: 5 }, T)
    expect(a.gained).toBe(60)
    expect(a.newBadges).toContain('first_lesson')
    expect(apply(a.p, { type: 'lesson', id: 'l1', totalLessons: 5 }, T).gained).toBe(0)
  })
})

describe('conquistas', () => {
  it('não repete conquista já ganha', () => {
    const e = { type: 'game' as const, game: game(), moves: 20, won: true, mate: false, goodMoves: 0, capivaras: 0, brilliants: 0 }
    const a = apply(EMPTY, e, '2026-12-20')
    expect(apply(a.p, e, '2026-12-20').newBadges).not.toContain('first_win')
  })
  it('caçador de garfos com 10 garfos', () => {
    let p = EMPTY
    for (let i = 0; i < 10; i++) p = apply(p, { type: 'puzzle', id: `f${i}`, theme: 'fork', firstTry: true }, '2026-12-20').p
    expect(p.badges).toContain('fork_hunter')
    expect(p.badges).toContain('puzzles_10')
  })
  it('progresso antigo sem stats continua funcionando', () => {
    const old = { ...EMPTY, stats: undefined } as unknown as typeof EMPTY
    expect(apply(old, { type: 'puzzle', id: 'x', theme: 'pin', firstTry: true }, '2026-12-20').p.stats.themes.pin).toBe(1)
  })
})
