import { describe, expect, it } from 'vitest'
import { fmt } from '../src/sim/format'
import { GADGETS, HP_CURVE, OBSTACLES, QUEUE, ZONES } from '../src/sim/content'
import { NODES, NODE, nodeText } from '../src/sim/tree'
import { COL_SLOPE, Sim, hpBase, loadState, newState, pullQuality, removeCell, type Cell } from '../src/sim/sim'

const seeded = (seed = 1) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
const make = (seed = 1) => { const g = new Sim(newState(), seeded(seed)); g.join('a', 'A', 0); return g }
const run = (g: Sim, sec: number) => { for (let i = 0; i < sec * 10; i++) g.tick(0.1) }
const clear = (g: Sim) => { while (!g.canPull) { g.s.grid.forEach((c) => c.forEach((k) => (k.h = 1e-9))); g.act('a', { a: 'cursor', x: Math.random() * g.s.grid.length, y: 1, dig: true }); g.tick(0.1) } }

describe('bank', () => {
  it('keeps every cell when the sand slides', () => {
    const cell = (i: number): Cell => ({ i, m: 0, h: 1, x: 1 })
    let n = 1
    const grid = [9, 8, 9, 7].map((h) => Array.from({ length: h }, () => cell(n++)))
    for (let k = 0; k < 6; k++) removeCell(grid, 1, 0)
    expect(grid.flat().length).toBe(33 - 6)
    expect(new Set(grid.flat().map((c) => c.i)).size).toBe(27)
    for (let c = 1; c < 4; c++) expect(Math.abs(grid[c]!.length - grid[c - 1]!.length)).toBeLessThanOrEqual(COL_SLOPE + 1)
  })
  it('gives the same result for the same order, which co-op relies on', () => {
    const a = make(3), b = structuredClone(a.s.grid)
    run(a, 3)
    a.drain()
    a.act('a', { a: 'cursor', x: 10, y: 4, dig: true })
    run(a, 20)
    for (const e of a.drain()) if (e.t === 'break') { const c = b.findIndex((col) => col.some((k) => k.i === e.i)); removeCell(b, c, b[c]!.findIndex((k) => k.i === e.i)) }
    expect(b.map((c) => c.map((k) => k.i))).toEqual(a.s.grid.map((c) => c.map((k) => k.i)))
    expect(a.s.total - a.s.cleared).toBe(a.s.grid.flat().length)
  })
})

describe('heaves', () => {
  it('moves the ship two metres and brings the next bank', () => {
    const g = make()
    run(g, 2); clear(g)
    expect(g.s.phase).toBe('dig')
    for (let i = 0; i < 12 && g.s.phase === 'dig'; i++) { g.act('a', { a: 'pull', q: 2 }); run(g, 0.6) }
    expect(g.s.phase).toBe('ruck')
    expect(g.s.bolts).toBeGreaterThan(0)
    run(g, 8)
    expect(g.s.stage).toBe(1)
    expect(g.s.phase).toBe('dig')
  })
  it('ignores heaves before the bank is clear', () => {
    const g = make(); run(g, 2)
    g.act('a', { a: 'pull', q: 2 })
    expect(g.s.tension).toBe(0)
  })
  it('pulls harder when two players heave together', () => {
    const solo = make(), duo = make()
    duo.join('b', 'B', 0)
    for (const g of [solo, duo]) { run(g, 2); clear(g) }
    solo.act('a', { a: 'pull', q: 1 }); duo.act('a', { a: 'pull', q: 1 })
    const first = duo.s.tension
    duo.act('b', { a: 'pull', q: 1 })
    expect(duo.s.tension - first).toBeGreaterThan(first * 1.3)
    expect(solo.s.tension).toBeGreaterThan(0)
  })
})

describe('shop', () => {
  it('never spends more than the till holds', () => {
    const g = make()
    g.s.coins = 1000
    g.act('a', { a: 'mach', k: 0, n: 5000 })
    expect(g.s.machines[0]).toBeGreaterThan(5)
    expect(g.s.coins).toBeGreaterThanOrEqual(0)
    expect(g.s.coins).toBeLessThan(g.machCost(0))
    g.act('a', { a: 'mach', k: 7, n: 1 })
    expect(g.s.machines[7]).toBe(0)
  })
  it('stops at the last tool level', () => {
    const g = make(); g.s.coins = 1e60
    g.act('a', { a: 'tool', k: 1, n: 5000 })
    expect(g.s.tools[1]).toBe(20)
  })
  it('opens skill nodes only along the ropes', () => {
    const g = make(); g.s.bolts = 1e6
    g.act('a', { a: 'node', id: 's5' }); expect(g.s.tree.s5).toBeUndefined()
    g.act('a', { a: 'node', id: 's1' }); expect(g.s.tree.s1).toBe(1)
  })
})

describe('the last heave', () => {
  it('frees the ship, keeps everything and starts a harder lap', () => {
    const g = make(); g.s.stage = 199; g.s.tree.s1 = 3; g.s.machines[0] = 12
    run(g, 2); clear(g); g.s.tension = 99.9
    g.act('a', { a: 'pull', q: 2 }); run(g, 0.3)
    expect(g.s.phase).toBe('sail')
    run(g, 17)
    expect(g.s).toMatchObject({ stage: 200, phase: 'dig' })
    expect(g.s.tree.s1).toBe(3); expect(g.s.machines[0]).toBe(12)
    expect(g.s.memes).toBeGreaterThan(0)
    expect(hpBase(200)).toBeGreaterThan(hpBase(199))
  })
})

describe('gadgets', () => {
  const ready = () => { const g = make(4); g.s.stage = 130; g.s.grid = []; g.spawnBank(); run(g, 2); g.s.tools[0] = 5000; g.derive(); return g }
  it('unlock with the metres and need time to recharge', () => {
    const g = make(); run(g, 2)
    g.act('a', { a: 'gad', k: 0, x: 12, y: 3 }); expect(g.s.stats.gadgets).toBe(0)
    g.s.stage = 2
    g.act('a', { a: 'gad', k: 0, x: 12, y: 3 }); g.act('a', { a: 'gad', k: 0, x: 12, y: 3 })
    expect(g.s.stats.gadgets).toBe(1)
  })
  it.each(GADGETS.map((d, k) => [d.id, k] as const))('%s changes the bank', (_, k) => {
    const g = ready(), hp = () => g.s.grid.flat().reduce((a, c) => a + c.h, 0)
    const before = hp()
    g.act('a', { a: 'gad', k, x: 20, y: 4 }); run(g, 1)
    expect(hp()).toBeLessThan(before)
  })
})

describe('untrusted input', () => {
  it('survives broken saves and actions', () => {
    for (const bad of [null, 1, 'x', [], { coins: NaN, machines: 'no', tree: { s1: 99, evil: 3 }, grid: [[null, { m: 99, h: -1, x: 'a' }]], phase: 'dig' }, { finds: [1e99], tools: [Infinity] }]) {
      const s = loadState(bad)
      expect(Number.isFinite(s.coins)).toBe(true)
      expect(s.tree.s1 ?? 0).toBeLessThanOrEqual(5)
      expect(s.tree.evil).toBeUndefined()
      const g = new Sim(s, seeded()); g.join('a', 'A', 0)
      for (const a of [null, {}, { a: 'mach', k: -4, n: NaN }, { a: 'cursor', x: 'q' }, { a: 'node', id: '__proto__' }, { a: 'gad', k: 1e9, x: NaN }, { a: 'tool', k: 1e9, n: -5 }]) g.act('a', a as never)
      run(g, 5)
      expect(Number.isFinite(g.s.coins)).toBe(true)
    }
  })
  it('restores a save completely', () => {
    const g = make(5); run(g, 2); g.act('a', { a: 'cursor', x: 9, y: 3, dig: true }); run(g, 15)
    const back = loadState(JSON.parse(JSON.stringify(g.s)))
    expect(back).toMatchObject({ coins: g.s.coins, cleared: g.s.cleared, total: g.s.total, finds: g.s.finds, stats: g.s.stats })
  })
  it('limits offline earnings', () => {
    const g = make(); g.s.machines[0] = 10
    g.offline(1e9); const a = g.s.coins
    const h = make(); h.s.machines[0] = 10; h.offline(2 * 3600)
    expect(a).toBeCloseTo(h.s.coins, 3); expect(a).toBeGreaterThan(0)
  })
})

describe('content', () => {
  it('has a complete tree in both languages', () => {
    expect(NODES).toHaveLength(90)
    for (const n of NODES) { for (const f of n.from) expect(f === 'hub' || NODE.has(f)).toBe(true); for (const t of [...n.name, ...nodeText(n)]) expect(t.length).toBeGreaterThan(2) }
    expect(new Set(NODES.map((n) => n.name[0])).size).toBe(90)
  })
  it('has enough of everything', () => { expect(ZONES).toHaveLength(5); expect(OBSTACLES).toHaveLength(20); expect(QUEUE).toHaveLength(50) })
  it('gets harder with every ten heaves', () => { HP_CURVE.forEach((v, i) => i && expect(v).toBeGreaterThan(HP_CURVE[i - 1]!)) })
  it('formats numbers', () => {
    expect(fmt(1234567, 'de')).toBe('1,23 Mio.'); expect(fmt(1234567, 'en')).toBe('1.23M'); expect(fmt(999999, 'en')).toBe('1.00M'); expect(fmt(5, 'de')).toBe('5'); expect(fmt(2e15, 'en')).toBe('2.00aa')
  })
  it('judges the needle', () => { expect([0.5, 0.6, 0.9].map((n) => pullQuality(n, 0.3))).toEqual([2, 1, 0]) })
})
