import { ACHS, FINDS, GADGETS, M, MACHINES, MAT, METERS, OBSTACLES, QUEUE, QUEUE_STEP, STAGES, TOOLS, ZONES, ZONE_LEN, hpBase } from './content'
import { NODE, NODES, nodeCost, nodeOpen, type Fx } from './tree'

/**
 * The whole game, free of any browser or server API. Solo runs it in the page,
 * co-op runs the same class inside a Durable Object. Both render from `state`
 * plus the events that `drain()` returns.
 */

export const SAVE_VERSION = 2
export const MAX_PLAYERS = 4
export const COL_SLOPE = 3
/** seconds for one full swing of the heave needle */
export const NEEDLE_PERIOD = 2.4

export interface Cell { i: number; m: number; h: number; x: number }
/** ruck: the ship budges. sail: it is free and leaves. arrive: the next bank slides in. */
export type Phase = 'dig' | 'ruck' | 'sail' | 'arrive'
export type EventKind = 'duck' | 'coffee' | 'goose' | 'storm' | 'reporter'

export interface Player {
  id: string; name: string; color: number; role: number
  x: number; y: number; dig: boolean
  cd: number; flow: number; idle: number; scoops: number; pullCd: number; lastPull: number
  /** seconds until each gadget is ready */
  gcd: number[]
  /** gadgets that are running: index, seconds left, where */
  on: { k: number; t: number; x: number; y: number }[]
}
export interface Stats { heaves: number; gadgets: number; cells: number; chain: number; perfect: number; ducks: number; geese: number; time: number; earned: number; maxQueue: number; crew: number }
export interface State {
  v: number
  coins: number; bolts: number; memes: number; fame: number
  /** heaves done so far; two metres each, 200 for the whole ship, then it gets stuck again */
  stage: number; excuse: number
  phase: Phase; phaseT: number
  grid: Cell[][]; total: number; cleared: number; hpSum: number; nextId: number
  tension: number; needle: number
  queue: number; queueT: number
  tools: number[]; machines: number[]
  tree: Record<string, number>; finds: number[]; ach: string[]
  stats: Stats
  buffs: { coffee: number; storm: number }
  event: { k: EventKind; id: number; t: number; n: number; loot: number } | null
  eventIn: number
  rate: number; stageTime: number
  autobuy: boolean
}

export type Ev =
  | { t: 'break'; i: number; by: string; c: number; r: number; m: number; v: number }
  | { t: 'hit'; i: number; h: number }
  | { t: 'scoop'; p: string; x: number; y: number; r: number; crit: boolean }
  | { t: 'mach'; k: number; c: number; r: number }
  | { t: 'boom'; c: number; r: number; m: number; rad: number }
  | { t: 'quake'; x: number; y: number }
  | { t: 'pull'; p: string; q: number; sync: boolean }
  | { t: 'ruck'; reward: number; toll: number; bolts: number; memes: number; queue: number; boss: boolean; free: boolean }
  | { t: 'bank' }
  | { t: 'gad'; p: string; k: number; x: number; y: number }
  | { t: 'phase'; p: Phase }
  | { t: 'find'; k: number; first: boolean }
  | { t: 'ach'; id: string }
  | { t: 'event'; k: EventKind }
  | { t: 'reward'; k: EventKind; coins: number; bolts: number; memes: number }
  | { t: 'goosehit' }
  | { t: 'lost'; coins: number }
  | { t: 'buy'; k: 'tool' | 'mach' | 'node'; id: string; p: string }
  | { t: 'offline'; sec: number; coins: number }

export type Action =
  | { a: 'cursor'; x: number; y: number; dig: boolean }
  | { a: 'pull'; q: number }
  | { a: 'tool'; k: number; n: number }
  | { a: 'mach'; k: number; n: number }
  | { a: 'node'; id: string }
  | { a: 'role'; k: number }
  | { a: 'event'; id: number }
  | { a: 'gad'; k: number; x: number; y: number }
  | { a: 'autobuy'; on: boolean }

export interface Derived {
  scoop: number; perSec: number; radius: number; crit: number; critx: number; flowMax: number
  mach: number[]; machAll: number; coin: number; toll: number; pull: number; zone: number; need: number
  gad: number; gcd: number; gdur: number
  qcap: number; qint: number; team: number; blast: number; cheap: number; reward: number; fame: number
}

// Tuned with scripts/balance.ts. Change something, then run `npm run balance`.
const COIN = 0.25
export const zoneOf = (stage: number) => Math.floor((stage % STAGES) / ZONE_LEN)
export const zone = (stage: number) => ZONES[zoneOf(stage)]!
export const lapOf = (stage: number) => Math.floor(stage / STAGES)
export const metersFree = (stage: number) => ((stage % STAGES) * METERS) / STAGES
export const isBoss = (stage: number) => stage % 10 === 9
export const obstacle = (stage: number) => OBSTACLES[Math.floor((stage % STAGES) / 10)]!
/** how many named boats have joined the queue */
export const boats = (stage: number) => Math.min(QUEUE.length, Math.floor(stage / QUEUE_STEP) + 1)
export const fameMult = (fame: number) => 1 + 0.3 * fame ** 0.5
export const milestone = (n: number) => [10, 25, 50, 100].filter((s) => n >= s).length + Math.max(0, Math.floor((n - 100) / 50))
export const nextMilestone = (n: number) => [10, 25, 50, 100].find((s) => n < s) ?? (Math.floor(n / 50) + 1) * 50
export const needleAt = (t: number) => 0.5 + 0.5 * Math.sin((t / NEEDLE_PERIOD) * Math.PI * 2)
/** 2 perfect, 1 good, 0 miss */
export const pullQuality = (needle: number, zone: number) => {
  const d = Math.abs(needle - 0.5)
  return d < zone * 0.22 ? 2 : d < zone / 2 ? 1 : 0
}
export const bankSize = (stage: number) => {
  const s = Math.min(stage, 14)
  return { w: 26 + s * 2, h: 9 + s * 0.85 }
}
/** outline of the bank, 0..1 across its width; the shape changes from heave to heave */
const outline = (kind: number, x: number) => {
  const hump = Math.sin(Math.PI * x) ** 0.75
  if (kind === 1) return Math.max(Math.sin(Math.PI * Math.min(1, x * 1.7)) * 0.75, x > 0.35 ? Math.sin((Math.PI * (x - 0.35)) / 0.65) : 0) ** 0.8
  if (kind === 2) return Math.min(1, x * 5, (1 - x) * 2.2) * (0.8 + 0.2 * x)
  if (kind === 3) return Math.min(1, x * 1.35, (1 - x) * 6)
  return hump
}

const finite = (n: unknown, lo: number, hi: number, d = lo) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d)

export function newState(): State {
  return {
    v: SAVE_VERSION, coins: 0, bolts: 0, memes: 0, fame: 0,
    stage: 0, excuse: 0, phase: 'arrive', phaseT: 1.6,
    grid: [], total: 0, cleared: 0, hpSum: 0, nextId: 1, tension: 0, needle: 0, queue: 0, queueT: 0,
    tools: TOOLS.map(() => 0), machines: MACHINES.map(() => 0), tree: {}, finds: FINDS.map(() => 0), ach: [],
    stats: { heaves: 0, gadgets: 0, cells: 0, chain: 0, perfect: 0, ducks: 0, geese: 0, time: 0, earned: 0, maxQueue: 0, crew: 1 },
    buffs: { coffee: 0, storm: 0 }, event: null, eventIn: 45, rate: 0, stageTime: 0, autobuy: true,
  }
}

/** Rebuilds a state from untrusted JSON. Unknown or broken fields fall back to defaults. */
export function loadState(raw: unknown): State {
  const s = newState()
  if (!raw || typeof raw !== 'object') return s
  const r = raw as Partial<State>
  for (const k of ['coins', 'bolts', 'memes', 'fame', 'rate'] as const) s[k] = finite(r[k], 0, 1e300, 0)
  s.stage = Math.floor(finite(r.stage, 0, 1000, 0))
  s.excuse = Math.floor(finite(r.excuse, 0, 999, 0))
  s.eventIn = finite(r.eventIn, 0, 200, 45)
  s.queue = finite(r.queue, 0, 1000, 0)
  s.autobuy = r.autobuy !== false
  s.tools = s.tools.map((_, i) => Math.floor(finite(r.tools?.[i], 0, Math.min(TOOLS[i]!.max, 1e5), 0)))
  s.machines = s.machines.map((_, i) => Math.floor(finite(r.machines?.[i], 0, 1e5, 0)))
  s.finds = s.finds.map((_, i) => Math.floor(finite(r.finds?.[i], 0, 1e9, 0)))
  for (const n of NODES) { const l = Math.floor(finite(r.tree?.[n.id], 0, n.max, 0)); if (l) s.tree[n.id] = l }
  s.ach = ACHS.map((a) => a.id).filter((id) => Array.isArray(r.ach) && r.ach.includes(id))
  for (const k of Object.keys(s.stats) as (keyof Stats)[]) s.stats[k] = finite(r.stats?.[k], 0, 1e300, s.stats[k])
  s.buffs.coffee = finite(r.buffs?.coffee, 0, 300, 0)
  s.buffs.storm = finite(r.buffs?.storm, 0, 300, 0)
  if (Array.isArray(r.grid) && r.grid.length > 0 && r.grid.length <= 60 && r.phase === 'dig') {
    let id = 1
    s.grid = r.grid.map((col) => (Array.isArray(col) ? col.slice(0, 40) : []).map((c) => {
      const x = finite(c?.x, 1e-9, 1e300, 1)
      return { i: id++, m: Math.floor(finite(c?.m, 0, MAT.length - 1, 0)), x, h: finite(c?.h, 1e-9, x, x) }
    }))
    s.nextId = id
    const left = s.grid.reduce((a, c) => a + c.length, 0)
    s.total = Math.max(left, Math.floor(finite(r.total, 1, 2400, left)))
    s.cleared = s.total - left
    s.hpSum = finite(r.hpSum, 1, 1e300, 1)
    s.tension = finite(r.tension, 0, 99, 0)
    s.phase = 'dig'
  }
  return s
}

export { hpBase }

/** Removes a cell and lets the bank slide. Pure grid logic, shared with co-op clients. Returns columns whose cells moved. */
export function removeCell(grid: Cell[][], c: number, r: number): void {
  grid[c]!.splice(r, 1)
  const open = [c]
  let guard = 0
  while (open.length && guard++ < 200) {
    const k = open.pop()!
    for (const n of [k - 1, k + 1]) {
      const from = grid[n]
      if (!from || from.length - grid[k]!.length <= COL_SLOPE) continue
      grid[k]!.push(from.pop()!)
      open.push(n, k)
      break
    }
  }
}

export class Sim {
  s: State
  players: Player[] = []
  d!: Derived
  dirty = true
  private ev: Ev[] = []
  private fuse: { c: number; r: number; m: number; rad: number; dmg: number }[] = []
  private chain = 0
  private machT = MACHINES.map((_, i) => i * 0.13)
  private slow = 0
  private earnedTick = 0
  rand: () => number

  constructor(state: State = newState(), rand: () => number = Math.random) {
    this.s = state
    this.rand = rand
    if (!state.grid.length) this.spawnBank()
    this.derive()
  }

  drain(): Ev[] { const e = this.ev; this.ev = []; return e }
  private emit(e: Ev) { if (this.ev.length < 4000) this.ev.push(e) }

  // ───────── players ─────────
  join(id: string, name: string, color: number, role = 0): Player {
    const p: Player = { id, name, color, role: Math.floor(finite(role, 0, 3, 0)), x: 0, y: 0, dig: false, cd: 0, flow: 0, idle: 99, scoops: 0, pullCd: 0, lastPull: -9, gcd: GADGETS.map(() => 0), on: [] }
    this.players.push(p)
    this.s.stats.crew = Math.max(this.s.stats.crew, this.players.length)
    this.dirty = true
    return p
  }
  leave(id: string) {
    this.players = this.players.filter((p) => p.id !== id)
    this.dirty = true
  }

  // ───────── derived numbers ─────────
  derive() {
    const s = this.s
    const add: Partial<Record<Fx, number>> = {}
    for (const id in s.tree) {
      const n = NODE.get(id)!
      for (const [k, v] of n.fx) add[k] = k[0] === 'x' ? (add[k] ?? 1) * (1 + v * s.tree[id]!) : (add[k] ?? 0) + v * s.tree[id]!
    }
    const mul = (k: Fx) => add[k] ?? 1
    const sum = (k: Fx) => add[k] ?? 0
    this.fx = sum
    const fame = fameMult(s.fame)
    const team = 1 + 0.15 * Math.max(0, this.players.length - 1)
    const interns = 1 + s.machines[0]! * sum('synergy')
    const machAll = mul('xMach') * fame * team * (s.buffs.coffee > 0 ? 2 : 1)
    const mach = MACHINES.map((m, i) => m.dps * s.machines[i]! * 2 ** milestone(s.machines[i]!) * mul(i < 7 ? (`xM${i}` as Fx) : 'xBig') * (i ? interns : 1) * machAll)
    const machSum = mach.reduce((a, b) => a + b, 0)
    const lvl = s.tools[0]!
    const finds = s.finds.filter((n) => n > 0).length
    this.d = {
      scoop: (1 + lvl) * 2 ** Math.floor(lvl / 20) * mul('xScoop') * fame * team + machSum * 0.05,
      perSec: 2.4 * (1 + 0.06 * s.tools[1]! + sum('speed')) * (s.buffs.coffee > 0 ? 1.6 : 1),
      radius: 1.25 + 0.17 * s.tools[2]! + sum('radius'),
      crit: 0.04 + sum('crit'), critx: 3 + sum('critx'), flowMax: 15 + sum('flow'),
      mach, machAll: machSum,
      coin: COIN * mul('xCoin') * (1 + 0.03 * finds) * (1 + 0.03 * s.ach.length) * (1 + 0.02 * boats(s.stage)) * (s.buffs.storm > 0 ? 2 : 1),
      toll: mul('xToll'), reward: mul('xReward'),
      pull: (1 + 0.18 * s.tools[3]!) * mul('xPull') * team, zone: 0.3 + sum('zone'),
      gad: 1 + sum('gad'), gcd: 1 + sum('gcd'), gdur: 1 + sum('gdur'),
      need: 0.84 - sum('need'),
      qcap: 12 + sum('qcap'), qint: 6 / (1 + sum('qrate')), team, blast: mul('xBlast'), cheap: Math.max(0.3, 1 - sum('cheap')), fame,
    }
    this.mulBolt = mul('xBolt')
    this.mulMeme = mul('xMeme')
    this.dirty = false
  }
  private fx: (k: Fx) => number = () => 0
  private mulBolt = 1
  private mulMeme = 1
  has(k: Fx) { return this.fx(k) > 0 }
  get winch() { return this.fx('winch') }

  // ───────── the bank ─────────
  spawnBank() {
    const s = this.s
    const size = bankSize(s.stage)
    const kind = s.stage < 6 ? 0 : (s.stage * 7) % 4
    const w = s.stage < 15 ? size.w : size.w - ((s.stage * 5) % 9), h = size.h
    const t = zone(s.stage)
    const base = hpBase(s.stage) * (isBoss(s.stage) ? 1.8 : 1)
    const heights: number[] = []
    let wob = 0
    for (let c = 0; c < w; c++) {
      wob = wob * 0.6 + (this.rand() - 0.5) * 1.6
      heights.push(Math.max(1, Math.round(h * outline(kind, (c + 0.8) / (w + 0.6)) + wob)))
    }
    for (let pass = 0; pass < 24; pass++) for (let c = 1; c < w; c++) {
      if (heights[c]! - heights[c - 1]! > COL_SLOPE) heights[c] = heights[c - 1]! + COL_SLOPE
      if (heights[c - 1]! - heights[c]! > COL_SLOPE) heights[c - 1] = heights[c]! + COL_SLOPE
    }
    const chest = 0.004 * (1 + this.fx('chest'))
    const find = 0.0022 * (1 + this.fx('find')) * (this.players.some((p) => p.role === 2) ? 2 : 1)
    s.total = 0; s.cleared = 0; s.hpSum = 0; s.tension = 0; s.stageTime = 0
    // veins make special material appear in clusters instead of as single dots
    const seeds = t.extras.map(([m, p]) => ({ m, p, ox: this.rand() * 99, oy: this.rand() * 99 }))
    s.grid = heights.map((n, c) => Array.from({ length: n }, (_, r) => {
      const depth = (n - r) / h
      let m = depth < 0.35 ? t.layers[0] : depth < 0.7 ? t.layers[1] : t.layers[2]
      for (const v of seeds) {
        const vein = 0.5 + 0.5 * Math.sin((c + v.ox) * 0.9) * Math.cos((r + v.oy) * 0.8)
        if (this.rand() < v.p * 2 * vein) m = v.m
      }
      if (isBoss(s.stage) && Math.abs(c - w / 2) + Math.abs(r - heights[c]! / 2) < 4.5) m = M.rock
      if (this.rand() < chest) m = M.chest
      else if (this.rand() < find) m = M.find
      const x = base * MAT[m]!.hp * (1 + 0.6 * Math.max(0, depth))
      s.total++; s.hpSum += x
      return { i: s.nextId++, m, x, h: x }
    }))
    s.excuse = Math.floor(this.rand() * 997)
    // the very first bank always hides a duck, so everyone meets the lost-and-found
    if (s.stats.heaves === 0) { const col = s.grid[Math.floor(w * 0.3)]!; const c = col[Math.floor(col.length / 2)]!; c.m = M.find }
    this.fuse = []
    this.emit({ t: 'bank' })
  }

  private earn(v: number) { const s = this.s; s.coins += v; s.stats.earned += v; this.earnedTick += v }

  // ───────── digging ─────────
  private damage(c: number, r: number, dmg: number, by: string, mult = 1): number {
    const s = this.s
    const cell = s.grid[c]?.[r]
    if (!cell || !(dmg > 0)) return 0
    if (dmg < cell.h) { cell.h -= dmg; this.emit({ t: 'hit', i: cell.i, h: cell.h / cell.x }); return dmg }
    const used = cell.h
    const mat = MAT[cell.m]!
    const v = cell.x * (mat.coin / mat.hp) * this.d.coin * mult
    removeCell(s.grid, c, r)
    s.cleared++; s.stats.cells++
    this.earn(v)
    this.emit({ t: 'break', i: cell.i, by, c, r, m: cell.m, v })
    if (mat.on) this.onBreak(mat.on, c, r, cell)
    return used
  }
  private onBreak(on: string, c: number, r: number, cell: Cell) {
    // chains hit as hard as the bank is tough, but never much harder than the crew itself could
    const crew = (this.d.scoop * this.d.perSec + this.d.machAll) * 0.25
    const base = Math.min(cell.x / MAT[cell.m]!.hp, crew) * this.d.blast
    if (on === 'blast') this.fuse.push({ c, r, m: cell.m, rad: cell.m === M.bubble ? 1.7 : 2.6, dmg: base * (cell.m === M.bubble ? 1.3 : 2) })
    else if (on === 'crack') this.fuse.push({ c, r, m: cell.m, rad: 2.3, dmg: base * 1.5 })
    else if (on === 'row') this.fuse.push({ c, r, m: cell.m, rad: 0, dmg: base * 2 })
    else if (on === 'chest') { if (this.rand() < 0.5) this.s.bolts += Math.max(1, Math.round(this.boltBase() * 0.25)) }
    else if (on === 'find') this.giveFind()
  }
  private giveFind() {
    const s = this.s
    // the first find is the duck; later ones need the zone they belong to
    const pool = FINDS.map((_, i) => i).filter((i) => i < 9 + Math.min(4, Math.floor(s.stage / ZONE_LEN)) * 4)
    const fresh = pool.filter((i) => !s.finds[i])
    const k = s.stats.heaves === 0 && !s.finds[0] ? 0 : fresh.length && this.rand() < 0.55 ? fresh[Math.floor(this.rand() * fresh.length)]! : pool[Math.floor(this.rand() * pool.length)]!
    const first = !s.finds[k]
    s.finds[k]!++
    if (!first) this.earn(s.hpSum * 0.05 * this.d.coin)
    this.emit({ t: 'find', k, first })
    this.dirty = true
  }
  private area(x: number, y: number, rad: number, dmg: number, by: string, mult = 1, only = -1): number {
    // collect ids first: cells shift while others break
    const hit: number[] = []
    const g = this.s.grid
    for (let c = Math.max(0, Math.floor(x - rad)); c <= Math.min(g.length - 1, x + rad); c++) {
      const col = g[c]!
      for (let r = Math.max(0, Math.floor(y - rad)); r < Math.min(col.length, y + rad + 1); r++) {
        if ((c + 0.5 - x) ** 2 + (r + 0.5 - y) ** 2 <= rad * rad && (only < 0 || col[r]!.m === only)) hit.push(c, col[r]!.i)
      }
    }
    for (let k = 0; k < hit.length; k += 2) {
      const at = this.locate(hit[k]!, hit[k + 1]!)
      if (at) this.damage(at[0], at[1], dmg, by, mult)
    }
    return hit.length / 2
  }
  private locate(c: number, id: number): [number, number] | null {
    for (const n of [c, c - 1, c + 1, c - 2, c + 2]) {
      const r = this.s.grid[n]?.findIndex((k) => k.i === id) ?? -1
      if (r >= 0) return [n, r]
    }
    return null
  }
  private burnFuse() {
    if (!this.fuse.length) { this.chain = 0; return }
    const batch = this.fuse.splice(0, 40)
    this.chain += batch.length
    if (this.chain > this.s.stats.chain) this.s.stats.chain = this.chain
    for (const f of batch) {
      this.emit({ t: 'boom', c: f.c, r: f.r, m: f.m, rad: f.rad })
      if (f.rad) this.area(f.c + 0.5, f.r + 0.5, f.rad, f.dmg, 'fx', 1, f.m === M.ice ? M.ice : -1)
      else for (let c = 0; c < this.s.grid.length; c++) this.damage(c, f.r, f.dmg, 'fx')
    }
  }

  private scoop(p: Player, x: number, y: number, force: number) {
    const d = this.d
    const crit = this.rand() < d.crit
    const dmg = d.scoop * force * (1 + 0.02 * p.flow) * (crit ? d.critx : 1) * (p.role === 0 ? 1.4 : 1)
    const mult = p.role === 2 ? 1.3 : 1
    const rad = d.radius * (crit ? 1.2 : 1)
    const n = this.area(x, y, rad, dmg, p.id, mult)
    if (!n) return false
    p.scoops++
    if (crit && this.has('gflow')) p.gcd = p.gcd.map((v) => Math.max(0, v - 1))
    p.flow = Math.min(d.flowMax, p.flow + 1)
    this.emit({ t: 'scoop', p: p.id, x, y, r: rad, crit })
    if (p.role === 1 && p.scoops % 8 === 0) { this.emit({ t: 'boom', c: x, r: y, m: M.gas, rad: rad + 1.4 }); this.area(x, y, rad + 1.4, dmg * 1.6 * d.blast, p.id, mult) }
    const quake = this.fx('quake')
    if (quake && p.scoops % 10 === 0) { this.emit({ t: 'quake', x, y }); this.area(x, y, 5 + quake, dmg * (0.4 + 0.3 * quake), p.id, mult) }
    if (this.has('echo')) this.area(this.s.grid.length - x, y, rad, dmg * 0.6, p.id, mult)
    return true
  }

  private runPlayer(p: Player, dt: number) {
    p.pullCd = Math.max(0, p.pullCd - dt)
    p.cd = Math.max(0, p.cd - dt)
    p.idle += dt
    this.runGadgets(p, dt)
    if (p.idle > 1.5) p.flow = Math.max(0, p.flow - dt * 6)
    if (p.cd > 0 || this.s.phase !== 'dig') return
    if (p.dig) {
      if (this.scoop(p, p.x, p.y, 1)) p.idle = 0
      p.cd += 1 / this.d.perSec
    } else if (this.has('autodig') && p.idle > 1.5) {
      const at = this.surface()
      if (at) { p.x = at[0] + 0.5; p.y = at[1] + 0.5; this.scoop(p, p.x, p.y, this.fx('autodig')) }
      p.cd += 1 / this.d.perSec
    }
  }
  // ───────── gadgets ─────────
  gadgetOpen(k: number) { return this.s.stage >= (GADGETS[k]?.at ?? Infinity) }
  private useGadget(p: Player, k: number, x: number, y: number, free = false) {
    const g = GADGETS[k]
    if (!g || this.s.phase !== 'dig' || (!free && (!this.gadgetOpen(k) || p.gcd[k]! > 0))) return
    if (!free) { p.gcd[k] = this.rand() < this.fx('greset') ? 0.6 : g.cd; this.s.stats.gadgets++ }
    this.emit({ t: 'gad', p: p.id, k, x, y })
    const f = this.gadgetForce(), grid = this.s.grid
    if (g.id === 'dynamite') { this.emit({ t: 'boom', c: x - 0.5, r: y - 0.5, m: M.gas, rad: 4 }); this.area(x, y, 4, f * 11, p.id) }
    else if (g.id === 'magnet') {
      const plain = new Set<number>(zone(this.s.stage).layers)
      const ids = grid.flatMap((col, c) => col.filter((k) => !plain.has(k.m) || MAT[k.m]!.on).map((k) => [c, k.i] as const))
      for (const [c, id] of ids) { const at = this.locate(c, id); if (at) this.damage(at[0], at[1], f * 40, p.id) }
    } else if (g.id === 'dryer') {
      // a share of the hit points would make every other upgrade pointless, so each chunk dries only once
      const dry = Math.max(0.35, 0.72 - 0.04 * Math.log2(this.d.gad))
      for (const col of grid) for (const c of col) if (c.h > c.x * dry) { c.h = c.x * dry; this.emit({ t: 'hit', i: c.i, h: dry }) }
    } else if (g.id === 'button') {
      const open = GADGETS.map((_, i) => i).filter((i) => i !== k && this.gadgetOpen(i))
      for (let n = 0; n < 3; n++) { const at = this.surface(); if (at) this.useGadget(p, open[Math.floor(this.rand() * open.length)]!, at[0] + 0.5, Math.max(1, at[1] - 2), true) }
    } else p.on.push({ k, t: g.dur * (g.id === 'ball' || g.id === 'drill' ? 1 : this.d.gdur), x, y })
  }
  private gadgetForce() { return (this.d.scoop + this.d.machAll * 0.05) * this.d.gad }
  private runGadgets(p: Player, dt: number) {
    for (let k = 0; k < p.gcd.length; k++) p.gcd[k] = Math.max(0, p.gcd[k]! - dt * this.d.gcd)
    if (this.s.phase !== 'dig') return
    if (this.has('gauto')) {
      p.gcd.forEach((v, k) => { if (v === 0 && this.gadgetOpen(k) && this.rand() < dt / 10) { const at = this.surface(); if (at) this.useGadget(p, k, at[0] + 0.5, Math.max(0.5, at[1] - 2)) } })
    }
    const f = this.gadgetForce(), g = this.s.grid
    for (const o of p.on) {
      const id = GADGETS[o.k]!.id, w = g.length
      o.t -= dt
      // hose and laser follow the hand of the player
      if ((id === 'hose' || id === 'laser') && p.idle < 1.5) { o.x = p.x; o.y = p.y }
      const c = Math.floor(o.x)
      if (id === 'hose') for (let n = Math.max(0, c - 1); n <= Math.min(w - 1, c + 1); n++) this.spill(n, f * 28 * dt, p.id, 5)
      else if (id === 'laser') this.area(o.x, o.y, 2.6, f * 26 * dt, p.id)
      else if (id === 'drill') for (let n = Math.max(0, c - 1); n <= Math.min(w - 1, c + 1); n++) for (let r = g[n]!.length - 1; r >= 0; r--) this.damage(n, r, f * 7 * dt, p.id)
      else if (id === 'ball') {
        const at = (1 - o.t / 1.2) * (w + 4) - 2
        for (let n = Math.max(0, Math.floor(at - 2)); n <= Math.min(w - 1, at + 2); n++) for (let r = Math.floor(o.y + 1.5); r >= Math.max(0, o.y - 1.5); r--) this.damage(n, r, f * 26 * dt, p.id)
      } else if (id === 'fries') for (let n = 0; n < 4; n++) { const k = Math.max(0, Math.min(w - 1, Math.floor(o.x + (this.rand() - 0.5) * 18))); this.damage(k, g[k]!.length - 1, f * 3, p.id) }
    }
    p.on = p.on.filter((o) => o.t > 0)
  }

  /** a random non-empty column and its top row */
  private surface(): [number, number] | null {
    const g = this.s.grid
    const o = Math.floor(this.rand() * g.length)
    for (let k = 0; k < g.length; k++) { const c = (o + k) % g.length; if (g[c]!.length) return [c, g[c]!.length - 1] }
    return null
  }

  // ───────── machines ─────────
  private runMachines(dt: number) {
    MACHINES.forEach((m, k) => {
      if (!this.s.machines[k]) return
      this.machT[k]! += dt
      if (this.machT[k]! < m.every) return
      const dmg = this.d.mach[k]! * this.machT[k]!
      this.machT[k] = 0
      const at = this.surface()
      if (!at) return
      const by = 'm' + k
      this.emit({ t: 'mach', k, c: at[0], r: at[1] })
      const hit = (x: number, y: number, rad: number) => { const n = this.count(x, y, rad); if (n) this.area(x, y, rad, dmg / n, by); return n }
      if (m.shape === 'scoop') hit(at[0] + 0.5, at[1], 1.4)
      else if (m.shape === 'blast') hit(at[0] + 0.5, Math.max(1, at[1] - 1), 3.4)
      else if (m.shape === 'hole') hit(at[0] + 0.5, Math.max(1, at[1] - 3), 4.2)
      else if (m.shape === 'bottom') { let left = dmg; for (let i = 0; i < 14 && left > dmg * 1e-6 && this.s.grid[at[0]]!.length; i++) left -= this.damage(at[0], 0, left, by) }
      else if (m.shape === 'row') { const w = this.s.grid.length, y = Math.max(0, at[1] - 1); for (let c = 0; c < w; c++) this.damage(c, y, dmg / w, by) }
      else if (m.shape === 'splash') {
        const from = Math.max(0, at[0] - 6), to = Math.min(this.s.grid.length, at[0] + 7)
        for (let c = from; c < to; c++) this.spill(c, dmg / (to - from), by, 4)
      } else if (m.shape === 'tide') {
        const w = this.s.grid.length
        for (let c = 0; c < w; c++) this.spill(c, dmg / w, by, 4)
      } else if (m.shape === 'column') this.spill(at[0], dmg, by, 14)
      else {
        let left = dmg
        const tries = m.shape === 'scatter' ? 14 : 8
        for (let i = 0; i < tries && left > dmg * 1e-6; i++) {
          const a = i ? this.surface() : at
          if (!a) break
          left -= this.damage(a[0], a[1], m.shape === 'scatter' ? Math.max(dmg / 4, left / 4) : left, by)
        }
      }
    })
  }
  private count(x: number, y: number, rad: number) {
    let n = 0
    this.s.grid.forEach((col, c) => { if (Math.abs(c + 0.5 - x) <= rad) col.forEach((_, r) => { if ((c + 0.5 - x) ** 2 + (r + 0.5 - y) ** 2 <= rad * rad) n++ }) })
    return n
  }
  private spill(c: number, dmg: number, by: string, max: number) {
    let left = dmg
    for (let i = 0; i < max && left > dmg * 1e-6; i++) { const col = this.s.grid[c]!; if (!col.length) break; left -= this.damage(c, col.length - 1, left, by) }
  }

  // ───────── heave ─────────
  get canPull() { return this.s.phase === 'dig' && this.s.cleared >= Math.ceil(this.s.total * this.d.need) }
  private pull(p: Player, q: number) {
    if (!this.canPull || p.pullCd > 0) return
    p.pullCd = 0.55
    const t = this.s.stats.time
    const mate = q > 0 && this.players.some((o) => o !== p && t - o.lastPull < 0.8)
    if (q > 0) p.lastPull = t
    if (q === 2) this.s.stats.perfect++
    const bonus = 1 + this.fx('sync') * (mate || q === 2 ? 1 : 0) + (mate ? 0.5 : 0)
    this.s.tension += ([4, 15, 27][q]! * this.d.pull * (p.role === 3 ? 1.7 : 1) * bonus) / (isBoss(this.s.stage) ? 2 : 1)
    this.emit({ t: 'pull', p: p.id, q, sync: mate })
  }
  boltBase() { return 3 * 1.04 ** this.s.stage * this.mulBolt }
  memeBase() { return 1.65 ** (this.s.stage / 10) * this.mulMeme }
  private heave() {
    const s = this.s, d = this.d
    const boss = isBoss(s.stage), free = (s.stage + 1) % STAGES === 0
    const queue = Math.floor(s.queue)
    const reward = s.hpSum * 0.3 * d.coin * d.reward * (boss ? 3 : 1)
    const toll = s.hpSum * 0.02 * queue * d.coin * d.toll
    const bolts = Math.round(this.boltBase() * (boss ? 3 : 1))
    const memes = boss ? Math.max(2, Math.round(this.memeBase() * 3 * (free ? 5 : 1))) : 0
    this.earn(reward + toll)
    s.bolts += bolts; s.memes += memes; s.fame += memes
    s.stats.heaves++
    s.stage++
    s.queue = 0; s.queueT = 0
    s.phase = free ? 'sail' : 'ruck'; s.phaseT = free ? 11 : 1.7
    this.fuse = []
    for (const p of this.players) p.on = []
    this.dirty = true
    this.emit({ t: 'ruck', reward, toll, bolts, memes, queue, boss, free })
    this.emit({ t: 'phase', p: s.phase })
  }

  // ───────── events ─────────
  private runEvents(dt: number) {
    const s = this.s
    s.buffs.coffee = Math.max(0, s.buffs.coffee - dt)
    s.buffs.storm = Math.max(0, s.buffs.storm - dt)
    if (s.event) {
      s.event.t -= dt
      if (s.event.t <= 0) {
        if (s.event.k === 'goose') { s.stats.geese++; this.emit({ t: 'lost', coins: s.event.loot }) }
        s.event = null
      }
      return
    }
    if (s.phase !== 'dig') return
    s.eventIn -= dt
    if (s.eventIn > 0) return
    s.eventIn = (55 + this.rand() * 65) / (1 + this.fx('event'))
    const kinds: EventKind[] = ['duck', 'duck', 'coffee', 'goose', 'storm']
    if (s.fame > 0) kinds.push('reporter')
    const k = s.stats.ducks ? kinds[Math.floor(this.rand() * kinds.length)]! : 'duck'
    if (k === 'storm') { s.buffs.storm = 20 * (1 + this.fx('buff')); this.dirty = true }
    else {
      const loot = k === 'goose' ? s.coins * 0.06 : 0
      if (k === 'goose') s.coins -= loot
      s.event = { k, id: s.nextId++, t: k === 'goose' ? 13 : 15, n: k === 'goose' ? 5 : 1, loot }
    }
    this.emit({ t: 'event', k })
  }
  private clickEvent(id: number) {
    const s = this.s, e = s.event
    if (!e || e.id !== id) return
    if (--e.n > 0) { this.emit({ t: 'goosehit' }); return }
    s.event = null
    const big = Math.max(s.rate * 45, s.hpSum * 0.12 * this.d.coin)
    let coins = 0, bolts = 0, memes = 0
    if (e.k === 'duck') { coins = big; s.stats.ducks++ }
    else if (e.k === 'coffee') { s.buffs.coffee = 20 * (1 + this.fx('buff')); this.dirty = true }
    else if (e.k === 'goose') {
      const twice = this.has('goose') ? 2 : 1
      coins = e.loot * (1 + 1.5 * twice) + big * 0.3
      if (twice === 2 && this.rand() < 0.4) bolts = Math.max(1, Math.round(this.boltBase() * 0.5))
      this.grant('goose')
    } else if (e.k === 'reporter') { memes = Math.max(1, Math.round(this.memeBase() * 0.4)); this.dirty = true }
    this.earn(coins); s.bolts += bolts; s.memes += memes; s.fame += memes
    this.emit({ t: 'reward', k: e.k, coins, bolts, memes })
  }

  // ───────── shop ─────────
  toolCost(k: number, n = 1) { const t = TOOLS[k]!; return series(t.cost, t.grow, this.s.tools[k]!, n) }
  machCost(k: number, n = 1) { return series(MACHINES[k]!.cost, 1.15, this.s.machines[k]!, n) * this.d.cheap }
  /** how many of an item the till can pay for */
  affordable(kind: 'tool' | 'mach', k: number) {
    const own = kind === 'tool' ? this.s.tools[k]! : this.s.machines[k]!
    const g = kind === 'tool' ? TOOLS[k]!.grow : 1.15
    const first = kind === 'tool' ? this.toolCost(k) : this.machCost(k)
    const n = Math.floor(Math.log((this.s.coins * (g - 1)) / first + 1) / Math.log(g) + 1e-9)
    return Math.max(0, Math.min(n, kind === 'tool' ? TOOLS[k]!.max - own : 5000))
  }

  act(pid: string, a: Action): void {
    const p = this.players.find((q) => q.id === pid)
    if (!p || !a || typeof a !== 'object') return
    const s = this.s
    switch (a.a) {
      case 'cursor': p.x = finite(a.x, -20, 80, 0); p.y = finite(a.y, -10, 60, 0); p.dig = a.dig === true; if (p.dig) p.idle = Math.min(p.idle, 1); return
      case 'pull': return this.pull(p, Math.floor(finite(a.q, 0, 2, 0)))
      case 'role': p.role = Math.floor(finite(a.k, 0, 3, 0)); return
      case 'event': return this.clickEvent(a.id)
      case 'autobuy': s.autobuy = a.on === true; return
      case 'tool': case 'mach': {
        const kind = a.a, list = kind === 'tool' ? s.tools : s.machines
        const k = Math.floor(finite(a.k, 0, list.length - 1, 0))
        const n = Math.min(Math.floor(finite(a.n, 1, 5000, 1)), this.affordable(kind, k))
        if (n < 1) return
        s.coins = Math.max(0, s.coins - (kind === 'tool' ? this.toolCost(k, n) : this.machCost(k, n)))
        list[k]! += n
        this.derive()
        this.emit({ t: 'buy', k: kind, id: String(k), p: pid })
        return
      }
      case 'node': {
        const n = NODE.get(String(a.id))
        if (!n) return
        const l = s.tree[n.id] ?? 0, cost = nodeCost(n, l), cur = n.cur === 'b' ? 'bolts' : 'memes'
        if (l >= n.max || !nodeOpen(n, s.tree) || s[cur] < cost) return
        s[cur] -= cost
        s.tree[n.id] = l + 1
        this.derive()
        this.emit({ t: 'buy', k: 'node', id: n.id, p: pid })
        return
      }
      case 'gad': return this.useGadget(p, Math.floor(finite(a.k, 0, GADGETS.length - 1, 0)), finite(a.x, 0, s.grid.length, s.grid.length / 2), finite(a.y, 0, 40, 3))
    }
  }

  // ───────── loop ─────────
  tick(dt: number) {
    const s = this.s
    if (this.dirty) this.derive()
    const hadBuff = s.buffs.coffee > 0 || s.buffs.storm > 0
    s.stats.time += dt; s.stageTime += dt
    this.earnedTick = 0
    s.needle = (s.needle + dt) % NEEDLE_PERIOD
    s.queueT += dt
    if (s.queueT >= this.d.qint) { s.queueT = 0; if (s.queue < this.d.qcap) s.queue = Math.min(this.d.qcap, s.queue + 1); s.stats.maxQueue = Math.max(s.stats.maxQueue, s.queue) }
    const kiosk = this.fx('kiosk')
    if (kiosk && s.queue) this.earn(s.queue * s.hpSum * 0.00012 * kiosk * this.d.coin * dt)
    if (s.phase === 'dig') {
      this.burnFuse()
      for (const p of this.players) this.runPlayer(p, dt)
      this.runMachines(dt)
      if (this.canPull) {
        const w = this.winch
        s.tension += ((w || -1.5) * dt) / (isBoss(s.stage) && w ? 2 : 1)
        s.tension = Math.max(0, s.tension)
        if (s.tension >= 100) this.heave()
      }
    } else {
      for (const p of this.players) p.flow = Math.max(p.flow - dt, 0)
      s.phaseT -= dt
      if (s.phaseT <= 0) {
        if (s.phase !== 'arrive') {
          const next = s.phase === 'sail' ? 4 : 1.5
          this.spawnBank()
          s.phase = 'arrive'; s.phaseT = next
        } else {
          s.phase = 'dig'
          const wake = this.fx('wake') * 0.1
          if (wake) { this.emit({ t: 'quake', x: s.grid.length / 2, y: 6 }); for (let k = s.total * wake; k > 0; k--) { const at = this.surface(); if (at) this.damage(at[0], at[1], Infinity, 'fx') } }
        }
        this.emit({ t: 'phase', p: s.phase })
      }
    }
    this.runEvents(dt)
    if (hadBuff !== (s.buffs.coffee > 0 || s.buffs.storm > 0) || (hadBuff && (s.buffs.coffee === 0 || s.buffs.storm === 0))) this.dirty = true
    s.rate += (this.earnedTick / dt - s.rate) * Math.min(1, dt / 12)
    this.slow += dt
    if (this.slow >= 1) { this.slow = 0; this.everySecond() }
  }
  private everySecond() {
    const s = this.s
    // vines recover
    if (zoneOf(s.stage) === 2) for (const col of s.grid) for (const c of col) { const h = MAT[c.m]!.heal; if (h && c.h < c.x) { c.h = Math.min(c.x, c.h + c.x * h); this.emit({ t: 'hit', i: c.i, h: c.h / c.x }) } }
    if (s.autobuy && this.has('autobuy')) for (let k = MACHINES.length - 1; k >= 0; k--) {
      if (this.machCost(k) > s.coins * 0.1) continue
      s.coins -= this.machCost(k); s.machines[k]!++; this.dirty = true
    }
    const st = s.stats, m = s.machines
    const got = s.finds.filter((n) => n > 0).length
    const done: Record<string, boolean> = {
      m2: s.stage >= 1, m20: s.stage >= 10, m80: s.stage >= 40, m160: s.stage >= 80, m240: s.stage >= 120, m320: s.stage >= 160, m400: s.stage >= 200,
      cell1k: st.cells >= 1e3, cell25k: st.cells >= 25e3, cell150k: st.cells >= 150e3,
      chain15: st.chain >= 15, chain60: st.chain >= 60, perfect10: st.perfect >= 10, perfect100: st.perfect >= 100,
      intern50: m[0]! >= 50, zoo: m[3]! >= 10 && m[5]! >= 10 && m[6]! >= 10, gad50: st.gadgets >= 50, gad500: st.gadgets >= 500, queue40: st.maxQueue >= 40,
      find8: got >= 8, find24: got >= 24, duck25: st.ducks >= 25, crew4: st.crew >= 4,
    }
    for (const a of ACHS) if (done[a.id]) this.grant(a.id)
  }
  private grant(id: string) {
    if (this.s.ach.includes(id)) return
    this.s.ach.push(id)
    this.dirty = true
    this.emit({ t: 'ach', id })
  }

  /** Machines keep working at half speed while nobody is there. */
  offline(seconds: number) {
    const s = this.s
    this.derive()
    const sec = Math.min(seconds, (2 + this.fx('offline')) * 3600)
    if (!(sec > 60)) return
    const dps = this.d.mach.reduce((a, b) => a + b, 0) * 0.5
    const coins = dps * sec * this.d.coin
    s.queue = Math.max(s.queue, Math.min(this.d.qcap, s.queue + sec / this.d.qint))
    if (s.phase === 'dig') {
      let pool = dps * sec
      const need = Math.ceil(s.total * this.d.need)
      while (s.cleared < need) {
        const at = this.surface()
        if (!at) break
        const c = s.grid[at[0]]![at[1]]!
        if (pool < c.h) break
        pool -= c.h
        if (c.m === M.find) this.giveFind()
        removeCell(s.grid, at[0], at[1]); s.cleared++; s.stats.cells++
      }
    }
    s.coins += coins; s.stats.earned += coins
    if (coins > 0) this.emit({ t: 'offline', sec, coins })
  }
}

/** price of n steps of a geometric series starting at level `own` */
const series = (cost: number, g: number, own: number, n: number) => cost * g ** own * ((g ** n - 1) / (g - 1))
