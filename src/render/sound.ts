/** Everything you hear is synthesised, there are no audio files. */
export class Sound {
  private ctx: AudioContext | null = null
  private out!: GainNode
  private noise!: AudioBuffer
  private last: Record<string, number> = {}
  private step = 0
  volume = 0.6

  /** browsers only allow sound after a click or key press */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return }
    try {
      this.ctx = new AudioContext()
      const comp = this.ctx.createDynamicsCompressor()
      this.out = this.ctx.createGain()
      this.out.gain.value = this.volume * 0.5
      this.out.connect(comp).connect(this.ctx.destination)
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate)
      const d = this.noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    } catch { this.ctx = null }
  }
  setVolume(v: number) { this.volume = v; if (this.ctx) this.out.gain.value = v * 0.5 }
  private ok(key: string, gap: number) {
    if (!this.ctx || this.volume === 0 || document.hidden) return false
    const t = this.ctx.currentTime
    if (t - (this.last[key] ?? -9) < gap) return false
    this.last[key] = t
    return true
  }
  private tone(f: number, len: number, vol: number, type: OscillatorType = 'sine', to = f, delay = 0) {
    const c = this.ctx!, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain()
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len)
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.02)
  }
  private hiss(f: number, len: number, vol: number, q = 1, to = f, delay = 0, type: BiquadFilterType = 'bandpass') {
    const c = this.ctx!, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain()
    s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + len)
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    s.connect(b).connect(g).connect(this.out); s.start(t, Math.random() * 0.5, len + 0.05)
  }
  scoop(crit: boolean) { if (this.ok('scoop', 0.07)) { this.hiss(900 + Math.random() * 500, 0.11, 0.35, 0.8, 320); if (crit) { this.tone(180, 0.16, 0.5, 'triangle', 60); this.tone(1320, 0.2, 0.12, 'triangle') } } }
  crumble(n: number) { if (this.ok('crumble', 0.05)) { this.tone(300 + Math.random() * 160, 0.07, Math.min(0.2, 0.05 + n * 0.012), 'triangle', 140); if (n > 8) this.hiss(400, 0.2, 0.2, 0.6, 160) } }
  coin() { if (this.ok('coin', 0.05)) { const s = [0, 2, 4, 7, 9][this.step++ % 5]!; const f = 880 * 2 ** (s / 12); this.tone(f, 0.12, 0.055, 'square', f * 1.01) } }
  boom(m: number) { if (this.ok('boom', 0.045)) { if (m === 7) { this.tone(1400 + Math.random() * 1500, 0.18, 0.12, 'triangle', 900); this.hiss(5200, 0.12, 0.12, 2) } else if (m === 11) this.tone(240 + Math.random() * 240, 0.1, 0.3, 'sine', 900) ; else if (m === 13) { const f = 700 + Math.random() * 500; this.tone(f, 0.6, 0.12); this.tone(f * 1.5, 0.7, 0.09, 'sine', f * 1.5, 0.05) } else { this.hiss(700, 0.4, 0.55, 0.5, 60, 0, 'lowpass'); this.tone(120, 0.3, 0.5, 'sine', 34) } } }
  quake() { if (this.ok('quake', 0.3)) { this.tone(70, 0.5, 0.6, 'sine', 28); this.hiss(200, 0.5, 0.5, 0.4, 60, 0, 'lowpass') } }
  splash() { if (this.ok('splash', 0.3)) this.hiss(2400, 0.7, 0.4, 0.4, 300) }
  crash() { if (this.ok('crash', 0.5)) { this.hiss(500, 0.9, 0.8, 0.3, 50, 0, 'lowpass'); this.tone(90, 0.7, 0.6, 'sawtooth', 30); this.tone(420, 0.8, 0.07, 'sawtooth', 190) } }
  pull(q: number, sync: boolean) {
    if (!this.ok('pull', 0.05)) return
    if (q === 0) return this.tone(160, 0.2, 0.25, 'square', 90)
    this.tone(110, 0.35, 0.4, 'sawtooth', 150)
    ;(q === 2 ? [523, 659, 784] : [440]).forEach((f, i) => this.tone(f, 0.25, 0.16, 'triangle', f, i * 0.04))
    if (sync) this.tone(1046, 0.4, 0.18, 'triangle', 1046, 0.14)
  }
  horn(boss: boolean) {
    if (!this.ok('horn', 1)) return
    const b = boss ? 55 : 82
    for (const [d, l] of [[0, 0.5], [0.65, 1.7]] as const) for (const m of [1, 1.5, 2.01]) this.tone(b * m, l, 0.3 / m, 'sawtooth', b * m * 0.985, d)
    ;[523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.5, 0.12, 'triangle', f, 0.7 + i * 0.09))
  }
  gadget(id: string) {
    if (!this.ok('gad', 0.05)) return
    if (id === 'dynamite') { this.hiss(900, 0.8, 0.9, 0.4, 40, 0, 'lowpass'); this.tone(140, 0.5, 0.7, 'sine', 28) }
    else if (id === 'hose') this.hiss(1800, 4.6, 0.22, 0.5, 1500)
    else if (id === 'magnet') { this.tone(70, 0.9, 0.4, 'sawtooth', 280); this.tone(1200, 0.3, 0.15, 'square', 500, 0.6) }
    else if (id === 'ball') { this.hiss(300, 1.1, 0.4, 0.8, 1400); this.tone(80, 0.5, 0.6, 'sine', 40, 0.5) }
    else if (id === 'drill') { this.tone(95, 1.9, 0.3, 'sawtooth', 210); this.hiss(1200, 1.9, 0.16, 2, 2600) }
    else if (id === 'dryer') { this.hiss(700, 1.6, 0.4, 0.7, 1100); this.tone(180, 1.6, 0.1, 'sawtooth', 220) }
    else if (id === 'fries') for (let i = 0; i < 9; i++) this.tone(1500 + Math.random() * 500, 0.16, 0.1, 'sawtooth', 900, i * 0.22 + Math.random() * 0.1)
    else if (id === 'laser') { this.tone(1600, 0.5, 0.2, 'sawtooth', 200); this.tone(130, 3.6, 0.25, 'sawtooth', 118, 0.3) }
    else { this.tone(200, 0.06, 0.6, 'square', 120); this.tone(660, 0.5, 0.2, 'square', 660, 0.15) }
  }
  ding() { if (this.ok('ding', 0.2)) { this.tone(988, 0.4, 0.16); this.tone(1318, 0.6, 0.16, 'sine', 1318, 0.12) } }
  honk() { if (this.ok('honk', 0.05)) { this.tone(330 + Math.random() * 60, 0.16, 0.3, 'sawtooth', 230) } }
  jackpot() { if (this.ok('jack', 0.2)) [659, 784, 988, 1318, 1568].forEach((f, i) => this.tone(f, 0.3, 0.13, 'triangle', f, i * 0.06)) }
  find() { if (this.ok('find', 0.3)) [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.45, 0.13, 'sine', f, i * 0.09)) }
  buy(node: boolean) { if (this.ok('buy', 0.05)) { this.tone(node ? 392 : 520, 0.12, 0.2, 'triangle', node ? 784 : 700); if (node) this.tone(1175, 0.35, 0.12, 'sine', 1175, 0.08) } }
}
