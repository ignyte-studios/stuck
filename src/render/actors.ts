import { Container, Graphics, Text } from 'pixi.js'
import { mix } from './art'

const INK = 0x14252b

export interface Hull { view: Container; bow: { x: number; y: number }; captain: Container; deck: number }
const PAINT = 0x1f6b5c, RED = 0xb5402c, WHITE = 0xf2efe6
const CARGO = [0xd8573a, 0x2f9c95, 0xe9a92f, 0x3f6fb0, 0xc9cfd2, 0x7a9a3d, 0xb84a78]
const stencil = (text: string, size: number) => new Text({ text, style: { fontFamily: 'Saira Stencil One', fontSize: size, fill: 0xf7f3e8 }, resolution: 2 })

function captain(): Container {
  const cap = new Container()
  cap.addChild(new Graphics().roundRect(-7, -22, 14, 22, 4).fill(0x22384f).circle(0, -29, 7).fill(0xf0c39a).rect(-8, -37, 16, 5).fill(0xffffff).rect(-11, -33, 13, 2.5).fill(INK).roundRect(-7, -27, 14, 5, 2).fill(0xe9e4d8))
  return cap
}
function boxes(g: Graphics, from: number, to: number, H: number, rnd: () => number, cold = false) {
  for (let x = from; x < to; x += 82) {
    const n = 2 + Math.floor(rnd() * 4)
    for (let i = 0; i < n; i++) {
      const c = cold && rnd() < 0.7 ? 0xe8f1f5 : CARGO[Math.floor(rnd() * CARGO.length)]!, y = -H - 30 * (i + 1)
      g.rect(x, y, 79, 28).fill(c)
      for (let r = 6; r < 76; r += 8) g.rect(x + r, y + 3, 2, 22).fill({ color: 0x000000, alpha: 0.16 })
      g.rect(x, y, 79, 3).fill({ color: 0xffffff, alpha: 0.2 })
      if (cold && rnd() < 0.5) for (let k = 0; k < 5; k++) g.moveTo(x + 8 + k * 14, y + 28).lineTo(x + 11 + k * 14, y + 40 + rnd() * 12).lineTo(x + 15 + k * 14, y + 28).fill(0xc4e7f5)
    }
  }
}
function bridge(g: Graphics, x: number, H: number) {
  g.rect(x, -H - 190, 170, 190).fill(WHITE).rect(x - 20, -H - 214, 210, 34).fill(WHITE)
  for (let i = 0; i < 7; i++) g.rect(x - 10 + i * 28, -H - 206, 22, 14).fill(0x274b59)
  for (let f = 0; f < 3; f++) for (let i = 0; i < 4; i++) g.rect(x + 16 + i * 38, -H - 160 + f * 48, 20, 16).fill(0x274b59)
}
function plating(g: Graphics, from: number, to: number, H: number, rnd: () => number) {
  for (let x = from; x < to; x += 120) g.rect(x, -H + 6, 2, H - 112).fill({ color: 0, alpha: 0.13 })
  for (let y = -H + 60; y < -120; y += 58) g.rect(from, y, to - from, 2).fill({ color: 0, alpha: 0.13 })
  // rust, because of course
  for (let i = 0; i < (to - from) / 150; i++) g.rect(from + rnd() * (to - from), -H + 10 + rnd() * (H - 190), 3 + rnd() * 4, 20 + rnd() * 50).fill({ color: 0xa8552a, alpha: 0.35 })
}
function rail(g: Graphics, from: number, to: number, H: number) {
  for (let x = from; x < to; x += 26) g.rect(x, -H - 14, 2, 14).fill(WHITE)
  g.rect(from, -H - 15, to - from, 2.5).rect(from, -H - 2, to - from, 5).fill(WHITE)
}

/** One part of the ship, seen from the side. Origin: ground level where the digging happens. */
export function buildHull(zone: number, name: string, H: number, home: string): Hull {
  const view = new Container(), g = new Graphics(), low = new Graphics(), plate = new Graphics(), top = new Graphics()
  let k = zone * 77 + 13
  const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 4; i++) rnd()
  const cap = captain()
  let bow = { x: 60, y: -H + 50 }
  if (zone === 0) {
    const L = 3000
    boxes(g, 150, 1500, H, rnd)
    g.moveTo(-46, -H - 14).quadraticCurveTo(18, -H * 0.55, 30, -112).lineTo(30, -100).bezierCurveTo(-46, -104, -58, -18, 28, 0).lineTo(L, 0).lineTo(L, -H).lineTo(120, -H).quadraticCurveTo(30, -H, -46, -H - 14).closePath().fill(PAINT)
    low.moveTo(30, -100).bezierCurveTo(-46, -104, -58, -18, 28, 0).lineTo(L, 0).lineTo(L, -100).closePath().fill(RED).rect(30, -106, L - 30, 6).fill(WHITE).ellipse(-8, -62, 20, 12).fill({ color: 0xffffff, alpha: 0.14 })
    plating(plate, 170, L, H, rnd)
    plate.moveTo(-46, -H - 14).quadraticCurveTo(30, -H, 120, -H).stroke({ width: 5, color: WHITE })
    rail(plate, 120, L, H)
    plate.circle(74, -H + 60, 11).fill(INK).rect(71, -H + 60, 6, 34).fill(0x5c6468).moveTo(56, -H + 88).quadraticCurveTo(74, -H + 118, 92, -H + 88).stroke({ width: 6, color: 0x5c6468 })
    bow = { x: 74, y: -H + 60 }
    view.addChild(g, low, plate)
    const t = stencil(name, 84); t.position.set(132, -H + 30); view.addChild(t)
    const u = stencil('THIS WAY UP', 16); u.alpha = 0.7; u.rotation = 0.05; u.position.set(136, -H + 122); view.addChild(u)
    cap.position.set(4, -H - 8)
  } else {
    // the middle runs past both edges of the screen, the stern ends in open water
    const from = -1500, to = zone === 4 ? 470 : 3600
    boxes(g, from, zone === 4 ? 40 : to, H, rnd, zone === 1)
    if (zone === 4) bridge(g, 210, H)
    if (zone === 3) for (let x = 200; x < to; x += 900) { g.moveTo(x, -H).lineTo(x + 14, -H - 230).lineTo(x + 120, -H - 230).lineTo(x + 134, -H).fill(0xd8573a).rect(x + 10, -H - 190, 114, 34).fill(WHITE).rect(x + 14, -H - 240, 106, 14).fill(INK) }
    if (zone === 2) for (let x = 60; x < to; x += 1000) { g.rect(x, -H - 330, 22, 330).fill(0xe9a92f).moveTo(x + 11, -H - 322).lineTo(x + 300, -H - 250).stroke({ width: 12, color: 0xe9a92f }).moveTo(x + 296, -H - 250).lineTo(x + 296, -H - 130).stroke({ width: 3, color: INK }).roundRect(x - 14, -H - 200, 50, 40, 4).fill(WHITE) }
    if (zone === 4) g.moveTo(from, -H).lineTo(to, -H).lineTo(to - 16, -150).quadraticCurveTo(to - 40, -96, to - 190, -92).lineTo(210, -60).lineTo(150, 0).lineTo(from, 0).closePath().fill(PAINT)
    else g.rect(from, -H, to - from, H).fill(PAINT)
    if (zone === 4) low.moveTo(from, -100).lineTo(to - 110, -100).quadraticCurveTo(to - 150, -92, to - 190, -92).lineTo(210, -60).lineTo(150, 0).lineTo(from, 0).closePath().fill(RED).rect(from, -106, to - from - 60, 6).fill(WHITE)
    else low.rect(from, -100, to - from, 100).fill(RED).rect(from, -106, to - from, 6).fill(WHITE)
    plating(plate, from, to - (zone === 4 ? 60 : 0), H, rnd)
    rail(plate, from, to, H)
    if (zone === 1) for (let x = from; x < to; x += 46) if (rnd() < 0.55) { const l = 24 + rnd() * 90; top.moveTo(x, -H).lineTo(x + 9, -H + l).lineTo(x + 18, -H).fill({ color: 0xc4e7f5, alpha: 0.9 }) }
    if (zone === 2) for (let x = from; x < to; x += 70) if (rnd() < 0.7) {
      const l = 60 + rnd() * (H - 150), sw = 20 - rnd() * 40
      top.moveTo(x, -H - 4).bezierCurveTo(x + sw, -H + l * 0.3, x - sw, -H + l * 0.6, x + sw * 0.4, -H + l).stroke({ width: 5, color: 0x3c8a45 })
      for (let i = 1; i < l / 24; i++) top.ellipse(x + Math.sin(i * 1.4) * 9, -H + i * 24, 9, 5).fill(i % 2 ? 0x4fa14a : 0x6fbf5a)
    }
    if (zone === 3) for (let x = from; x < to; x += 58) { if (rnd() < 0.5) { const l = 30 + rnd() * 120, w = 10 + rnd() * 9; top.roundRect(x, -H - 4, w, l, w / 2).circle(x + w / 2, -H + l - 6, w * 0.72).fill(0xf7c843) } }
    if (zone >= 2) for (let x = from + 60; x < to - 90; x += 110) { plate.circle(x, -H + 96, 17).fill(WHITE).circle(x, -H + 96, 12.5).fill(zone === 3 ? 0xffb347 : 0x274b59); if (rnd() < 0.16) plate.circle(x, -H + 99, 7).fill(0xf0c39a).circle(x - 2.5, -H + 98, 1.2).circle(x + 2.5, -H + 98, 1.2).fill(INK) }
    bow = zone === 4 ? { x: 420, y: -H + 44 } : { x: 60, y: -H + 44 }
    plate.circle(bow.x, bow.y, 11).fill(INK)
    view.addChild(g, low, plate)
    if (zone === 1) for (let x = -1300; x < to; x += 1700) { const t = stencil(name, 178); t.position.set(x, -H + 46); view.addChild(t) }
    if (zone === 4) {
      const t = stencil(name, 46), u = stencil(home, 20)
      t.position.set(70, -H + 126); u.position.set(72, -H + 178); view.addChild(t, u)
      const prop = new Graphics()
      for (let i = 0; i < 5; i++) { const a = i * 1.2566; prop.moveTo(0, 0).bezierCurveTo(Math.cos(a) * 30, Math.sin(a) * 60, Math.cos(a + 0.5) * 70, Math.sin(a + 0.5) * 62, Math.cos(a + 0.75) * 24, Math.sin(a + 0.75) * 30).fill(0xe0a92f) }
      prop.circle(0, 0, 11).fill(0xb87a10); prop.scale.set(0.62, 1); prop.position.set(250, -44); prop.label = 'prop'
      const rud = new Graphics().moveTo(300, -96).lineTo(356, -96).lineTo(350, -4).lineTo(306, -4).closePath().fill(0x8f3222)
      view.addChild(rud, prop)
    }
    view.addChild(top)
    cap.position.set(30, -H - 8)
  }
  view.addChild(cap)
  return { view, bow, captain: cap, deck: -H - 8 }
}

/** The digger. Its arm is a telescope that reaches as far as the joke needs. */
export class Digger {
  view = new Container()
  body = new Container()
  private arm = new Graphics()
  private bucket = new Container()
  private hat = new Graphics()
  light: Graphics
  label: Text
  swing = 0
  x = 0
  tx = 0; ty = -30
  constructor(readonly color: number, name: string, role: number) {
    const dark = mix(color, 0x000000, 0.3)
    const b = new Graphics()
    b.roundRect(-25, -11, 50, 11, 5.5).fill(INK)
    for (let i = -18; i <= 18; i += 9) b.circle(i, -5.5, 3).fill(0x5c6468)
    b.roundRect(-24, -26, 40, 15, 3).fill(color).rect(-24, -14, 40, 3).fill(dark)
    b.roundRect(-4, -43, 21, 20, 3).fill(color).roundRect(1, -40, 14, 11, 2).fill(0xcdeef2)
    b.circle(8, -33, 4).fill(0xf0c39a)
    b.rect(-20, -34, 4, 9).fill(INK)
    this.body.addChild(b, this.hat)
    const k = new Graphics().moveTo(-9, -8).lineTo(9, -8).lineTo(11, 3).lineTo(6, 9).lineTo(3, 4).lineTo(0, 9).lineTo(-3, 4).lineTo(-6, 9).lineTo(-9, 4).closePath().fill(0x4d565a).rect(-9, -8, 18, 4).fill(color)
    this.bucket.addChild(k)
    this.light = new Graphics().moveTo(16, -33).lineTo(330, -150).lineTo(330, 20).closePath().fill({ color: 0xfff0b0, alpha: 0.16 })
    this.light.blendMode = 'add'
    this.label = new Text({ text: name, style: { fontFamily: 'Saira Semi Condensed', fontSize: 14, fontWeight: '700', fill: 0xffffff, stroke: { color: INK, width: 4 } }, resolution: 2 })
    this.label.anchor.set(0.5, 1); this.label.position.set(0, -60)
    this.setRole(role)
    this.view.addChild(this.light, this.body, this.arm, this.bucket, this.label)
  }
  private role = -1
  setRole(r: number) {
    if (r === this.role) return
    this.role = r
    const h = this.hat.clear()
    if (r === 0) h.moveTo(2, -36).arc(8, -36, 6, Math.PI, 0).fill(0xff8a1f).rect(1, -37, 14, 2).fill(0xff8a1f)
    else if (r === 1) h.moveTo(2, -36).arc(8, -36, 6, Math.PI, 0).fill(0xd8302a).rect(7, -47, 2, 6).fill(INK).circle(8, -48, 2.4).fill(0xffd23e)
    else if (r === 2) h.ellipse(8, -36, 11, 2.4).fill(0x8a5a2c).roundRect(3, -44, 10, 8, 3).fill(0x8a5a2c)
    else h.rect(1, -42, 14, 6).fill(0xffffff).rect(1, -37, 16, 2).fill(INK)
  }
  update(dt: number, gx: number, tx: number, ty: number, dig: boolean, t: number, night: number) {
    const e = 1 - Math.exp(-dt * 14)
    const moving = Math.abs(gx - this.x)
    this.x += (gx - this.x) * (1 - Math.exp(-dt * 3))
    this.tx += (tx - this.tx) * e; this.ty += (ty - this.ty) * e
    this.view.x = this.x
    this.swing = Math.max(0, this.swing - dt * 5)
    this.body.y = dig ? Math.sin(t * 42) * 0.7 : moving > 3 ? Math.sin(t * 24) * 0.9 : Math.sin(t * 4) * 0.3
    const lx = this.tx - this.x, ly = this.ty
    const sx = 8, sy = -24
    const d = Math.hypot(lx - sx, ly - sy)
    // elbow above the straight line; long reaches flatten out
    const lift = Math.min(70, 24 + d * 0.22)
    const ex = sx + (lx - sx) * 0.5, ey = Math.min(sy, ly) - lift
    const a = this.arm.clear()
    const dark = mix(this.color, 0, 0.3)
    a.moveTo(sx, sy).lineTo(ex, ey).stroke({ width: 9, color: dark, cap: 'round' }).moveTo(sx, sy).lineTo(ex, ey).stroke({ width: 6, color: this.color, cap: 'round' })
    a.moveTo(ex, ey).lineTo(lx, ly).stroke({ width: 7, color: dark, cap: 'round' }).moveTo(ex, ey).lineTo(lx, ly).stroke({ width: 4, color: this.color, cap: 'round' })
    if (d > 190) for (let i = 1; i < 4; i++) a.circle(ex + ((lx - ex) * i) / 4, ey + ((ly - ey) * i) / 4, 4).fill(0xc9cfd2)
    a.circle(ex, ey, 5.5).fill(INK).circle(ex, ey, 2.5).fill(0xc9cfd2)
    this.bucket.position.set(lx, ly)
    this.bucket.rotation = -0.5 + this.swing * 1.5
    this.light.alpha = night
  }
}

export type Kind = 'intern' | 'beaver' | 'doris' | 'mole'
export function critter(kind: Kind): Container {
  const c = new Container(), g = new Graphics()
  if (kind === 'intern') g.roundRect(-4, -13, 8, 10, 2).fill(0xf4f4ee).rect(-0.8, -12, 1.6, 7).fill(0xd8302a).rect(-4, -3, 3, 4).rect(1, -3, 3, 4).fill(0x2f3f4f).circle(0, -17, 4.2).fill(0xe8b48a).rect(-4, -21.5, 8, 3).fill(0x5a3a1c).moveTo(5, -8).lineTo(12, -4).stroke({ width: 1.6, color: 0xc9cfd2 }).ellipse(13, -3, 3, 2).fill(0xe6ebed)
  else if (kind === 'beaver') g.ellipse(-9, -2, 6, 2.6).fill(0x4a2f1c).ellipse(0, -5, 8, 6).fill(0x8a5a34).circle(7, -9, 4.6).fill(0x9a6a40).circle(5, -13, 1.6).fill(0x8a5a34).circle(8.5, -10, 0.9).fill(INK).rect(9.4, -7.2, 2.2, 3).fill(0xffffff)
  else if (kind === 'mole') g.ellipse(0, -8, 9, 9).fill(0x3f3944).circle(7, -10, 3.4).fill(0xf0a5b0).circle(2, -12, 1).fill(0xffffff).ellipse(-5, -2, 4, 2).ellipse(6, -2, 4, 2).fill(0xf0a5b0).moveTo(-8, -14).arc(0, -14, 8, Math.PI, 0).fill(0xffc928).rect(-9, -15, 18, 2).fill(0xffc928).circle(4, -18, 2.4).fill(0xffffff)
  else g.roundRect(-6, -17, 12, 15, 3).fill(0xe5573a).rect(-6, -3, 4, 4).rect(2, -3, 4, 4).fill(INK).circle(0, -22, 5.4).fill(0xf0c39a).circle(0, -28, 3.4).fill(0xc9cfd2).ellipse(0, -25.6, 5.6, 2.6).fill(0xc9cfd2).rect(7, -9, 12, 9).fill(0x5a3a1c).rect(12, -16, 2, 7).fill(0xc9cfd2).rect(8.5, -17, 9, 2.4).fill(0xd8302a)
  c.addChild(g)
  return c
}
export function whale(): Container {
  const c = new Container()
  c.addChild(new Graphics().moveTo(-50, 0).bezierCurveTo(-50, -34, 10, -40, 40, -12).lineTo(62, -26).lineTo(58, -4).lineTo(64, 14).lineTo(40, 2).bezierCurveTo(10, 22, -50, 22, -50, 0).fill(0x35637f).moveTo(-48, 4).bezierCurveTo(-30, 18, 10, 18, 30, 6).bezierCurveTo(0, 8, -30, 8, -48, 4).fill(0xdfe9ec).circle(-32, -6, 2.6).fill(INK).roundRect(-26, -36, 18, 9, 3).fill(0xd8302a).rect(-29, -28, 24, 2.6).fill(0xd8302a))
  return c
}

export function baby(): Container {
  const c = new Container()
  c.addChild(new Graphics().ellipse(0, -46, 46, 46).fill(0x8fd0e8).ellipse(-36, -8, 26, 15).ellipse(34, -8, 26, 15).fill(0xf3c6a2).circle(0, -122, 48).fill(0xf3c6a2).circle(-20, -122, 5).circle(12, -122, 5).fill(INK).circle(-31, -108, 9).circle(22, -108, 9).fill({ color: 0xe5573a, alpha: 0.3 }).ellipse(-5, -101, 9, 6).fill(0x9a3a35).moveTo(4, -168).quadraticCurveTo(-14, -190, 6, -184).stroke({ width: 5, color: 0xb87a33 }).moveTo(-34, -66).lineTo(-78, -84).stroke({ width: 19, color: 0xf3c6a2, cap: 'round' }).moveTo(-80, -112).lineTo(-80, -70).stroke({ width: 6, color: 0xd8302a }).roundRect(-96, -140, 32, 32, 7).fill(0xd8302a))
  return c
}

/** Things that show up while a gadget is used. */
export function prop(id: string): Container {
  const c = new Container(), g = new Graphics()
  if (id === 'magnet') g.moveTo(-80, 40).lineTo(-80, -20).arc(0, -20, 80, Math.PI, 0).lineTo(80, 40).lineTo(36, 40).lineTo(36, -20).arc(0, -20, 36, 0, Math.PI, true).lineTo(-36, 40).closePath().fill(0xd8302a).rect(-80, 14, 44, 28).rect(36, 14, 44, 28).fill(0xe9eef0)
  else if (id === 'dryer') g.roundRect(-70, -40, 130, 72, 34).fill(0xc58cff).rect(48, -30, 34, 52).fill(0x5a4a86).roundRect(-50, 20, 34, 92, 12).fill(0x9a6ad8).circle(-34, -4, 18).fill(0x5a4a86).rect(-40, 40, 14, 20).fill(0xffc928)
  else if (id === 'button') g.roundRect(-70, -10, 140, 40, 8).fill(0xffc928).ellipse(0, -14, 50, 26).fill(0x8f1d18).ellipse(0, -26, 50, 26).fill(0xe5342a).ellipse(-12, -34, 20, 7).fill({ color: 0xffffff, alpha: 0.4 })
  else if (id === 'fries') { for (let i = 0; i < 7; i++) g.rect(-20 + i * 6, -46 - (i * 5) % 14, 5, 34).fill(i % 2 ? 0xffd23e : 0xf2b010); g.moveTo(-24, -24).lineTo(24, -24).lineTo(18, 14).lineTo(-18, 14).closePath().fill(0xd8302a) }
  else if (id === 'ball') g.circle(0, 0, 34).fill(0x3a4247).circle(-10, -11, 9).fill({ color: 0xffffff, alpha: 0.25 }).rect(-7, -44, 14, 14).fill(0x5c6468)
  else if (id === 'drill') { g.roundRect(-20, -150, 40, 66, 5).fill(0xe5573a).rect(-24, -96, 48, 14).fill(0x5c6468).moveTo(-20, -82).lineTo(20, -82).lineTo(0, 6).closePath().fill(0xc9cfd2); for (let i = 0; i < 4; i++) g.moveTo(-17 + i * 4, -70 + i * 18).lineTo(15 - i * 4, -62 + i * 18).stroke({ width: 5, color: 0x7f8d94 }) }
  else if (id === 'gull') g.ellipse(0, 0, 11, 5).fill(0xffffff).circle(10, -3, 4).fill(0xffffff).moveTo(13, -4).lineTo(20, -2).lineTo(13, -1).fill(0xf2802a).moveTo(-4, -2).quadraticCurveTo(-12, -18, -24, -16).lineTo(2, 1).fill(0xdde4e8)
  c.addChild(g)
  return c
}

export function eventActor(k: 'duck' | 'coffee' | 'goose' | 'reporter'): Container {
  const c = new Container(), g = new Graphics()
  if (k === 'duck') {
    g.moveTo(-34, -52).arc(0, -52, 34, Math.PI, 0).closePath().fill(0xe5573a).moveTo(-12, -52).arc(0, -60, 25, 2.8, 0.34).fill(0xf7f3e8)
    g.moveTo(-32, -52).lineTo(-4, -8).moveTo(32, -52).lineTo(4, -8).stroke({ width: 1.4, color: INK })
    g.ellipse(0, 4, 19, 12).fill(0xffc928).circle(12, -10, 9.5).fill(0xffd84f).ellipse(23, -9, 6, 3).fill(0xf2802a).circle(14, -12, 1.8).fill(INK).ellipse(-5, 2, 9, 5).fill(0xf2b010)
  } else if (k === 'coffee') {
    g.roundRect(-34, -46, 56, 38, 5).fill(0x7b2f3e).roundRect(22, -34, 18, 26, 4).fill(0x7b2f3e).roundRect(26, -30, 11, 10, 2).fill(0xcdeef2)
    g.rect(-28, -38, 40, 16).fill(0xffe9b8).moveTo(-32, -46).lineTo(20, -46).lineTo(26, -56).lineTo(-38, -56).closePath().fill(0xf2efe6)
    for (let i = 0; i < 4; i++) g.rect(-36 + i * 16, -56, 8, 10).fill(0xe5573a)
    g.circle(-20, -6, 7).circle(24, -6, 7).fill(INK).circle(-20, -6, 3).circle(24, -6, 3).fill(0xc9cfd2)
    g.roundRect(-14, -35, 11, 11, 2).fill(0xffffff).arc(-2, -30, 3, -1.5, 1.5).stroke({ width: 2, color: 0xffffff })
  } else if (k === 'goose') {
    g.ellipse(0, -18, 20, 12).fill(0xffffff).moveTo(14, -22).quadraticCurveTo(26, -34, 20, -50).stroke({ width: 8, color: 0xffffff, cap: 'round' }).circle(21, -53, 6.5).fill(0xffffff)
    g.moveTo(26, -56).lineTo(37, -51).lineTo(26, -49).closePath().fill(0xf2802a).circle(22.5, -55, 1.6).fill(INK).moveTo(17, -59).lineTo(25, -57).stroke({ width: 1.8, color: INK })
    g.rect(-5, -7, 2.4, 9).rect(5, -7, 2.4, 9).fill(0xf2802a)
    g.circle(38, -40, 9).fill(0xb98a4a).rect(34, -51, 8, 4).fill(0x8a5a2c).rect(36.8, -45, 2.4, 10).fill(0xffd23e)
  } else {
    g.rect(-24, -34, 48, 3).fill(INK).ellipse(-22, -37, 15, 2.5).ellipse(22, -37, 15, 2.5).fill({ color: 0xffffff, alpha: 0.6 })
    g.roundRect(-14, -34, 28, 18, 5).fill(0xf2efe6).circle(0, -12, 8).fill(INK).circle(0, -12, 4.5).fill(0x49a0c5).circle(9, -29, 2).fill(0xd8302a)
  }
  c.addChild(g)
  return c
}
