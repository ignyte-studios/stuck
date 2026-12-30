/**
 * Plays the whole ship with a greedy bot and prints how long everything takes.
 *   npm run balance            one run with the current curve
 *   npm run balance fit        fits HP_CURVE towards TARGET, one stretch between two new helpers after the other
 */
import { GADGETS, HP_AT, HP_CURVE, MACHINES, TOOLS, YIELD, hpBase, reprice } from '../src/sim/content'
import { NODES, nodeCost, nodeOpen } from '../src/sim/tree'
import { Sim, isBoss, needleAt, newState, pullQuality, type State } from '../src/sim/sim'

/** wanted minutes per heave, for every ten heaves */
const TARGET = [0.8, 1.8, 3, 4.2, 5.2, 6.2, 7.2, 8, 8.7, 9.3, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 15]
const MAX_H = 45
const h = (t: number) => (t < 3600 ? (t / 60).toFixed(1) + 'm' : (t / 3600).toFixed(2) + 'h')

interface From { s: State; t: number }
let endAt: From | null = null, detail = ''
function play(active: number, DT: number, log = false, from: From = { s: newState(), t: 0 }, until = 200, cap = MAX_H * 3600) {
  let seed = 7
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
  const g = new Sim(structuredClone(from.s), rnd)
  g.join('bot', 'bot', 0)
  const time: number[] = [], firsts: (number | undefined)[] = []
  let last = 0, start = from.t, think = 0, full = 0
  let t = from.t
  for (; t < from.t + cap && g.s.stage < until; t += DT) {
    // the human is at the mouse for a share of every ten minutes
    const here = (t % 600) / 600 < active || t < 1800, s = g.s
    if (here && Math.floor(t / 0.4) !== last) {
      last = Math.floor(t / 0.4)
      const cols = s.grid.map((c, i) => [c.length, i] as const).filter((c) => c[0])
      if (cols.length) { const [n, c] = cols[Math.floor(rnd() * cols.length)]!; g.act('bot', { a: 'cursor', x: c + 0.5, y: Math.max(0.5, n - g.d.radius * 0.6), dig: true }) }
      if (s.event && rnd() < 0.3) g.act('bot', { a: 'event', id: s.event.id })
      const k = Math.floor(rnd() * GADGETS.length), p = g.players[0]!
      if (rnd() < 0.5) g.act('bot', { a: 'gad', k, x: p.x, y: p.y })
    } else if (!here) g.act('bot', { a: 'cursor', x: 0, y: 0, dig: false })
    if (here && g.canPull && rnd() < DT * 1.2) { const q = pullQuality(needleAt(s.needle), g.d.zone); if (q || rnd() < 0.1) g.act('bot', { a: 'pull', q }) }
    g.tick(DT)
    think += DT
    if (think > 3 && here) {
      think = 0
      for (let i = 0; i < 40; i++) {
        const opts: [number, () => void][] = []
        TOOLS.forEach((x, k) => { if (s.tools[k]! < x.max) opts.push([g.toolCost(k) * [1, 0.6, 0.5, 1.6][k]!, () => g.act('bot', { a: 'tool', k, n: 1 })]) })
        MACHINES.forEach((_, k) => opts.push([g.machCost(k) / (s.machines[k] ? 1 : 3), () => g.act('bot', { a: 'mach', k, n: 1 })]))
        const before = s.coins
        opts.sort((a, b) => a[0] - b[0])
        for (const o of opts.slice(0, 5)) { o[1](); if (s.coins !== before) break }
        if (s.coins === before) break
      }
      s.machines.forEach((n, k) => { if (n) firsts[k] ??= s.stage })
      for (const n of NODES.filter((n) => nodeOpen(n, s.tree) && (s.tree[n.id] ?? 0) < n.max).sort((a, b) => nodeCost(a, s.tree[a.id] ?? 0) - nodeCost(b, s.tree[b.id] ?? 0))) g.act('bot', { a: 'node', id: n.id })
    }
    for (const e of g.drain()) if (e.t === 'ruck') {
      time.push(t - start)
      const nodes = Object.values(s.tree).reduce((a, b) => a + b, 0)
      if (nodes >= 414) full ||= s.stage
      if (log && (s.stage % 10 === 0 || s.stage < 10)) console.log(`${h(t).padStart(7)} heave ${String(s.stage).padStart(3)}  took ${h(t - start).padStart(5)}${isBoss(s.stage - 1) ? ' (obstacle)' : ''}  coins/s ${s.rate.toExponential(1)}  nodes ${nodes}  fame ${s.fame}  tools ${s.tools}  helpers ${s.machines}`)
      start = t
    }
  }
  if (log) console.log('helpers first bought at heave', firsts.join(' '), '| tree full at', full, '| longest', h(Math.max(...time)), '| cells', g.s.stats.cells, '| finds', g.s.finds.filter(Boolean).length, '| achievements', g.s.ach.length, '| total', h(time.reduce((a, b) => a + b, 0)))
  endAt = { s: g.s, t }
  detail = `scoop×${(g.d.scoop / g.d.machAll).toFixed(2)} perSec ${g.d.perSec.toFixed(1)} coin ${g.d.coin.toExponential(1)} fame ${g.d.fame.toExponential(1)} blast ${g.d.blast.toFixed(1)} gad ${g.d.gad.toFixed(0)} mach ${g.d.machAll.toExponential(1)} dps/hp ${(g.d.machAll / hpBase(until - 1)).toExponential(1)} memes ${g.s.fame} nodes ${Object.values(g.s.tree).reduce((a, b) => a + b, 0)}`
  return { time, ran: t - from.t, done: g.s.stage >= until }
}

if (process.argv[2] === 'fit') {
  const from0: From = { s: newState(), t: 0 }
  let from = from0
  /** growth of hit points per heave (log10) the search starts from */
  const plain = (n: number) => 0.13 + 0.25 * Math.exp(-n / 25)
  for (let i = 0; i < HP_AT.length - 1; i++) {
    const a = HP_AT[i]!, b = HP_AT[i + 1]!
    let want = 0
    for (let n = a; n < b; n++) want += TARGET[Math.floor(n / 10)]! * 60
    // one dial from 0 to 1: first the new helper gets weaker, then the bank gets tougher
    const top = i > 1 && i < YIELD.length ? YIELD[i - 1]! + 0.1 : null
    const set = (x: number) => {
      const y = top === null ? 1 : Math.min(1, x * 2), z = top === null ? x : Math.max(0, x * 2 - 1)
      if (top !== null) for (let j = i; j < YIELD.length; j++) YIELD[j] = top - y * 1.5 - (j - i) * 0.4
      const mid = plain((a + b) / 2), slope = top === null ? mid * 0.2 + x * mid * 1.3 : mid * (1 + z * 2.5)
      HP_CURVE[i + 1] = HP_CURVE[i]! + slope * (b - a)
      for (let j = i + 2; j < HP_CURVE.length; j++) HP_CURVE[j] = HP_CURVE[j - 1]! + 0.15 * (HP_AT[j]! - HP_AT[j - 1]!)
      reprice()
      return slope
    }
    let lo = 0, hi = 1, best: { err: number; x: number; end: From; ran: number; detail: string } | null = null
    for (let k = 0; k < 7; k++) {
      const x = (lo + hi) / 2
      set(x)
      const r = play(0.6, 0.2, false, from, b, want * 4), err = Math.log(r.ran / want)
      if (r.done && (!best || Math.abs(err) < Math.abs(best.err))) best = { err, x, end: endAt!, ran: r.ran, detail }
      if (Math.abs(err) < 0.06) break
      if (err > 0) hi = x; else lo = x
    }
    if (!best) { console.log('no fit at', a); break }
    const slope = set(best.x)
    from = best.end
    console.log(`heaves ${a}-${b} want ${h(want)} got ${h(best.ran)} dial ${best.x.toFixed(2)} slope ${slope.toFixed(3)} helpers ${from.s.machines} tools ${from.s.tools} total ${h(from.t)}\n   ${best.detail}`)
  }
  console.log('HP_CURVE [' + HP_CURVE.map((v) => +v.toFixed(2)).join(', ') + ']\nYIELD [' + YIELD.map((v) => +v.toFixed(2)).join(', ') + ']')
} else play(+(process.argv[2] ?? 0.6), 0.1, true)
