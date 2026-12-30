import { Sim, loadState, needleAt, NEEDLE_PERIOD, pullQuality, removeCell, type Action, type Ev, type State } from '../sim/sim'
import { CLOSE, PALETTE, type Peer, type ServerMsg } from './protocol'

export type Status = 'ok' | 'connecting' | 'lost' | 'full' | 'missing' | 'idle'
export interface Session {
  /** state plus derived numbers; in co-op a mirror of the server */
  sim: Sim
  me: string
  code: string | null
  status: Status
  act(a: Action): void
  /** events since the last call */
  events(): Ev[]
  peers(): Peer[]
  update(): void
  close(): void
}
export interface Profile { id: string; name: string; role: number }

const STEP = 0.1
const SAVE_KEY = 'slightly-stuck/solo2'
export const store = {
  get(k: string): string | null { try { return localStorage.getItem(k) } catch { return null } },
  set(k: string, v: string) { try { localStorage.setItem(k, v) } catch { /* private mode: play without saving */ } },
  del(k: string) { try { localStorage.removeItem(k) } catch { /* same */ } },
}

export class LocalSession implements Session {
  sim: Sim
  code = null
  status: Status = 'ok'
  private last = performance.now()
  private saved = 0
  private hide = () => { if (document.visibilityState === 'hidden') this.save() }

  constructor(readonly profile: Profile) {
    let raw: { at?: number; state?: unknown } | null = null
    try { raw = JSON.parse(store.get(SAVE_KEY) ?? 'null') } catch { raw = null }
    this.sim = new Sim(loadState(raw?.state))
    this.sim.join(profile.id, profile.name, PALETTE[0]!, profile.role)
    if (raw?.at) this.sim.offline((Date.now() - raw.at) / 1000)
    document.addEventListener('visibilitychange', this.hide)
    addEventListener('pagehide', this.hide)
  }
  get me() { return this.profile.id }
  act(a: Action) { this.sim.act(this.me, a) }
  events() { return this.sim.drain() }
  peers(): Peer[] { return this.sim.players }
  update() {
    const now = performance.now()
    let gap = (now - this.last) / 1000
    if (gap < STEP) return
    if (gap > 90) { this.sim.offline(gap); this.last = now; return }
    while (gap >= STEP) { this.sim.tick(STEP); gap -= STEP; this.last += STEP * 1000 }
    if (now - this.saved > 8000) this.save()
  }
  save() { this.saved = performance.now(); store.set(SAVE_KEY, JSON.stringify({ at: Date.now(), state: this.sim.s })) }
  close() { this.save(); document.removeEventListener('visibilitychange', this.hide); removeEventListener('pagehide', this.hide) }
  static wipe() { store.del(SAVE_KEY) }
  static write(state: State) { store.set(SAVE_KEY, JSON.stringify({ at: Date.now(), state })) }
}

export class RemoteSession implements Session {
  sim = new Sim()
  status: Status = 'connecting'
  me: string
  private ws: WebSocket | null = null
  private queue: Ev[] = []
  private out: Action[] = []
  private cursor: Action | null = null
  private lastSend = 0
  private lastMsg = performance.now()
  private lastTick = performance.now()
  private list: Peer[] = []
  private tries = 0
  private timer = 0
  private closed = false

  constructor(readonly code: string, readonly profile: Profile, private onStatus: () => void) {
    this.me = profile.id
    this.connect()
  }
  private set(s: Status) { this.status = s; this.onStatus() }
  private connect() {
    const q = new URLSearchParams({ id: this.profile.id, name: this.profile.name, role: String(this.profile.role) })
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/site/${this.code}/ws?${q}`)
    this.ws = ws
    ws.onmessage = (m) => this.receive(JSON.parse(m.data) as ServerMsg)
    ws.onclose = (e) => {
      if (this.closed || this.ws !== ws) return
      if (e.code === CLOSE.full) return this.set('full')
      if (e.code === CLOSE.missing) return this.set('missing')
      if (e.code === CLOSE.idle || e.code === CLOSE.replaced) return this.set('idle')
      this.set('lost')
      this.timer = window.setTimeout(() => this.connect(), Math.min(15000, 600 * 2 ** this.tries++))
    }
  }
  private receive(m: ServerMsg) {
    this.lastMsg = performance.now()
    const sim = this.sim
    if (m.t === 'init') {
      this.me = m.you
      this.tries = 0
      sim.s = m.state
      this.setPeers(m.peers)
      this.queue = [{ t: 'bank' }]
      this.set('ok')
      return
    }
    for (const e of m.ev) {
      if (e.t === 'break') this.applyBreak(e.i)
      else if (e.t === 'hit') { const c = this.find(e.i); if (c) c.h = c.x * e.h }
      this.queue.push(e)
      // a new bank replaces the grid; later events in this batch refer to it
      if (e.t === 'bank' && m.s.grid) { sim.s.grid = m.s.grid; delete m.s.grid }
    }
    Object.assign(sim.s, m.s)
    this.setPeers(m.peers)
    if (this.queue.length > 6000) this.queue.splice(0, 3000)
  }
  private setPeers(list: Peer[]) {
    this.list = list
    this.sim.players = list.map((p) => ({ ...p, cd: 0, idle: 0, scoops: 0, pullCd: 0, lastPull: 0 }))
    this.sim.dirty = true
  }
  private find(id: number) { for (const col of this.sim.s.grid) for (const c of col) if (c.i === id) return c; return null }
  private applyBreak(id: number) {
    const g = this.sim.s.grid
    for (let c = 0; c < g.length; c++) { const r = g[c]!.findIndex((k) => k.i === id); if (r >= 0) { removeCell(g, c, r); return } }
  }
  act(a: Action) { if (a.a === 'cursor') this.cursor = a; else this.out.push(a) }
  events() { const q = this.queue; this.queue = []; return q }
  peers() { return this.list }
  private sentCursor = ''
  update() {
    const now = performance.now(), dt = Math.min(0.5, (now - this.lastTick) / 1000)
    this.lastTick = now
    this.sim.s.needle = (this.sim.s.needle + dt) % NEEDLE_PERIOD
    if (this.sim.dirty) this.sim.derive()
    if (this.status !== 'ok' || now - this.lastSend < 110) return
    if (now - this.lastMsg > 12000) { this.ws?.close(); return }
    const batch = this.out
    if (this.cursor) { const k = JSON.stringify(this.cursor); if (k !== this.sentCursor) { batch.push(this.cursor); this.sentCursor = k } this.cursor = null }
    if (batch.length && this.ws?.readyState === 1) { this.ws.send(JSON.stringify(batch)); this.lastSend = now; this.out = [] }
  }
  close() { this.closed = true; clearTimeout(this.timer); this.ws?.close(1000) }
}

/** Judged where the player sees the needle, so latency never costs a perfect heave. */
export const judge = (s: Session) => {
  const me = s.sim.players.find((p) => p.id === s.me)
  return pullQuality(needleAt(s.sim.s.needle), s.sim.d.zone * (me?.role === 3 ? 1.35 : 1))
}

export async function createSite(state: State | null): Promise<string> {
  const r = await fetch('/api/site', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ state }) })
  if (!r.ok) throw new Error(String(r.status))
  return ((await r.json()) as { code: string }).code
}
