/** Plays co-op with real browsers against `wrangler dev`: join, shared bank, gadgets, full site, reconnect, saved progress. */
import { chromium, type Page } from 'playwright-core'
const base = process.env.URL_ ?? 'http://localhost:8787/'
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errs: string[] = []
let bad = 0
const ok = (name: string, v: unknown, info: unknown = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, info) }
const open = async (code: string) => {
  const p = await (await b.newContext({ viewport: { width: 760, height: 480 }, locale: 'de-DE' })).newPage()
  p.on('pageerror', (e) => errs.push(e.message))
  await p.goto(`${base}?debug#${code}`)
  await p.waitForFunction(() => (window as any).game?.ready, null, { timeout: 15000 })
  return p
}
const st = (p: Page) => p.evaluate(() => { const g = (window as any).game, s = g.session.sim.s; return { status: g.status, peers: g.peers.length, coins: s.coins, cleared: s.cleared, cells: s.grid.flat().length, ids: s.grid.flat().reduce((a: number, c: any) => (a * 31 + c.i) % 1e9, 7), stage: s.stage, tools: s.tools[0] } })
const act = (p: Page, a: unknown) => p.evaluate((a) => (window as any).game.session.act(a), a)
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const { code } = await (await fetch(base + 'api/site', { method: 'POST', body: '{}' })).json() as { code: string }
const ps = await Promise.all([1, 2, 3, 4].map(() => open(code)))
await wait(2500)
let all = await Promise.all(ps.map(st))
ok('four players connected', all.every((x) => x.status === 'ok' && x.peers === 4), JSON.stringify(all[0]))
const fifth = await open(code); await wait(1500)
ok('fifth player refused', (await st(fifth)).status === 'full', (await st(fifth)).status)
await fifth.close()
for (const [i, p] of ps.entries()) { await p.mouse.move(110 + i * 50, 330); await p.mouse.down() }
for (let k = 0; k < 14; k++) { for (const [i, p] of ps.entries()) await p.mouse.move(110 + i * 50 + (k % 4) * 12, 300 + (k % 3) * 20); await wait(350) }
await Promise.all(ps.map((p) => p.mouse.up())); await wait(2500)
all = await Promise.all(ps.map(st))
ok('bank was dug', all[0]!.cleared > 5, all[0]!.cleared)
ok('everyone sees the same bank', all.every((x) => x.ids === all[0]!.ids), all.map((x) => x.cells))
await act(ps[2]!, { a: 'tool', k: 0, n: 1 }); await wait(1800)
all = await Promise.all(ps.map(st))
ok('shared purse', all.every((x) => x.tools >= 1), all.map((x) => x.tools))
await ps[3]!.close(); await wait(1500)
ok('leaving is noticed', (await st(ps[0]!)).peers === 3)
const before = await st(ps[0]!)
await Promise.all(ps.slice(0, 3).map((p) => p.close())); await wait(2500)
const back = await open(code); await wait(2000)
const after = await st(back)
ok('progress is kept', after.status === 'ok' && after.tools === before.tools && after.cleared >= before.cleared, JSON.stringify(after))
ok('no page errors', !errs.length, [...new Set(errs)].join(' | '))
await b.close()
process.exit(bad ? 1 : 0)
