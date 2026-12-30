/** Plays the built game in a real browser and takes screenshots. Needs `wrangler dev` on 8787. */
import { chromium, type Page } from 'playwright-core'
const out = process.env.OUT ?? '/tmp/shots', url = process.env.URL_ ?? 'http://localhost:8787/?debug'
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errs: string[] = []
export async function open(w = 1280, h = 720, u = url, mobile = false): Promise<Page> {
  const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'de-DE', hasTouch: mobile, isMobile: mobile })
  const p = await c.newPage()
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text().slice(0, 300)) })
  await p.goto(u); await p.waitForTimeout(3500)
  return p
}
const shot = (p: Page, n: string) => p.screenshot({ path: `${out}/${n}.png` })
const p = await open()
await shot(p, '1-start')
await p.mouse.move(330, 520); await p.mouse.down()
for (let i = 0; i < 22; i++) { await p.mouse.move(300 + (i * 53) % 300, 470 + (i * 37) % 90); await p.waitForTimeout(230) }
await shot(p, '2-dig'); await p.mouse.up()
console.log('cells dug', await p.evaluate(() => (window as any).game.session.sim.s.stats.cells))
const set = (stage: number, day = 0.1) => p.evaluate(([stage, day]) => { const g = (window as any).game, sim = g.session.sim, s = sim.s; s.stage = stage; s.stats.heaves = stage; s.coins = 4e6; s.bolts = 400; s.memes = 12; s.fame = 30; s.queue = 9; s.stats.earned = 1e9; s.stats.ducks = 1; s.eventIn = 99; s.machines = s.machines.map((_: number, i: number) => (i < stage / 11 + 2 ? 14 : 0)); s.finds = s.finds.map((_: number, i: number) => i % 2); s.tree = { s1: 5, s2: 3, s3: 1, m1: 4, m2: 2, r1: 2, r3: 1, h1: 3, u1: 2, u2: 1, g1: 3 }; s.grid = []; sim.spawnBank(); s.hpSum = 1e9; s.grid.flat().forEach((c: any) => { c.x = c.h = 1e60 }); sim.derive(); s.phase = 'arrive'; s.phaseT = 1.5; g.scene.day = day; g.toasts = [] }, [stage, day])
for (const [n, st] of [['z0', 12], ['z1', 52], ['z2', 95], ['z3', 130], ['z4', 175]] as const) { await set(st, st === 130 ? 0.55 : 0.1); await p.waitForTimeout(4600); await shot(p, n) }
await p.mouse.move(420, 480); await p.keyboard.press('Digit2'); await p.keyboard.press('Digit8'); await p.keyboard.press('Digit7'); await p.waitForTimeout(1300); await shot(p, 'g1')
await p.keyboard.press('Digit5'); await p.keyboard.press('Digit3'); await p.keyboard.press('Digit4'); await p.waitForTimeout(500); await shot(p, 'g2')
await p.keyboard.press('t'); await p.waitForTimeout(500); await p.mouse.move(640, 250); await shot(p, '5-tree'); await p.keyboard.press('Escape')
await p.keyboard.press('f'); await p.waitForTimeout(400); await shot(p, '6-finds'); await p.keyboard.press('Escape')
await p.evaluate(() => { const g = (window as any).game, sim = g.session.sim; sim.s.grid = sim.s.grid.map((c: any[]) => c.slice(0, 1)); sim.s.cleared = sim.s.total - sim.s.grid.length; sim.s.tension = 45 })
await p.waitForTimeout(700); await shot(p, '7-heave')
await p.evaluate(() => { (window as any).game.session.sim.s.tension = 101 }); await p.waitForTimeout(500); await shot(p, '8-ruck')
const m = await open(390, 844, url, true)
await shot(m, 'm1')
console.log(errs.length ? [...new Set(errs)].join('\n') : 'no errors')
await b.close()
