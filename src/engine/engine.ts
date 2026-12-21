// Serviço UCI do Stockfish. Fala com qualquer "porta" de texto (Web Worker no navegador, processo nos testes).
export type Score = { cp: number } | { mate: number } // do ponto de vista de quem joga
export type Line = { move: string; score: Score; pv: string[] }
export type SearchOpts = { depth: number; multiPv?: number; skill?: number; elo?: number }
export type Port = { send: (cmd: string) => void; onLine: (cb: (line: string) => void) => void }

export class Engine {
  private queue: Promise<unknown> = Promise.resolve()
  private listener: ((line: string) => void) | null = null
  private finish: ((lines: Line[]) => void) | null = null
  private dead = false
  private gen = 0

  private port: Port

  constructor(port: Port) {
    this.port = port
    port.onLine((l) => this.listener?.(l))
    port.send('uci')
  }

  /** Busca com as opções dadas; as chamadas são enfileiradas (o motor só faz uma por vez). */
  search(fen: string, o: SearchOpts): Promise<Line[]> {
    const g = this.gen
    const job = this.queue.then(() => this.run(fen, o, g))
    this.queue = job.catch(() => {})
    return job
  }

  /** Cancela a busca atual e as pendentes: todas resolvem com [] (a atual ao chegar o bestmove do 'stop'). */
  cancel() {
    this.gen++
    this.port.send('stop')
  }

  private run(fen: string, o: SearchOpts, g: number): Promise<Line[]> {
    if (this.dead || g !== this.gen) return Promise.resolve([])
    const multi = o.multiPv ?? 1
    const lines: Line[] = []
    return new Promise((resolve) => {
      this.finish = (r) => {
        this.listener = this.finish = null
        resolve(r)
      }
      this.listener = (l) => {
        if (l.startsWith('bestmove')) {
          this.finish = null
          this.listener = null
          const best = l.split(' ')[1]
          if (!lines.length && best && best !== '(none)') lines.push({ move: best, score: { cp: 0 }, pv: [best] })
          resolve(g !== this.gen ? [] : lines.filter(Boolean))
          return
        }
        const m = l.match(/^info .*?\bmultipv (\d+) .*?\bscore (cp|mate) (-?\d+).*?\bpv (.+)$/)
        if (!m) return
        const pv = m[4].trim().split(' ')
        lines[Number(m[1]) - 1] = { move: pv[0], pv, score: m[2] === 'cp' ? { cp: Number(m[3]) } : { mate: Number(m[3]) } }
      }
      const p = this.port
      p.send(`setoption name MultiPV value ${multi}`)
      p.send(`setoption name Skill Level value ${o.skill ?? 20}`)
      p.send(`setoption name UCI_LimitStrength value ${o.elo ? 'true' : 'false'}`)
      if (o.elo) p.send(`setoption name UCI_Elo value ${o.elo}`)
      p.send(`position fen ${fen}`)
      p.send(`go depth ${o.depth}`)
    })
  }

  /** O motor morreu: encerra a busca atual sem resultado (quem chamou cai no plano B). */
  abort() {
    this.dead = true
    this.finish?.([])
  }
}

/** Avaliação em centipeões do ponto de vista das Brancas (mate vira ±10000). */
export function whiteCp(score: Score, turn: 'w' | 'b'): number {
  const v = 'cp' in score ? score.cp : Math.sign(score.mate || -1) * (10000 - Math.abs(score.mate))
  return turn === 'w' ? v : -v
}


let shared: Engine | null = null
export function getEngine(): Engine {
  if (!shared) {
    const w = new Worker('/stockfish/stockfish-19-lite-single.js')
    const e = new Engine({ send: (c) => w.postMessage(c), onLine: (cb) => (w.onmessage = (ev) => cb(String(ev.data))) })
    // o motor encerra (exit 1) se receber posição ilegal; recria o Worker na próxima chamada
    w.onerror = () => {
      w.terminate()
      if (shared === e) shared = null
      e.abort()
    }
    shared = e
  }
  return shared
}
