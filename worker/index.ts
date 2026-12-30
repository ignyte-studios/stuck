import { DurableObject } from 'cloudflare:workers'
import { CLOSE, CODE_CHARS, CODE_RE, PALETTE, cleanName, toPeer, type ServerMsg } from '../src/net/protocol'
import { MAX_PLAYERS, Sim, loadState, newState, type Action, type Ev, type State } from '../src/sim/sim'

interface Env { SITE: DurableObjectNamespace<Site>; ASSETS: Fetcher; CREATE_LIMIT?: RateLimit }

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { 'cache-control': 'no-store' } })
const MAX_SAVE = 400_000

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req)
    const origin = req.headers.get('origin')
    if (origin && new URL(origin).host !== url.host) return json({ error: 'origin' }, 403)

    if (url.pathname === '/api/site' && req.method === 'POST') {
      const ip = req.headers.get('cf-connecting-ip') ?? 'local'
      if (env.CREATE_LIMIT && !(await env.CREATE_LIMIT.limit({ key: ip })).success) return json({ error: 'slow down' }, 429)
      const body = await req.text()
      if (body.length > MAX_SAVE) return json({ error: 'too large' }, 413)
      let state: unknown = null
      try { state = (JSON.parse(body) as { state?: unknown }).state ?? null } catch { return json({ error: 'bad json' }, 400) }
      for (let i = 0; i < 5; i++) {
        const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('')
        if (await env.SITE.getByName(code).create(JSON.stringify(state))) return json({ code })
      }
      return json({ error: 'no code' }, 500)
    }
    const m = url.pathname.match(/^\/api\/site\/([^/]+)\/ws$/)
    if (m) {
      const code = m[1]!.toUpperCase()
      if (!CODE_RE.test(code)) return json({ error: 'bad code' }, 400)
      if (req.headers.get('upgrade') !== 'websocket') return json({ error: 'websocket expected' }, 426)
      return env.SITE.getByName(code).fetch(req)
    }
    return json({ error: 'not found' }, 404)
  },
} satisfies ExportedHandler<Env>

interface Conn { ws: WebSocket; id: string; seen: number; budget: number; ready: boolean }
const TICK = 0.1
/** counters that change all the time but matter little are sent once a second */
const SLOW = new Set<keyof State>(['stats', 'rate', 'eventIn', 'stageTime', 'queueT', 'phaseT', 'buffs', 'nextId', 'needle'])
const IDLE_MS = 20 * 60_000

/** One shared site: owns the simulation, ticks while somebody is connected, sleeps otherwise. */
export class Site extends DurableObject<Env> {
  private sim: Sim | null = null
  private conns: Conn[] = []
  private timer: ReturnType<typeof setInterval> | null = null
  private sent: Partial<Record<keyof State, string>> = {}
  private last = 0
  private saved = 0
  private n = 0

  async create(raw: string): Promise<boolean> {
    if (await this.ctx.storage.get('site')) return false
    const state = raw === 'null' ? newState() : loadState(JSON.parse(raw))
    await this.ctx.storage.put('site', { at: Date.now(), state: JSON.stringify(state) })
    return true
  }

  override async fetch(req: Request): Promise<Response> {
    const q = new URL(req.url).searchParams
    const pair = new WebSocketPair()
    const ws = pair[1]
    ws.accept()
    const refuse = (code: number) => { ws.close(code); return new Response(null, { status: 101, webSocket: pair[0] }) }

    if (!this.sim) {
      const row = await this.ctx.storage.get<{ at: number; state: string }>('site')
      if (!row) return refuse(CLOSE.missing)
      // another join may have loaded the site while storage was read
      if (!this.sim) { this.sim = new Sim(loadState(JSON.parse(row.state))); this.sim.offline((Date.now() - row.at) / 1000) }
    }
    const id = (q.get('id') ?? '').replace(/[^a-z0-9-]/gi, '').slice(0, 40) || crypto.randomUUID()
    const old = this.conns.find((c) => c.id === id)
    if (old) { this.drop(old); old.ws.close(CLOSE.replaced) }
    if (this.conns.length >= MAX_PLAYERS) return refuse(CLOSE.full)

    const color = PALETTE.find((c) => !this.sim!.players.some((p) => p.color === c)) ?? PALETTE[0]!
    this.sim.join(id, cleanName(q.get('name')), color, Number(q.get('role')) || 0)
    const conn: Conn = { ws, id, seen: Date.now(), budget: 60, ready: false }
    this.conns.push(conn)
    ws.addEventListener('message', (e) => this.receive(conn, e.data))
    ws.addEventListener('close', () => this.drop(conn))
    ws.addEventListener('error', () => this.drop(conn))
    if (!this.timer) { this.last = Date.now(); this.saved = Date.now(); this.timer = setInterval(() => this.loop(), TICK * 1000) }
    return new Response(null, { status: 101, webSocket: pair[0] })
  }

  private receive(c: Conn, data: unknown) {
    if (typeof data !== 'string' || data.length > 4000 || !this.sim) return
    if ((c.budget -= 1) < 0) return
    let list: unknown
    try { list = JSON.parse(data) } catch { return }
    if (!Array.isArray(list)) return
    c.seen = Date.now()
    for (const a of list.slice(0, 40)) this.sim.act(c.id, a as Action)
  }

  private drop(c: Conn) {
    if (!this.conns.includes(c)) return
    this.conns = this.conns.filter((k) => k !== c)
    this.sim?.leave(c.id)
    if (this.conns.length) return
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    const done = this.save()
    // forget the site once it is stored; whoever comes next gets the offline earnings
    this.ctx.waitUntil(done.then(() => { if (!this.conns.length) { this.sim = null; this.sent = {} } }))
  }

  private async save() {
    this.saved = Date.now()
    if (this.sim) await this.ctx.storage.put('site', { at: Date.now(), state: JSON.stringify(this.sim.s) })
  }

  private loop() {
    const sim = this.sim
    if (!sim) return
    const now = Date.now()
    for (let i = 0; i < 10 && now - this.last >= TICK * 1000; i++) { sim.tick(TICK); this.last += TICK * 1000 }
    if (now - this.last > 2000) this.last = now
    for (const c of [...this.conns]) {
      c.budget = Math.min(60, c.budget + 3)
      if (now - c.seen > IDLE_MS) { this.drop(c); c.ws.close(CLOSE.idle) }
    }
    if (!this.conns.length) return

    const slow = this.n++ % 10 === 0
    const patch: Record<string, unknown> = {}
    const ev = slim(sim.drain())
    const fresh = ev.some((e) => e.t === 'bank')
    for (const k of Object.keys(sim.s) as (keyof State)[]) {
      if (k === 'grid') { if (fresh) patch.grid = sim.s.grid; continue }
      if (SLOW.has(k) && !slow) continue
      const v = JSON.stringify(sim.s[k])
      if (this.sent[k] !== v) { this.sent[k] = v; patch[k] = sim.s[k] }
    }
    const peers = sim.players.map(toPeer)
    const msg = JSON.stringify({ t: 'tick', ev, s: patch, peers } satisfies ServerMsg)
    for (const c of this.conns) {
      try {
        if (c.ready) c.ws.send(msg)
        else { c.ready = true; c.ws.send(JSON.stringify({ t: 'init', you: c.id, state: sim.s, peers } satisfies ServerMsg)) }
      } catch { this.drop(c) }
    }
    if (now - this.saved > 15_000) this.ctx.waitUntil(this.save())
  }
}

/** keeps only the last hit per cell and cuts digits the client cannot see */
function slim(ev: Ev[]): Ev[] {
  const last = new Map<number, number>()
  ev.forEach((e, i) => { if (e.t === 'hit') last.set(e.i, i) })
  return ev.filter((e, i) => e.t !== 'hit' || last.get(e.i) === i).map((e) => (e.t === 'hit' ? { ...e, h: +e.h.toFixed(3) } : e))
}
