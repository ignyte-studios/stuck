import type { Action, Ev, Player, State } from '../sim/sim'

/** What other players need to see of a player. */
export type Peer = Pick<Player, 'id' | 'name' | 'color' | 'role' | 'x' | 'y' | 'dig' | 'flow' | 'gcd' | 'on'>
export type ServerMsg =
  | { t: 'init'; you: string; state: State; peers: Peer[] }
  | { t: 'tick'; ev: Ev[]; s: Partial<State>; peers: Peer[] }
export type ClientMsg = Action[]

export const PALETTE = [0xffc21a, 0xff6b4a, 0x49c5b6, 0xc58cff]
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/
export const cleanName = (s: unknown) => (typeof s === 'string' ? s : '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e<>]/g, '').trim().slice(0, 16) || 'Bagger'
export const toPeer = (p: Player): Peer => ({ id: p.id, name: p.name, color: p.color, role: p.role, x: +p.x.toFixed(2), y: +p.y.toFixed(2), dig: p.dig, flow: Math.round(p.flow), gcd: p.gcd.map((v) => Math.round(v * 10) / 10), on: p.on.map((o) => ({ k: o.k, t: +o.t.toFixed(2), x: +o.x.toFixed(1), y: +o.y.toFixed(1) })) })

export const CLOSE = { full: 4001, missing: 4004, idle: 4008, replaced: 4009 } as const
