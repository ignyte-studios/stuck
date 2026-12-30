import { Texture } from 'pixi.js'
import { M, MAT } from '../sim/content'

export const S = 17
const R = 4 // texture pixels per world unit

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0')
export const mix = (a: number, b: number, t: number) => {
  const f = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t)
  return (f(16) << 16) | (f(8) << 8) | f(0)
}
function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): Texture {
  const c = document.createElement('canvas')
  c.width = w * R; c.height = h * R
  const g = c.getContext('2d')!
  g.scale(R, R)
  draw(g)
  return Texture.from(c)
}
/** small deterministic noise so every variant looks the same on every visit */
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

const P = S + 5 // tiles overlap their neighbours so the bank reads as one mass
function lump(g: CanvasRenderingContext2D, r: () => number, inset = 0) {
  const c = P / 2, n = 9
  g.beginPath()
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, d = (P / 2 - 0.6 - inset) * (0.93 + (i % n === 0 ? 0.04 : r() * 0.1))
    const k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.55
    const x = c + Math.cos(a) * d * k * 0.88, y = c + Math.sin(a) * d * k * 0.88
    i ? g.lineTo(x, y) : g.moveTo(x, y)
  }
  g.closePath()
}
function tile(m: number, v: number): Texture {
  const base = MAT[m]!.color, r = rng(m * 97 + v * 31 + 7)
  for (let i = 0; i < 5; i++) r()
  const dark = hex(mix(base, 0x3a1f10, 0.28)), light = hex(mix(base, 0xffffff, 0.45)), mid = hex(base)
  return canvas(P, P, (g) => {
    g.lineJoin = 'round'
    // fills the corner where four lumps meet, otherwise the hull shines through
    g.fillStyle = hex(mix(base, 0x3a1f10, 0.16)); g.beginPath(); g.roundRect(2, 2, P - 4, P - 4, 3); g.fill()
    if (m === M.chest) {
      g.fillStyle = '#7a4a1e'; g.fillRect(2.5, 4, P - 5, P - 6)
      g.fillStyle = '#b87a33'; g.fillRect(3.5, 5, P - 7, 5); g.fillRect(3.5, 11, P - 7, 7)
      g.fillStyle = '#f6d34b'; g.fillRect(9, 8.5, 4, 5); g.fillRect(2.5, 9.6, P - 5, 1.2)
      return
    }
    if (m === M.crystal || m === M.ice) {
      const pts: [number, number][] = m === M.ice ? [[2, 5], [9, 1.5], [20, 4], [20.5, 14], [14, 20.5], [3, 19]] : [[11, 0.5], [18, 8], [15, 21], [6, 21], [3, 9]]
      g.fillStyle = mid; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill()
      g.fillStyle = light; g.beginPath(); g.moveTo(...pts[0]!); g.lineTo(...pts[1]!); g.lineTo(11, 11); g.closePath(); g.fill()
      g.fillStyle = dark; g.globalAlpha = 0.35; g.beginPath(); g.moveTo(...pts[3]!); g.lineTo(...pts[4]!); g.lineTo(11, 11); g.closePath(); g.fill()
      return
    }
    lump(g, r); g.fillStyle = mid; g.fill()
    g.save(); g.clip()
    g.fillStyle = dark; g.globalAlpha = 0.28; g.fillRect(0, P - 6, P, 6)
    g.fillStyle = light; g.globalAlpha = 0.3; g.fillRect(0, 0, P, 5); g.globalAlpha = 1
    if (m === M.rock) {
      g.fillStyle = hex(mix(base, 0xffffff, 0.25)); g.beginPath(); g.moveTo(3, 8); g.lineTo(11, 2); g.lineTo(16, 8); g.lineTo(9, 13); g.fill()
      g.strokeStyle = dark; g.lineWidth = 1; g.beginPath(); g.moveTo(9, 13); g.lineTo(12, 20); g.stroke()
    } else if (m === M.vine) {
      g.fillStyle = '#8a5a3a'; g.fillRect(0, 0, P, P)
      g.strokeStyle = mid; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-1, 16); g.bezierCurveTo(6, 2, 14, 22, 23, 6); g.stroke()
      g.fillStyle = light; for (const [x, y] of [[6, 8], [15, 15], [17, 6]] as const) { g.beginPath(); g.ellipse(x, y, 3.2, 1.8, 0.7 * v, 0, 7); g.fill() }
    } else if (m === M.gas) {
      g.fillStyle = '#ffb347'; g.beginPath(); g.arc(11, 11, 6.5, 0, 7); g.fill()
      g.fillStyle = '#fff1b8'; g.beginPath(); g.arc(11, 12, 3.4, 0, 7); g.fill()
    } else if (m === M.bubble) {
      g.fillStyle = hex(0xe0a020); g.beginPath(); g.arc(11, 11, 7, 0, 7); g.fill()
      g.fillStyle = hex(0xfff3bd); g.beginPath(); g.arc(11.8, 12, 5.6, 0, 7); g.fill()
    } else if (m === M.find) {
      g.fillStyle = '#e9bd6c'; g.fillRect(0, 0, P, P)
      g.fillStyle = '#ff5f8f'; g.font = '900 17px sans-serif'; g.textAlign = 'center'; g.fillText('?', 11, 17)
    } else {
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? dark : light; g.globalAlpha = 0.35; const z = 0.6 + r() * 1.1; g.fillRect(r() * P, r() * P, z, z) }
      if (m === M.gouda && v) { g.globalAlpha = 0.55; g.fillStyle = hex(0xd99a1c); g.beginPath(); g.arc(4 + r() * 14, 5 + r() * 12, 2.2, 0, 7); g.fill() }
      if (m === M.dust && v === 1) { g.globalAlpha = 0.3; g.strokeStyle = dark; g.beginPath(); g.arc(11, 11, 4, 0, 7); g.stroke() }
    }
    g.restore()
  })
}

export interface Art { tiles: Texture[][]; dot: Texture; square: Texture; ring: Texture; glow: Texture; coin: Texture }
export function makeArt(): Art {
  return {
    tiles: MAT.map((_, m) => [0, 1, 2].map((v) => tile(m, v))),
    dot: canvas(8, 8, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(4, 4, 3.6, 0, 7); g.fill() }),
    square: canvas(6, 6, (g) => { g.fillStyle = '#fff'; g.fillRect(0.5, 1, 5, 4.4) }),
    ring: canvas(64, 64, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.stroke() }),
    glow: canvas(64, 64, (g) => { const f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64) }),
    coin: canvas(12, 12, (g) => { g.fillStyle = '#b87a10'; g.beginPath(); g.arc(6, 6, 5.6, 0, 7); g.fill(); g.fillStyle = '#ffd23e'; g.beginPath(); g.arc(6, 5.6, 4.7, 0, 7); g.fill(); g.fillStyle = '#fff3b0'; g.fillRect(5.2, 2.8, 1.7, 5.6) }),
  }
}
