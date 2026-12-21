import { describe, expect, it, vi } from 'vitest'

const search = vi.fn(async () => [] as never[])
vi.mock('./engine', async (orig) => ({ ...(await orig<object>()), getEngine: () => ({ search }) }))
const fetchMock = vi.fn(async () => ({ ok: false, status: 429 }))
vi.stubGlobal('fetch', fetchMock)

describe('analyze: cache e circuit breaker', () => {
  it('429 desliga a nuvem; resultado vazio não fica no cache', async () => {
    const { analyze } = await import('./analysis')
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    await analyze(fen, 10)
    await analyze(fen, 10)
    expect(fetchMock).toHaveBeenCalledTimes(1) // 2ª chamada pulou a nuvem
    expect(search).toHaveBeenCalledTimes(2) // vazio não foi cacheado
  })
})
