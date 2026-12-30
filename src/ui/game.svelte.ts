import type { T } from '../sim/content'
import { EXCUSES, FINDS, ACHS, GADGETS, QUEUE, QUEUE_STEP, STAGES, ZONE_LEN, ZONES } from '../sim/content'
import { fmt, type Lang } from '../sim/format'
import { LocalSession, RemoteSession, judge, store, type Profile, type Session, type Status } from '../net/session'
import { CODE_RE, cleanName } from '../net/protocol'
import { boats, isBoss, obstacle, zoneOf, type Ev, type Action } from '../sim/sim'
import { Scene } from '../render/scene'
import { Sound } from '../render/sound'

export type Panel = null | 'tree' | 'finds' | 'coop' | 'settings'
export interface Toast { id: number; title: string; text: string; icon?: string; tone: 'plain' | 'gold' | 'bad' }
interface Prefs { lang: Lang; volume: number; hover: boolean; calm: boolean; name: string; role: number; id: string; sites: string[] }

const PREFS = 'slightly-stuck/prefs'
function loadPrefs(): Prefs {
  let p: Partial<Prefs> = {}
  try { p = JSON.parse(store.get(PREFS) ?? '{}') ?? {} } catch { p = {} }
  return {
    lang: p.lang ?? (navigator.language.startsWith('de') ? 'de' : 'en'),
    volume: typeof p.volume === 'number' ? p.volume : 0.6, hover: p.hover === true,
    calm: p.calm ?? matchMedia('(prefers-reduced-motion: reduce)').matches,
    name: cleanName(p.name ?? ''), role: p.role ?? 0,
    id: p.id ?? Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join(''),
    sites: (p.sites ?? []).filter((c) => CODE_RE.test(c)),
  }
}

class Game {
  /** bumped several times a second; every getter below reads it, which keeps the UI in step with the mutable sim */
  rev = $state(0)
  prefs = $state(loadPrefs())
  panel = $state<Panel>(null)
  status = $state<Status>('ok')
  code = $state<string | null>(null)
  toasts = $state<Toast[]>([])
  radio = $state<{ id: number; text: string }>({ id: 0, text: '' })
  away = $state<{ sec: number; coins: number } | null>(null)
  finale = $state(false)
  aim = $state<number | null>(null)
  buyN = $state(1)
  bump = $state(0)
  ready = $state(false)
  session!: Session
  scene: Scene | null = null
  sound = new Sound()
  private n = 1
  private quiet = 0

  get lang() { return this.prefs.lang }
  get sim() { void this.rev; return this.session.sim }
  get s() { return this.sim.s }
  get d() { return this.sim.d }
  get me() { return this.sim.players.find((p) => p.id === this.session.me) }
  get peers() { void this.rev; return this.session.peers() }
  t = (p: T) => p[this.prefs.lang === 'de' ? 0 : 1]
  f = (n: number) => fmt(n, this.prefs.lang)
  act = (a: Action) => { this.session.act(a); this.rev++ }

  profile(): Profile { return { id: this.prefs.id, name: this.prefs.name, role: this.prefs.role } }
  savePrefs() { store.set(PREFS, JSON.stringify(this.prefs)); this.sound.setVolume(this.prefs.volume); if (this.scene) Object.assign(this.scene.opts, { lang: this.lang, calm: this.prefs.calm, hover: this.prefs.hover }) }

  async start(host: HTMLElement) {
    this.sound.volume = this.prefs.volume
    this.savePrefs()
    const code = location.hash.slice(1).toUpperCase()
    this.session = new LocalSession(this.profile())
    if (__COOP__ && CODE_RE.test(code)) this.join(code)
    else this.wrap()
    this.scene = new Scene(host, this.session, this.sound, { lang: this.lang, calm: this.prefs.calm, hover: this.prefs.hover, onCoins: () => this.bump++ })
    this.ready = true
    setInterval(() => { this.session.update(); if (this.session.status !== this.status) this.status = this.session.status }, 50)
    setInterval(() => { this.rev++; if (this.scene && this.aim !== this.scene.aim) this.aim = this.scene.aim; if ((this.quiet += 0.12) > 26) { this.quiet = 0; this.chatter() } }, 120)
    await this.scene.init()
  }
  /** the scene drains the events; the UI listens in on the way */
  private wrap() {
    const s = this.session, get = s.events.bind(s)
    s.events = () => { const e = get(); if (e.length) this.listen(e); return e }
  }
  private swap(s: Session) { this.session = s; this.wrap(); this.scene?.setSession(s); this.rev++ }
  join(code: string) {
    const prev = this.session
    const s = new RemoteSession(code, this.profile(), () => { this.status = s.status; if (s.status === 'missing') this.forget(code) })
    this.code = code; this.status = 'connecting'
    this.prefs.sites = [code, ...this.prefs.sites.filter((c) => c !== code)].slice(0, 6)
    this.savePrefs()
    try { history.replaceState(null, '', '#' + code) } catch { /* embedded page */ }
    prev?.close()
    this.swap(s)
  }
  forget(code: string) { this.prefs.sites = this.prefs.sites.filter((c) => c !== code); this.savePrefs() }
  solo() {
    this.session.close()
    this.code = null; this.status = 'ok'
    try { history.replaceState(null, '', location.pathname) } catch { /* embedded page */ }
    this.swap(new LocalSession(this.profile()))
  }
  pull() {
    if (!this.session.sim.canPull) return
    this.sound.unlock()
    this.act({ a: 'pull', q: judge(this.session) })
  }
  gadget(k: number, pointed: boolean) {
    this.sound.unlock()
    const p = this.me
    if (!p || !this.session.sim.gadgetOpen(k) || (p.gcd[k] ?? 1) > 0 || this.session.sim.s.phase !== 'dig') return
    // a key fires where the mouse is; a click on the button asks for the place first
    if (pointed || !GADGETS[k]!.aim) { this.scene?.fire(k); this.aim = null } else this.aim = this.aim === k ? null : k
    if (this.scene) this.scene.aim = this.aim
  }
  toast(title: string, text: string, tone: Toast['tone'] = 'plain', icon?: string) {
    const id = this.n++
    this.toasts = [...this.toasts.slice(-2), { id, title, text, tone, icon }]
    setTimeout(() => { this.toasts = this.toasts.filter((t) => t.id !== id) }, 5200)
  }
  say(p: T) { this.quiet = 0; this.radio = { id: this.n++, text: this.t(p) } }

  private chatter() {
    const s = this.session.sim.s
    const wait = Math.floor(s.queue), inLine = QUEUE[Math.floor(Math.random() * boats(s.stage))]!
    const pool: T[] = [
      ['Hafenmeister: „Hat jemand an die große Tür gedacht?“', 'Harbour master: “Has anyone tried a bigger door?”'],
      ['Wetter: weiterhin Sand.', 'Weather: still sand.'],
      ['Der Praktikant fragt, ob das hier auf die Rente zählt.', 'The intern asks if this counts towards a pension.'],
      ['Eine Möwe hat den Bericht gegessen. Der Bericht war gut.', 'A seagull ate the report. It was a good report.'],
      ['Versicherung: „Definieren Sie ‚nur leicht‘.“', 'Insurance: “Please define ‘slightly’.”'],
      ['Schwager: „Also ich hätte ja links gegraben.“', 'Brother-in-law: “I would have dug on the left.”'],
      ['Im Internet malt gerade jemand dem Schiff ein Gesicht.', 'Someone online is drawing a face on the ship.'],
      [`Funkspruch der ${inLine[0]}: „Geht das heute noch was?“`, `Radio from ${inLine[0]}: “Any chance this happens today?”`],
      [`${inLine[0]} fragt nach dem Stand. Ladung: ${inLine[1][0]}.`, `${inLine[0]} wants an update. Cargo: ${inLine[1][1]}.`],
      EXCUSES[Math.floor(Math.random() * EXCUSES.length)]!,
    ]
    if (wait > 3) pool.push([`${wait} Schiffe warten. Eins hat angefangen zu singen.`, `${wait} ships are waiting. One has started to sing.`], [`Der Stau ist jetzt auf Satellitenbildern zu sehen. Alle ${wait} winken.`, `The queue is visible from space. All ${wait} are waving.`])
    if (s.stageTime > 300) pool.push(['Kapitän: „Kein Druck. Ich habe Kreuzworträtsel.“', 'Captain: “No rush. I have crosswords.”'])
    if (s.machines[3]! > 0) pool.push(['Die Biber haben einen Baum beantragt.', 'The beavers have requested a tree.'])
    if (s.machines[4]! > 0) pool.push(['Uschi sucht ihren Finger. Falscher Alarm, es war eine Karotte.', 'Doris is looking for her finger. False alarm, it was a carrot.'])
    if (s.machines[6]! > 0) pool.push(['Der Wal möchte in der Zeitung erwähnt werden.', 'The whale would like to be mentioned in the papers.'])
    if (s.machines[10]! > 0) pool.push(['Der Mondverleih fragt nach der Kaution.', 'The moon rental place is asking about the deposit.'])
    if (s.machines[9]! > 0) pool.push(['Das Riesenbaby hat Mittagsschlaf. Bitte leise baggern.', 'The giant baby is napping. Please dig quietly.'])
    if (s.machines[12]! > 0) pool.push(['Das Schwarze Loch hat einen Klappstuhl gegessen. Wir trauern.', 'The black hole ate a folding chair. We are in mourning.'])
    if (zoneOf(s.stage) === 3) pool.push(['Es riecht. Niemand sagt etwas.', 'It smells. Nobody says a word.'])
    if (this.session.peers().length > 1) pool.push(['Viele Bagger verderben den Brei. Weitergraben.', 'Too many diggers spoil the broth. Keep digging.'])
    this.say(pool[Math.floor(Math.random() * pool.length)]!)
  }

  private listen(evs: Ev[]) {
    const de = this.lang === 'de'
    for (const e of evs) switch (e.t) {
      case 'offline': this.away = { sec: e.sec, coins: e.coins }; break
      case 'find': { const x = FINDS[e.k]!; if (e.first) this.toast(this.t(x.name), this.t(x.text), 'gold', x.icon); break }
      case 'ach': { const a = ACHS.find((k) => k.id === e.id)!; this.toast(this.t(a.name), (de ? 'Erfolg: ' : 'Achievement: ') + this.t(a.text), 'gold'); break }
      case 'event': this.say(({
        duck: ['Goldene Ente am Fallschirm! Schnell anklicken!', 'Golden duck on a parachute! Click it, quick!'],
        coffee: ['Der Kaffeewagen ist da. Klick ihn an!', 'The coffee van is here. Click it!'],
        goose: ['Eine Gans hat den Geldsack! Fünfmal anklicken!', 'A goose has the money bag! Click it five times!'],
        storm: ['Sandsturm! Münzen zählen doppelt. Niemand sieht genau hin.', 'Sandstorm! Coins count double. Nobody can see clearly.'],
        reporter: ['Reporterdrohne! Anklicken und lächeln!', 'Reporter drone! Click it and smile!'],
      } as const)[e.k]); break
      case 'reward': if (e.k === 'coffee') this.say(['Alle haben Kaffee. Alle haben ZU VIEL Kaffee.', 'Everyone has coffee. Everyone has TOO MUCH coffee.']); else if (e.memes) this.toast(de ? `+${e.memes} Memes` : `+${e.memes} memes`, de ? 'Du bist im Fernsehen. Kurz.' : 'You were on TV. Briefly.', 'gold'); else if (e.bolts) this.toast(de ? `+${e.bolts} Schrauben` : `+${e.bolts} bolts`, de ? 'Die Gans hatte Reserven.' : 'The goose had reserves.', 'gold'); break
      case 'lost': this.toast(de ? 'Die Gans ist weg' : 'The goose got away', (de ? 'Mit ' : 'With ') + this.f(e.coins) + (de ? ' Münzen. Sie lacht noch.' : ' coins. Still laughing.'), 'bad'); break
      case 'ruck': {
        const st = this.session.sim.s.stage, left = (400 - ((st % STAGES) * 2)) % 400
        if (e.free) { setTimeout(() => { this.finale = true }, 6500); break }
        this.say(e.queue ? [`Ruck! ${e.queue} kleine Boote quetschen sich vorbei und zahlen Maut. Noch ${left} Meter.`, `Heave! ${e.queue} small boats squeeze past and pay their toll. ${left} metres to go.`] : [`Ruck! Noch ${left} Meter.`, `Heave! ${left} metres to go.`])
        if (e.memes) this.toast(de ? `+${e.memes} Memes` : `+${e.memes} memes`, de ? 'Hindernis geschafft. Das Internet feiert dich.' : 'Obstacle cleared. The internet loves you.', 'gold', 'meme')
        const g = GADGETS.find((x) => x.at === st)
        if (g) this.toast(this.t(g.name), (de ? 'Neues Gerät: ' : 'New gadget: ') + this.t(g.text), 'gold', g.id)
        if (st % ZONE_LEN === 0) { const z = ZONES[zoneOf(st)]!; this.toast(this.t(z.name), this.t(z.rule), 'gold') }
        if (st % QUEUE_STEP === 0 && st < QUEUE.length * QUEUE_STEP) { const q = QUEUE[boats(st) - 1]!; setTimeout(() => this.say([`Neu im Stau: ${q[0]}. Ladung: ${q[1][0]}.`, `New in the queue: ${q[0]}. Cargo: ${q[1][1]}.`]), 6000) }
        if (isBoss(st)) setTimeout(() => this.say([`Achtung, Hindernis: ${obstacle(st)[0]}!`, `Watch out, obstacle: ${obstacle(st)[1]}!`]), 2600)
        break
      }
      default:
    }
  }
}
export const game = new Game()
