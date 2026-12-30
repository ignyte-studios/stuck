import 'pixi.js/unsafe-eval'
import { Application, BitmapText, Container, Graphics, Rectangle, Sprite, Text } from 'pixi.js'
import { EXCUSES, GADGETS, MAT, SHIP_NAME, STAGES, ZONE_LEN } from '../sim/content'
import { zone, zoneOf, type Ev, type EventKind } from '../sim/sim'
import type { Session } from '../net/session'
import { fmt, type Lang } from '../sim/format'
import { Digger, baby, buildHull, critter, eventActor, prop, whale, type Hull } from './actors'
import { S, makeArt, mix, type Art } from './art'
import type { Sound } from './sound'

interface Block { sp: Sprite; id: number; x: number; y: number; vy: number; tx: number; ty: number; hp: number; hit: number; tint: number; wait: number }
interface Bit { sp: Sprite; vx: number; vy: number; life: number; max: number; g: number; spin: number; home: boolean; fade: boolean }
interface Float { t: BitmapText; life: number; vy: number }
export interface SceneOpts { lang: Lang; calm: boolean; hover: boolean; onCoins(): void }

const rand = (a: number, b: number) => a + Math.random() * (b - a)

export class Scene {
  app = new Application()
  private art!: Art
  private world = new Container()
  private sky = new Graphics()
  private stars = new Graphics()
  private orb = new Graphics()
  private bigMoon = new Graphics()
  private clouds: Graphics[] = []
  private far = new Graphics()
  private water = new Graphics()
  private jam = new Container()
  private hullBox = new Container()
  private rope = new Graphics()
  private bank = new Container()
  private ground = new Graphics()
  private crew = new Container()
  private fx = new Container()
  private night = new Graphics()
  private floats = new Container()
  private bubble = new Container()
  private bubbleText = new Text({ text: '', style: { fontFamily: 'Saira Semi Condensed', fontSize: 17, fontWeight: '600', fill: 0x14252b, wordWrap: true, wordWrapWidth: 230, lineHeight: 21 }, resolution: 2 })
  private bubbleBg = new Graphics()
  private blocks = new Map<number, Block>()
  private spare: Sprite[] = []
  private bits: Bit[] = []
  private spareBits: Sprite[] = []
  private labels: Float[] = []
  private diggers = new Map<string, Digger>()
  private hull: Hull | null = null
  private hullKey = ''
  private beams = new Graphics()
  private held = new Map<string, Container>()
  private props: { v: Container; t: number; dur: number; step(v: Container, k: number, dt: number): void }[] = []
  private babyV: Container | null = null
  /** gadget waiting for a place, set by the buttons on screen */
  aim: number | null = null
  private dims = { w: 26, h: 9 }
  private hullX = 0
  private pose = { x: 0, y: 0 }
  private hullV = 0
  private tipX = 0
  private actor: { view: Container; k: EventKind; id: number; x: number; y: number; hop: number } | null = null
  private critters: { view: Container; k: number; x: number; y: number; tx: number; ty: number; hop: number }[] = []
  private jumps: { v: Container; t: number; x: number; tx: number; ty: number }[] = []
  private cam = { x: 0, y: 0, k: 1 }
  private area = new Rectangle(0, 0, 100, 100)
  private shake = 0
  private t = 0
  private day = 0.12
  private pointer = { x: 0, y: 0, down: false, inside: false }
  private pending: { x: number; y: number; v: number; t: number } | null = null
  private bubbleT = 0
  private skyKey = ''
  private popped = 0
  /** scales sprite work down on slow devices */
  private load = 1

  constructor(private host: HTMLElement, private session: Session, private sound: Sound, public opts: SceneOpts) {}

  async init() {
    await Promise.all([document.fonts.load('40px "Saira Stencil One"'), document.fonts.load('700 20px "Saira Semi Condensed"')]).catch(() => 0)
    await this.app.init({ resizeTo: this.host, antialias: true, autoDensity: true, resolution: Math.min(2, devicePixelRatio || 1), backgroundColor: 0x6fc3d6, preference: 'webgl' })
    this.host.appendChild(this.app.canvas)
    this.art = makeArt()
    for (let i = 0; i < 5; i++) { const c = new Graphics(); for (let k = 0; k < 5; k++) c.circle(k * 26 + rand(-6, 6), rand(-10, 4), rand(16, 30)); c.fill({ color: 0xffffff, alpha: 0.75 }); c.x = rand(-400, 1600); c.y = rand(-640, -380); c.scale.set(rand(0.7, 1.5), rand(0.5, 0.9)); this.clouds.push(c) }
    this.bubble.addChild(this.bubbleBg, this.bubbleText)
    this.world.addChild(this.bigMoon, this.orb, ...this.clouds, this.far, this.jam, this.water, this.hullBox, this.rope, this.ground, this.bank, this.crew, this.fx, this.beams, this.night, this.floats, this.bubble)
    this.world.sortableChildren = false
    this.app.stage.addChild(this.sky, this.stars, this.world)
    this.input()
    this.newBank(false)
    this.app.ticker.add((k) => this.frame(Math.min(0.05, k.deltaMS / 1000)))
  }
  setSession(s: Session) { this.session = s; for (const d of this.diggers.values()) d.view.destroy({ children: true }); this.diggers.clear(); this.clearActor(); for (const v of this.held.values()) v.destroy({ children: true }); this.held.clear(); this.hullKey = ''; this.newBank(false) }
  setArea(x: number, y: number, w: number, h: number) { this.area = new Rectangle(x, y, w, h) }
  destroy() { this.off(); this.app.destroy(true, { children: true }) }

  // ───────── input ─────────
  private off = () => {}
  private input() {
    const c = this.app.canvas
    c.style.touchAction = 'none'
    const at = (e: PointerEvent) => { const r = c.getBoundingClientRect(); this.pointer.x = e.clientX - r.left; this.pointer.y = e.clientY - r.top }
    const down = (e: PointerEvent) => {
      at(e); this.pointer.inside = true
      if (this.actor) {
        const w = this.toWorld()
        if (Math.hypot(w.x - this.actor.view.x, w.y - (this.actor.view.y - 24)) < 62) { this.session.act({ a: 'event', id: this.actor.id }); this.actor.hop = 1; return }
      }
      if (this.aim !== null) { this.fire(this.aim); this.aim = null; return }
      this.pointer.down = true
      try { c.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
    }
    const move = (e: PointerEvent) => { at(e); this.pointer.inside = true }
    const up = () => { this.pointer.down = false }
    const leave = () => { this.pointer.inside = false }
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerleave', leave)
    addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', up)
    this.off = () => { removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('blur', up) }
  }
  private toWorld() { return { x: (this.pointer.x - this.world.x) / this.world.scale.x, y: (this.pointer.y - this.world.y) / this.world.scale.y } }

  /** uses a gadget where the pointer is, or on the tallest spot if the pointer is elsewhere */
  fire(k: number) {
    const g = this.session.sim.s.grid, w = this.toWorld()
    let x = w.x / S, y = -w.y / S
    if (!this.pointer.inside || x < -2 || x > g.length + 2) { let best = 0; g.forEach((c, i) => { if (c.length > g[best]!.length) best = i }); x = best + 0.5; y = Math.max(1, (g[best]?.length ?? 2) * 0.6) }
    this.session.act({ a: 'gad', k, x: +x.toFixed(1), y: +Math.max(0.5, y).toFixed(1) })
  }

  // ───────── ship and bank ─────────
  private newBank(animate: boolean) {
    const s = this.session.sim.s, z = zoneOf(s.stage), key = z + this.opts.lang
    const w = s.grid.length, h = Math.max(...s.grid.map((c) => c.length), 6)
    this.dims = { w, h }
    const fresh = animate && s.stage % STAGES === 0 && s.stage > 0
    if (key !== this.hullKey || fresh) {
      this.hullKey = key
      this.hull?.view.destroy({ children: true })
      this.hull = buildHull(z, SHIP_NAME, 350, this.opts.lang === 'de' ? 'HEIMATHAFEN: KEINE AHNUNG' : 'HOME PORT: NO IDEA')
      this.hullBox.removeChildren(); this.hullBox.addChild(this.hull.view)
      this.hullX = fresh ? 1700 : 0; this.hullV = 0
      this.paint()
    }
    this.tipX = w * S * 0.36
    for (const b of this.blocks.values()) this.free(b)
    this.blocks.clear()
    this.syncBlocks(animate, fresh ? 3 : 0.1)
    this.bubbleT = 0
    this.say(EXCUSES[s.excuse % EXCUSES.length]!, animate ? 1.4 : 0.8, 7)
  }
  /** the ship creeps forward a little with every heave */
  private hullPose() {
    const s = this.session.sim.s, z = zoneOf(s.stage), p = (s.stage % ZONE_LEN) / ZONE_LEN
    if (z === 0) return { x: this.tipX, y: (1 - p) * 78, r: 0.045 * (1 - p) + 0.004 }
    if (z === 4) return { x: this.tipX + 60 - p * 240, y: (1 - p) * 34, r: 0 }
    return { x: this.tipX - p * 1100, y: (1 - p) * 26, r: 0 }
  }
  private free(b: Block) { b.sp.visible = false; this.spare.push(b.sp) }
  private syncBlocks(drop = false, delay = 0) {
    const g = this.session.sim.s.grid, seen = new Set<number>()
    for (let c = 0; c < g.length; c++) {
      const col = g[c]!
      for (let r = 0; r < col.length; r++) {
        const cell = col[r]!
        seen.add(cell.i)
        const tx = c * S + S / 2, ty = -(r * S + S / 2)
        let b = this.blocks.get(cell.i)
        if (!b) {
          const sp = this.spare.pop() ?? this.bank.addChild(new Sprite())
          sp.texture = this.art.tiles[cell.m]![cell.i % 3]!
          sp.anchor.set(0.5); sp.visible = true; sp.alpha = 1
          sp.setSize(S + 7)
          const depth = Math.min(1, (col.length - r) / 14)
          const tint = mix(0xffffff, 0x9a7a66, depth * 0.5 + (cell.i % 5) * 0.03)
          b = { sp, id: cell.i, x: tx, y: drop ? ty - 260 - Math.random() * 90 : ty, vy: 0, tx, ty, hp: cell.h / cell.x, hit: 0, tint, wait: drop ? delay + (g.length - c) * 0.009 + r * 0.022 + Math.random() * 0.06 : 0 }
          if (drop) sp.visible = false
          sp.tint = tint
          this.blocks.set(cell.i, b)
        }
        b.tx = tx; b.ty = ty
      }
    }
    for (const [id, b] of this.blocks) if (!seen.has(id)) { this.free(b); this.blocks.delete(id) }
  }

  // ───────── events from the simulation ─────────
  handle(evs: Ev[]) {
    let moved = false, booms = 0, breaks = 0
    const s = this.session.sim.s
    for (const e of evs) switch (e.t) {
      case 'bank': this.newBank(s.phase === 'arrive'); moved = false; break
      case 'hit': { const b = this.blocks.get(e.i); if (b) { if (e.h < b.hp) b.hit = 1; b.hp = e.h } break }
      case 'break': {
        moved = true; breaks++
        const b = this.blocks.get(e.i), x = b?.x ?? e.c * S, y = b?.y ?? -e.r * S
        const n = this.opts.calm ? 1 : breaks < 14 ? 4 : breaks < 40 ? 2 : 0
        for (let k = 0; k < n; k++) this.bit(x, y, MAT[e.m]!.color, rand(-110, 110), rand(-210, -40), rand(0.35, 0.8))
        if (breaks % 4 === 1) this.coin(x, y)
        if (e.by === this.session.me || e.by === 'fx') { const p = this.pending; if (p) { p.v += e.v; p.x += (x - p.x) * 0.2; p.y = Math.min(p.y, y) } else this.pending = { x, y, v: e.v, t: 0.22 } }
        break
      }
      case 'scoop': {
        const d = this.diggers.get(e.p); if (d) d.swing = 1
        if (e.p === this.session.me) { this.sound.scoop(e.crit); if (e.crit) { this.shake = Math.max(this.shake, 3); this.ring(e.x * S, -e.y * S, e.r * S, 0xffe27a, 0.25) } }
        break
      }
      case 'boom': {
        booms++
        const c = MAT[e.m]!.color, x = e.c * S + S / 2, y = -(e.r * S + S / 2)
        if (e.rad) this.ring(x, y, e.rad * S, c, 0.3)
        else if (booms < 12) for (let k = 0; k < (this.opts.calm ? 4 : 14); k++) this.bit(rand(0, s.grid.length * S), y, 0xd9c4ff, rand(-300, 300), rand(-30, 30), 0.4, 0)
        if (booms < 8 && !this.opts.calm) for (let k = 0; k < 6; k++) this.bit(x, y, mix(c, 0xffffff, 0.4), rand(-260, 260), rand(-300, 60), rand(0.3, 0.7))
        this.shake = Math.min(9, this.shake + 2.2)
        this.sound.boom(e.m)
        break
      }
      case 'quake': this.shake = Math.max(this.shake, 7); this.ring(e.x * S, -e.y * S, 7 * S, 0xffffff, 0.4); this.sound.quake(); break
      case 'mach': this.machine(e.k, e.c * S + S / 2, -(e.r * S)); break
      case 'pull': {
        const x = this.tipX - 30, y = -(this.hull?.bow.y ? -this.hull.bow.y : 200) + 40
        this.shake = Math.max(this.shake, e.q * 3)
        this.hullV -= e.q * 26
        this.sound.pull(e.q, e.sync)
        const lbl = [['Daneben', 'Missed'], ['Hau!', 'Heave!'], ['RUCK!', 'HO!']][e.q]!
        this.label(this.opts.lang === 'de' ? lbl[0]! : lbl[1]!, x - rand(0, 60), y, e.q === 2 ? 0xffe27a : 0xffffff, e.q === 2 ? 44 : 30)
        if (e.sync) this.label('SYNC ×1.5', x, y + 40, 0x7ff0dc, 30)
        break
      }
      case 'ruck': {
        const x0 = this.tipX
        this.sound.horn(e.boss || e.free); this.shake = e.boss ? 16 : 11; this.hullV = -420
        this.say(e.free ? ['Wir schwimmen! WIR SCHWIMMEN!', 'We are floating! WE ARE FLOATING!'] : ['Es hat sich bewegt! Ich habe es gespürt!', 'It moved! I felt it!'], 0, e.free ? 8 : 1.6)
        const n = this.opts.calm ? 16 : e.boss ? 100 : 46
        for (let k = 0; k < n; k++) this.bit(x0 + rand(-60, 300), rand(-320, -40), [0xffd23e, 0xe5573a, 0x49c5b6, 0xffffff][k % 4]!, rand(-320, 320), rand(-560, -120), rand(1, 2.2), 420)
        for (let k = 0; k < 22; k++) this.coin(x0 + rand(-80, 260), rand(-260, -30))
        this.label('+' + fmt(e.reward + e.toll, this.opts.lang), x0 + 60, -300, 0xffe27a, 54, 2.2)
        this.label(this.opts.lang === 'de' ? '2 Meter!' : '2 metres!', x0 + 60, -370, 0xffffff, 40, 2)
        break
      }
      case 'gad': this.gadget(GADGETS[e.k]!.id, e.x * S, -e.y * S); break
      case 'event': this.sound.ding(); break
      case 'goosehit': this.sound.honk(); break
      case 'reward': this.sound.jackpot(); if (this.actor) { for (let k = 0; k < 14; k++) this.coin(this.actor.view.x, this.actor.view.y - 20); if (e.coins) this.label('+' + fmt(e.coins, this.opts.lang), this.actor.view.x, this.actor.view.y - 60, 0xffe27a, 40, 1.8) } break
      case 'find': this.sound.find(); break
      case 'ach': this.sound.find(); break
      case 'buy': this.sound.buy(e.k === 'node'); break
    }
    if (moved) this.syncBlocks()
    if (breaks) this.sound.crumble(breaks)
  }
  private machine(k: number, x: number, y: number) {
    const soft = this.opts.calm, w = this.dims.w * S
    if (k === 0 || k === 3 || k === 4 || k === 5) {
      const list = this.critters.filter((c) => c.k === k), c = list[Math.floor(Math.random() * list.length)]
      if (c) { c.tx = x + (k === 4 ? -46 : 0); c.ty = y; c.hop = 1 }
      if (k === 4) { this.ring(x, y, 3.4 * S, 0xffa040, 0.35); this.shake = Math.max(this.shake, 4); this.sound.boom(4) }
    } else if (k === 6) { const v = whale(); this.fx.addChild(v); this.jumps.push({ v, t: 0, x: x + 330, tx: x - 20, ty: y }) }
    else if (k === 7) {
      const v = new Container(); v.addChild(new Graphics().circle(0, 0, 15).fill(0x7d7a82).circle(-4, -5, 5).fill(0xa5a2aa)); this.fx.addChild(v)
      this.props.push({ v, t: 0, dur: 0.6, step: (o, q) => { o.position.set(-330 + (x + 330) * q, -30 + y * q - Math.sin(q * Math.PI) * 330); o.rotation = q * 9; if (q >= 1) { this.ring(x, y, 3.4 * S, 0xc9cfd2, 0.3); this.shake = Math.max(this.shake, 4) } } })
    } else if (k === 8) { for (let i = 0; i < 12 && !soft; i++) this.bit(rand(0, w), y, 0xffc928, rand(100, 260), rand(-60, 0), 0.4, 200) }
    else if (k === 9 || k === 12) this.ring(x, y + 40, 4.2 * S, k === 9 ? 0xff8fb0 : 0x9a5cff, 0.45)
    else if (k === 10) { for (let i = 0; i < 16 && !soft; i++) this.bit(rand(0, w), rand(-240, -10), 0x9fe6ee, rand(-90, -30), rand(-60, 60), 0.9, 60) }
    else if (k === 11) this.ring(x, y, 1.6 * S, 0x7ff0dc, 0.25)
    else if (k === 1) for (let i = 0; i < 3 && !soft; i++) this.bit(x, y, zone(this.session.sim.s.stage).ground, rand(-150, 40), rand(-220, -90), 0.5)
    else for (let i = 0; i < 5 && !soft; i++) this.bit(x + rand(-5, 5), y, k === 2 ? 0xffffff : 0x9fe6ee, rand(-20, 20), rand(-420, -240), 0.4, 0)
  }
  private gadget(id: string, x: number, y: number) {
    const w = this.dims.w * S, mid = w / 2
    this.sound.gadget(id)
    if (id === 'dynamite') { this.ring(x, y, 5 * S, 0xffe27a, 0.4); this.shake = 11; for (let k = 0; k < 22; k++) this.bit(x, y, k % 2 ? 0xffb347 : 0x5c5650, rand(-380, 380), rand(-460, 40), rand(0.4, 0.9)) }
    const show = (dur: number, step: (v: Container, k: number, dt: number) => void) => { const v = prop(id); this.fx.addChild(v); this.props.push({ v, t: 0, dur, step }) }
    if (id === 'magnet') show(1.3, (v, k) => { v.position.set(mid, -this.dims.h * S - 60 - Math.abs(k - 0.4) * 500); v.scale.set(1.2 + Math.sin(k * 60) * 0.03); if (Math.random() < 0.5) this.ring(mid, v.y + 50, 70, 0xffffff, 0.25) })
    else if (id === 'dryer') { this.shake = 4; show(1.7, (v, k) => { v.position.set(-150, -this.dims.h * S * 0.7 - 60 + Math.sin(k * 50) * 3); v.scale.set(Math.min(1, k * 8, (1 - k) * 8) * 1.1); for (let i = 0; i < 3; i++) this.bit(-70, v.y + rand(-22, 22), i ? 0xffb347 : 0xffe9b8, rand(500, 1100), rand(-90, 90), 0.8, 0) }) }
    else if (id === 'button') { this.shake = 9; show(1.1, (v, k) => { v.position.set(mid, -this.dims.h * S - 70); v.scale.set(Math.min(1, k * 9, (1 - k) * 6) * 1.3, Math.min(1, k * 9, (1 - k) * 6) * (k > 0.25 && k < 0.45 ? 1 : 1.3)) }); this.label(this.opts.lang === 'de' ? 'KLICK' : 'CLICK', mid, -this.dims.h * S - 150, 0xffffff, 44, 1.1) }
    else if (id === 'fries') show(1, (v, k) => v.position.set(x, y - (1 - Math.min(1, k * 3)) * 200))
  }
  /** gadgets that stay on: hose, laser, drill, wrecking ball, gulls */
  private updateGadgets(dt: number) {
    const b = this.beams.clear(), seen = new Set<string>(), w = this.dims.w * S
    for (const p of this.session.peers()) for (const o of p.on) {
      const id = GADGETS[o.k]!.id, key = p.id + id, mine = p.id === this.session.me && this.pointer.inside
      const wp = this.toWorld(), x = mine && (id === 'hose' || id === 'laser') ? wp.x : o.x * S, y = mine && (id === 'hose' || id === 'laser') ? Math.min(0, wp.y) : -o.y * S
      seen.add(key)
      const hold = (make: string) => { let v = this.held.get(key); if (!v) { v = prop(make); this.held.set(key, v); this.fx.addChild(v) } return v }
      if (id === 'hose') {
        const d = this.diggers.get(p.id), x0 = (d?.x ?? -90) + 8, y0 = -44, mx = (x0 + x) / 2, my = Math.min(y0, y) - 90
        b.moveTo(x0, y0).quadraticCurveTo(mx, my, x, y).stroke({ width: 15 + Math.sin(this.t * 40) * 2, color: 0x8fdcf0, alpha: 0.75, cap: 'round' }).moveTo(x0, y0).quadraticCurveTo(mx, my, x, y).stroke({ width: 6, color: 0xffffff, alpha: 0.8, cap: 'round' })
        for (let i = 0; i < 3; i++) this.bit(x, y, 0xbfeff8, rand(-240, 240), rand(-280, 0), rand(0.2, 0.5))
      } else if (id === 'laser') {
        const j = Math.sin(this.t * 60) * 3
        b.rect(x - 21 - j, -1600, 42 + j * 2, 1600 + y).fill({ color: 0xff4a6b, alpha: 0.3 }).rect(x - 9, -1600, 18, 1600 + y).fill({ color: 0xff8fa5, alpha: 0.7 }).rect(x - 3.5, -1600, 7, 1600 + y).fill(0xffffff).circle(x, y, 32 + j * 2).fill({ color: 0xffd9e0, alpha: 0.6 })
        this.shake = Math.max(this.shake, 3)
        for (let i = 0; i < 2; i++) this.bit(x, y, 0xffc0cc, rand(-300, 300), rand(-360, -30), rand(0.2, 0.6))
      } else if (id === 'drill') { const v = hold('drill'); v.position.set(x + Math.sin(this.t * 70) * 2.5, -this.dims.h * S * (o.t / 2) + 4); this.shake = Math.max(this.shake, 3); this.bit(x, v.y, zone(this.session.sim.s.stage).ground, rand(-200, 200), rand(-300, -80), 0.5) }
      else if (id === 'ball') { const v = hold('ball'), k = 1 - o.t / 1.2; v.position.set((k * (w + 68)) - 34, y - Math.abs(k - 0.5) * 46); b.moveTo(v.x, v.y - 38).lineTo(w / 2, -1200).stroke({ width: 5, color: 0x3a4247 }); this.shake = Math.max(this.shake, 5) }
      else if (id === 'fries') for (let i = 0; i < 9; i++) {
        const gk = key + i; seen.add(gk)
        let v = this.held.get(gk); if (!v) { v = prop('gull'); v.position.set(x + rand(-500, 500), -700); this.held.set(gk, v); this.fx.addChild(v) }
        const tx = x + Math.sin(this.t * 2.1 + i * 1.9) * 140, ty = -this.dims.h * S * 0.5 - 60 + Math.cos(this.t * 3.4 + i * 2.7) * 80
        v.scale.set(tx > v.x ? 1.3 : -1.3, 1.3 + Math.sin(this.t * 24 + i) * 0.35)
        v.x += (tx - v.x) * dt * 5; v.y += (ty - v.y) * dt * 5
      }
    }
    for (const [k, v] of this.held) if (!seen.has(k)) { v.destroy({ children: true }); this.held.delete(k) }
    for (let i = this.props.length - 1; i >= 0; i--) { const o = this.props[i]!; o.t += dt; o.step(o.v, Math.min(1, o.t / o.dur), dt); if (o.t >= o.dur) { o.v.destroy({ children: true }); this.props.splice(i, 1) } }
  }

  // ───────── small effects ─────────
  private sprite(tex: Sprite['texture']) { const sp = this.spareBits.pop() ?? this.fx.addChild(new Sprite()); sp.texture = tex; sp.visible = true; sp.anchor.set(0.5); sp.alpha = 1; sp.rotation = 0; sp.blendMode = 'normal'; return sp }
  private bit(x: number, y: number, color: number, vx: number, vy: number, life: number, g = 620) {
    if (this.bits.length > 420 * this.load) return
    const sp = this.sprite(this.art.square); sp.tint = mix(color, 0x000000, Math.random() * 0.2); sp.position.set(x, y); sp.scale.set(rand(0.16, 0.42))
    this.bits.push({ sp, vx, vy, life, max: life, g, spin: rand(-9, 9), home: false, fade: true })
  }
  private coin(x: number, y: number) {
    if (this.bits.length > 460 * this.load) return
    const sp = this.sprite(this.art.coin); sp.tint = 0xffffff; sp.position.set(x, y); sp.scale.set(0.3)
    this.bits.push({ sp, vx: rand(-90, 90), vy: rand(-260, -120), life: rand(0.7, 1.05), max: 1, g: 500, spin: 0, home: true, fade: false })
  }
  private ring(x: number, y: number, rad: number, color: number, life: number) {
    const sp = this.sprite(this.art.ring); sp.tint = color; sp.position.set(x, y); sp.scale.set(0.02); sp.blendMode = 'add'
    this.bits.push({ sp, vx: rad / 28 / 4, vy: 0, life, max: life, g: -1, spin: 0, home: false, fade: true })
  }
  private label(text: string, x: number, y: number, color: number, size: number, life = 0.9) {
    if (this.labels.length > 22) return
    const t = new BitmapText({ text, style: { fontFamily: 'Saira Stencil One', fontSize: 48, fill: 0xffffff, stroke: { color: 0x14252b, width: 9 } } })
    t.tint = color; t.anchor.set(0.5); t.scale.set((size / 48) / Math.min(1.25, this.world.scale.x * 1.15)); t.position.set(x, y)
    this.floats.addChild(t)
    this.labels.push({ t, life, vy: -70 })
  }
  say(text: readonly [string, string], delay: number, hold: number) {
    this.bubbleText.text = this.opts.lang === 'de' ? text[0] : text[1]
    const w = this.bubbleText.width + 26, h = this.bubbleText.height + 18
    this.bubbleText.position.set(-w + 13, -h - 16)
    this.bubbleBg.clear().roundRect(-w, -h - 25, w, h, 10).fill(0xfffbf0).moveTo(-34, -27).lineTo(4, -4).lineTo(-14, -27).closePath().fill(0xfffbf0)
    this.bubbleT = -delay
    this.bubbleHold = hold
  }
  private bubbleHold = 6
  private clearActor() { this.actor?.view.destroy({ children: true }); this.actor = null }

  // ───────── backdrop ─────────
  private paint() {
    const s = this.session.sim.s, c = zone(s.stage)
    const W = 5200, X = -2000
    this.ground.clear().rect(X, 0, W, 900).fill(c.ground).rect(X, 0, W, 7).fill(mix(c.ground, 0xffffff, 0.35))
    let k = 5
    const r = () => ((k = (k * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 220; i++) this.ground.rect(X + r() * W, 16 + r() * 300, 6 + r() * 26, 3).fill({ color: r() > 0.5 ? 0xffffff : 0, alpha: 0.08 })
    const f = this.far.clear(), tone = mix(c.sky[1], c.ground, 0.45), th = zoneOf(s.stage)
    for (let i = 0; i < 26; i++) {
      const x = X + i * 200 + r() * 90, h = 30 + r() * 90, w = 170 + r() * 160
      if (th === 1 || th === 4) f.moveTo(x - w, -120).lineTo(x - w * 0.2, -120 - h).lineTo(x + w * 0.1, -120 - h * 0.7).lineTo(x + w, -120).fill(tone)
      else f.moveTo(x - w, -120).quadraticCurveTo(x, -140 - h * 1.6, x + w, -120).fill(tone)
      if (th === 2) for (let p = 0; p < 3; p++) { const px = x + p * 40, ph = 60 + r() * 40; f.rect(px, -120 - ph, 5, ph).fill(mix(tone, 0x2c5a34, 0.5)); for (let a = 0; a < 5; a++) f.ellipse(px + 3 + Math.cos(a * 1.25) * 15, -120 - ph + Math.sin(a * 1.25) * 6, 15, 5).fill(mix(tone, 0x2c7a44, 0.7)) }
      if (th === 0 && i % 5 === 2) f.moveTo(x - 90, -120).lineTo(x, -230).lineTo(x + 90, -120).fill(mix(tone, 0xa8703a, 0.3)).moveTo(x, -230).lineTo(x + 90, -120).lineTo(x + 20, -120).fill(mix(tone, 0x7a4a20, 0.4))
      if (th === 3 && i % 3 === 1) { f.rect(x - 13, -210, 26, 90).fill(mix(tone, 0x7a4a20, 0.5)); for (let a = 0; a < 4; a++) { const q = a * 1.57 + 0.5; f.moveTo(x, -205).lineTo(x + Math.cos(q) * 56, -205 + Math.sin(q) * 56).stroke({ width: 7, color: 0xfff3d8 }) } }
    }
    this.water.clear().rect(X, -122, W, 124).fill(c.water).rect(X, -122, W, 4).fill({ color: 0xffffff, alpha: 0.35 })
    for (let i = 0; i < 90; i++) this.water.rect(X + r() * W, -112 + r() * 100, 24 + r() * 60, 2.5).fill({ color: 0xffffff, alpha: 0.16 })
    this.night.clear().rect(X, -2600, W, 3600).fill(0x0a1838)
    this.skyKey = ''
  }
  private paintSky(n: number) {
    const s = this.session.sim.s, c = zone(s.stage), w = this.app.screen.width, h = this.app.screen.height
    const storm = s.buffs.storm > 0 ? 0.55 : 0
    const key = [w, h, Math.round(n * 24), zoneOf(s.stage), storm].join()
    if (key === this.skyKey) return
    this.skyKey = key
    const top = mix(mix(c.sky[0], 0x0b1a3c, n), 0xd59a4a, storm), low = mix(mix(c.sky[1], 0x3a3f78, n), 0xe8bd7a, storm)
    this.sky.clear()
    for (let i = 0; i < 24; i++) this.sky.rect(0, (h * i) / 24, w, h / 24 + 1).fill(mix(top, low, (i / 23) ** 0.8))
    this.stars.clear()
    let k = 11
    const r = () => ((k = (k * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 70; i++) this.stars.circle(r() * w, r() * h * 0.6, 0.6 + r() * 1.2).fill(0xffffff)
    this.stars.alpha = zoneOf(s.stage) === 4 ? 0.9 : Math.max(0, n * 1.4 - 0.4)
  }

  // ───────── frame ─────────
  private frame(dt: number) {
    if (!this.hull) return
    this.t += dt
    const ses = this.session, s = ses.sim.s
    this.load += ((this.app.ticker.FPS < 40 ? 0.35 : 1) - this.load) * dt
    this.handle(ses.events())

    // time of day: 5 minutes, two thirds of it light
    this.day = (this.day + dt / 300) % 1
    const night = Math.min(1, Math.max(0, (Math.sin((this.day - 0.25) * Math.PI * 2) - 0.35) * 2.2))
    this.paintSky(night)
    this.night.alpha = night * 0.38
    const a = this.day * Math.PI * 2 - 0.4
    this.orb.position.set(380 - Math.cos(a) * 640, -210 - Math.sin(a) * 420)
    if (this.orb.context.instructions.length === 0) this.orb.circle(0, 0, 40).fill(0xfff2bf)
    if (this.orb.y > -120) this.orb.visible = false; else this.orb.visible = true
    if (s.machines[10]! > 0) { if (!this.bigMoon.context.instructions.length) this.bigMoon.circle(0, 0, 120).fill(0xe9e6d8).circle(-36, -20, 22).circle(30, 34, 30).circle(46, -40, 14).fill(0xcfcab8).roundRect(-46, 66, 92, 22, 4).fill(0xffffff); this.bigMoon.visible = true; this.bigMoon.position.set(760 + Math.sin(this.t * 0.2) * 20, -590 + Math.sin(this.t * 0.7) * 10) } else this.bigMoon.visible = false
    for (const c of this.clouds) { c.x += dt * (s.buffs.storm > 0 ? 160 : 9); if (c.x > 1900) c.x = -700; c.visible = zoneOf(s.stage) !== 4; c.alpha = 1 - night * 0.6 }
    this.water.x = Math.sin(this.t * 0.6) * 14

    // camera
    const { w: cols, h: rows } = this.dims
    const vw = cols * S + 420, vh = Math.max(rows * S + 215, 430)
    const ar = this.area
    const k = Math.min(ar.width / vw, ar.height / vh, 1.9)
    const e = 1 - Math.exp(-dt * 2.2)
    const cx = ar.x + ar.width / 2 - (cols * S / 2 - 70) * k, cy = ar.y + ar.height * (ar.height > ar.width ? 0.72 : 0.83)
    if (this.cam.k === 1 && this.cam.x === 0) this.cam = { x: cx, y: cy, k }
    this.cam.k += (k - this.cam.k) * e; this.cam.x += (cx - this.cam.x) * e; this.cam.y += (cy - this.cam.y) * e
    this.shake = Math.max(0, this.shake - dt * 22)
    const q = this.opts.calm ? 0 : this.shake
    this.world.scale.set(this.cam.k)
    this.world.position.set(this.cam.x + rand(-q, q), this.cam.y + rand(-q, q) * 0.6)

    // own cursor
    const wp = this.toWorld()
    const me = ses.peers().find((p) => p.id === ses.me)
    const dig = s.phase === 'dig' && this.pointer.inside && (this.pointer.down || this.opts.hover)
    if (this.pointer.inside || this.pointer.down) ses.act({ a: 'cursor', x: +(wp.x / S).toFixed(2), y: +(-wp.y / S).toFixed(2), dig })
    else if (me?.dig) ses.act({ a: 'cursor', x: me.x, y: me.y, dig: false })

    // hull: a stiff spring keeps it wedged, a heave kicks it, the last heave lets it go
    if (s.phase === 'sail') { this.hullV -= dt * 260; this.hullX += this.hullV * dt; for (let i = 0; i < 2; i++) this.bit(this.tipX + rand(-300, 500), -16, 0xe8fbff, rand(60, 260), rand(-200, -50), 0.6) }
    else if (this.hullX > 60) { this.hullX = Math.max(0, this.hullX - dt * (260 + this.hullX * 1.6)); if (this.hullX <= 60) { this.hullV = -300; this.shake = 15; this.sound.crash() } }
    else { this.hullV += (-this.hullX * 90 - this.hullV * 7) * dt; this.hullX += this.hullV * dt }
    const ten = s.phase === 'dig' ? s.tension / 100 : 0, pose = this.hullPose(), hv = this.hull.view
    const slide = s.phase === 'sail' ? 1 : 1 - Math.exp(-dt * 5)
    this.pose.x += (pose.x - this.pose.x) * (this.pose.x ? slide : 1); this.pose.y += (pose.y - this.pose.y) * (this.pose.x ? slide : 1)
    hv.position.set(this.pose.x + this.hullX + (this.opts.calm ? 0 : Math.sin(this.t * 55) * ten * 1.8), this.pose.y + Math.sin(this.t * 0.9) * 1.5)
    hv.rotation = s.phase === 'sail' ? 0 : pose.r * (1 - ten * 0.3)
    const wheel = hv.getChildByLabel('prop'); if (wheel) wheel.rotation += dt * (s.phase === 'sail' ? 14 : 0.25 + ten * 5)
    // away from the bow the captain walks along the railing to stay above the dig
    const cap = this.hull.captain, busy = s.phase === 'sail' || s.phase === 'ruck'
    if (zoneOf(s.stage) > 0) cap.x = this.tipX - this.pose.x + 30 + Math.sin(this.t * 0.35) * 46
    cap.y = this.hull.deck - Math.abs(Math.sin(this.t * (busy ? 9 : 1.6))) * (busy ? 9 : 1.5)

    // blocks fall into place
    for (const b of this.blocks.values()) {
      if (b.wait > 0) { b.wait -= dt; if (b.wait > 0) continue; b.sp.visible = true }
      if (b.y < b.ty) { b.vy += dt * (zoneOf(s.stage) === 4 ? 420 : 1500); b.y = Math.min(b.ty, b.y + b.vy * dt); if (b.y === b.ty) b.vy = 0 } else { b.y = b.ty; b.vy = 0 }
      b.x += (b.tx - b.x) * Math.min(1, dt * 16)
      const sp = b.sp
      sp.position.set(b.x, b.y)
      if (b.hit > 0) { b.hit = Math.max(0, b.hit - dt * 6); sp.setSize((S + 7) * (1 - b.hit * 0.16)); sp.tint = b.hit > 0.55 ? 0xffffff : mix(0x8d5f4c, b.tint, 0.25 + 0.75 * b.hp) }
    }
    if (s.phase === 'sail' || s.phase === 'ruck') for (const b of this.blocks.values()) { b.ty += dt * 60; b.sp.alpha = Math.max(0, b.sp.alpha - dt * 1.1) }

    // queue on the horizon
    const zn = zoneOf(s.stage)
    this.jam.visible = zn === 0 || zn === 4
    const want = Math.min(40, Math.floor(s.queue))
    while (this.jam.children.length < want) { const g = new Graphics(), n = this.jam.children.length, c = [0x7b2f3e, 0x23507f, 0x1f6b5c, 0x8a4b1f][n % 4]!; g.moveTo(-22, -12).lineTo(22, -12).lineTo(20, 0).lineTo(-15, 0).fill(c).rect(-10, -19, 9, 7).fill(0xe9a92f).rect(0, -19, 9, 7).fill(0xd8573a).rect(12, -26, 7, 14).fill(0xf2efe6); g.x = zn === 4 ? 1500 + n * 30 : -900 - n * 30; this.jam.addChild(g) }
    this.jam.children.forEach((g, i) => { if (i >= want) { g.x -= dt * (500 + i * 8); if (g.x < -900) g.destroy() } else { const x = zn === 4 ? this.tipX + 460 + i * 44 : this.tipX - 90 - i * 46 - (i % 3) * 6; g.x += (x - g.x) * dt * 1.4; g.y = -120 + Math.sin(this.t * 1.3 + i) * 1.2 } })

    this.updateCrew(dt, night, wp, dig)
    this.updateActor(dt)
    this.updateGadgets(dt)

    // particles
    const tx = (this.area.x + 90 - this.world.x) / this.cam.k, ty = (this.area.y + 30 - this.world.y) / this.cam.k
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!
      b.life -= dt
      if (b.g === -1) { b.sp.scale.set(b.sp.scale.x + (b.vx - b.sp.scale.x) * Math.min(1, dt * 13)); b.sp.alpha = b.life / b.max }
      else if (b.home && b.life < 0.55) {
        const f = 1 - Math.exp(-dt * 9)
        b.sp.x += (tx - b.sp.x) * f; b.sp.y += (ty - b.sp.y) * f
        if (b.life <= 0) { this.opts.onCoins(); if (this.t - this.popped > 0.06) { this.popped = this.t; this.sound.coin() } }
      } else { b.vy += b.g * dt; b.sp.x += b.vx * dt; b.sp.y += b.vy * dt; b.sp.rotation += b.spin * dt; if (b.fade) b.sp.alpha = Math.min(1, (b.life / b.max) * 2); if (!b.home && b.sp.y > 4 && b.g > 0 && b.vy > 0) { b.vy *= -0.3; b.sp.y = 4 } }
      if (b.life <= 0) { b.sp.visible = false; this.spareBits.push(b.sp); this.bits[i] = this.bits[this.bits.length - 1]!; this.bits.pop() }
    }
    if (this.pending && (this.pending.t -= dt) <= 0) { const p = this.pending; this.label('+' + fmt(p.v, this.opts.lang), p.x, p.y - 22, 0xffe27a, 23, 0.8); this.pending = null }
    for (let i = this.labels.length - 1; i >= 0; i--) { const l = this.labels[i]!; l.life -= dt; l.t.y += l.vy * dt; l.vy *= 1 - dt * 2; l.t.alpha = Math.min(1, l.life * 3); if (l.life <= 0) { l.t.destroy(); this.labels.splice(i, 1) } }

    // speech bubble
    this.bubbleT += dt
    this.bubble.visible = this.bubbleT > 0 && this.bubbleT < this.bubbleHold
    if (this.bubble.visible) { this.bubble.position.set(hv.x + cap.x - 10, hv.y + cap.y - 34); this.bubble.scale.set(Math.min(1, this.bubbleT * 7) / Math.max(0.62, Math.min(1.2, this.cam.k))) }
  }

  private updateCrew(dt: number, night: number, wp: { x: number; y: number }, dig: boolean) {
    const ses = this.session, s = ses.sim.s, peers = ses.peers()
    for (const [id, d] of this.diggers) if (!peers.some((p) => p.id === id)) { d.view.destroy({ children: true }); this.diggers.delete(id) }
    let clear = 0
    while (clear < s.grid.length && !s.grid[clear]!.length) clear++
    this.rope.clear()
    const pull = s.phase === 'dig' && ses.sim.canPull
    peers.forEach((p, i) => {
      let d = this.diggers.get(p.id)
      if (!d) { d = new Digger(p.color, p.name, p.role); d.x = -500; this.diggers.set(p.id, d); this.crew.addChild(d.view) }
      d.setRole(p.role)
      d.label.visible = peers.length > 1
      const mine = p.id === ses.me
      const tx = mine && this.pointer.inside ? wp.x : p.x * S, ty = Math.min(-4, mine && this.pointer.inside ? wp.y : -p.y * S)
      const reach = s.phase === 'sail' ? -90 - i * 56 : Math.max(-70 - i * 56, Math.min(clear * S - 44 - i * 56, tx - 90 - i * 30))
      d.update(dt, reach, tx, ty, mine ? dig : p.dig, this.t + i, night)
      if (pull && this.hull) {
        const x1 = this.hull.view.x + this.hull.bow.x, y1 = this.hull.view.y + this.hull.bow.y, x0 = d.x - 20, y0 = -22, sag = (1 - s.tension / 100) * 90
        this.rope.moveTo(x0, y0).quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1).stroke({ width: 5, color: 0x5a3a1c }).moveTo(x0, y0).quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1).stroke({ width: 2.4, color: 0xd9b27a })
      }
    })
    // helpers: a few figures stand in for the real head count
    for (const [k, kind, cap] of [[0, 'intern', 5], [3, 'beaver', 5], [4, 'doris', 1], [5, 'mole', 4]] as const) {
      const n = Math.min(cap, Math.ceil(s.machines[k]! / 6)), have = this.critters.filter((c) => c.k === k)
      for (let i = have.length; i < n; i++) { const view = critter(kind); this.crew.addChild(view); this.critters.push({ view, k, x: -200, y: 0, tx: -60 - i * 14, ty: 0, hop: 0 }) }
      for (const c of have.slice(n)) { c.view.destroy({ children: true }); this.critters.splice(this.critters.indexOf(c), 1) }
    }
    if (s.machines[9]! > 0 && !this.babyV) { this.babyV = baby(); this.crew.addChild(this.babyV) }
    if (this.babyV) { this.babyV.visible = s.machines[9]! > 0; this.babyV.position.set(this.dims.w * S + 118, 26); this.babyV.scale.set(0.9 + Math.sin(this.t * 3) * 0.012) }
    for (const c of this.critters) {
      if (s.phase !== 'dig') { c.tx = -120 - (c.k * 20 + this.critters.indexOf(c) * 13); c.ty = 0 }
      const dx = c.tx - c.x
      c.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * (170 + Math.abs(dx) * 1.5))
      const col = Math.floor(c.x / S), top = s.phase === 'dig' ? -(s.grid[col]?.length ?? 0) * S : 0
      c.y += (top - c.y) * Math.min(1, dt * 12)
      c.hop = Math.max(0, c.hop - dt * 2.5)
      c.view.position.set(c.x, c.y - Math.abs(Math.sin(c.hop * 9)) * 7 - (Math.abs(dx) > 4 ? Math.abs(Math.sin(this.t * 13 + c.k)) * 4 : 0))
      c.view.scale.x = dx < -4 ? -1.15 : 1.15; c.view.scale.y = 1.15
    }
    for (let i = this.jumps.length - 1; i >= 0; i--) {
      const j = this.jumps[i]!; j.t += dt * 1.1
      j.v.position.set(j.x + (j.tx - j.x) * j.t, -60 - Math.sin(j.t * Math.PI) * 250 + j.t * j.t * (j.ty + 60)); j.v.rotation = -0.9 * Math.cos(j.t * Math.PI)
      if (j.t >= 1) { this.shake = Math.max(this.shake, 6); this.sound.splash(); for (let k = 0; k < 22; k++) this.bit(j.tx + rand(-70, 70), j.ty, 0xbff0f5, rand(-220, 220), rand(-380, -90), rand(0.5, 0.9)); j.v.destroy({ children: true }); this.jumps.splice(i, 1) }
    }
  }
  private updateActor(dt: number) {
    const e = this.session.sim.s.event
    if (!e || e.k === 'storm') { if (this.actor) this.clearActor(); return }
    if (!this.actor || this.actor.id !== e.id) {
      this.clearActor()
      const view = eventActor(e.k); this.fx.parent!.addChildAt(view, this.fx.parent!.getChildIndex(this.fx))
      const w = this.session.sim.s.grid.length * S
      this.actor = { view, k: e.k, id: e.id, hop: 0, x: e.k === 'duck' ? w * 0.3 : e.k === 'reporter' ? w + 100 : -260, y: e.k === 'duck' ? -520 : 0 }
      view.scale.set(1.25)
    }
    const a = this.actor, w = this.session.sim.s.grid.length * S
    a.hop = Math.max(0, a.hop - dt * 4)
    if (e.k === 'duck') { a.y += dt * 30; a.view.position.set(a.x + Math.sin(this.t * 1.1) * 70, a.y); a.view.rotation = Math.sin(this.t * 1.1 + 1.5) * 0.18 }
    else if (e.k === 'reporter') { a.x -= dt * w * 0.07; a.view.position.set(a.x, -330 + Math.sin(this.t * 2) * 26) }
    else if (e.k === 'coffee') { a.x += (-215 - a.x) * dt * 1.6; a.view.position.set(a.x, 26 + Math.sin(this.t * 20) * 0.6) }
    else { a.x += dt * (w + 420) / 13; a.view.position.set(a.x, 30 - Math.abs(Math.sin(this.t * 9)) * 6); a.view.rotation = Math.sin(this.t * 9) * 0.07 }
    a.view.scale.set(1.25 + a.hop * 0.3)
  }
}
