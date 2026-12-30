import type { T } from './content'

/** Effect keys. `x…` multiply per level, the others add per level. */
export type Fx =
  | 'xScoop' | 'speed' | 'radius' | 'crit' | 'critx' | 'flow' | 'quake' | 'autodig' | 'xBlast'
  | 'xMach' | 'xM0' | 'xM1' | 'xM2' | 'xM3' | 'xM4' | 'xM5' | 'xM6' | 'xBig' | 'synergy' | 'autobuy' | 'cheap'
  | 'xPull' | 'zone' | 'winch' | 'sync' | 'xReward' | 'need' | 'wake'
  | 'xCoin' | 'xToll' | 'qcap' | 'qrate' | 'kiosk' | 'offline' | 'xBolt'
  | 'gad' | 'gcd' | 'gdur' | 'greset' | 'gauto' | 'gflow'
  | 'find' | 'event' | 'xMeme' | 'chest' | 'buff' | 'goose' | 'echo'

export interface Node {
  id: string
  arm: number
  ring: number
  side: number
  from: string[]
  cur: 'b' | 'm'
  max: number
  cost: number
  grow: number
  fx: [Fx, number][]
  name: T
  /** key nodes change how the game plays and are drawn larger */
  key?: T
}

export const ARMS: T[] = [
  ['Schaufel', 'Bucket'], ['Maschinen', 'Machines'], ['Hau ruck', 'Heave-ho'], ['Hafen', 'Harbour'], ['Unsinn', 'Nonsense'], ['Geräte', 'Gadgets'],
]

type Row = [id: string, ring: number, side: number, from: string, cost: string, max: number, fx: string, de: string, en: string, keyDe?: string, keyEn?: string]
/** cost: "3" bolts, "3m" memes. fx: "xScoop .25, crit .02" */
const rows: Row[][] = [
  [ // ── Bucket
    ['s1', 1, 0, 'hub', '1', 5, 'xScoop .25', 'Handschuhe', 'Gloves'],
    ['s2', 2, -1, 's1', '2', 5, 'crit .03', 'Gutes Auge', 'Good eye'],
    ['s3', 2, 1, 's1', '3', 5, 'speed .08', 'Doppelter Espresso', 'Double espresso'],
    ['s4', 3, -1.5, 's2', '7', 5, 'critx .6', 'Schwung holen', 'Wind-up'],
    ['s5', 3, 0, 's2 s3', '10', 4, 'radius .2', 'Extrabreite Schaufel', 'Extra-wide bucket'],
    ['s6', 3, 1.5, 's3', '8', 4, 'flow 5', 'Im Fluss', 'In the flow'],
    ['s7', 4, -1.5, 's4', '30', 5, 'xBlast .4', 'Kurze Zündschnur', 'Short fuse'],
    ['s8', 4, 0, 's5', '35', 1, 'quake 1', 'Beben', 'Quake', 'Jeder 10. Hub lässt die ganze Umgebung beben.', 'Every 10th scoop shakes the whole area.'],
    ['s9', 4, 1.5, 's6', '25', 8, 'xScoop .3', 'Hydrauliköl', 'Hydraulic oil'],
    ['s10', 5, -1.5, 's7', '110', 5, 'crit .04', 'Röntgenbrille', 'X-ray goggles'],
    ['s11', 5, 0, 's8', '3m', 1, 'autodig .5', 'Autopilot', 'Autopilot', 'Dein Bagger gräbt mit halber Kraft allein weiter, wenn du pausierst.', 'Your digger keeps going at half force when you take a break.'],
    ['s12', 5, 1.5, 's9', '130', 5, 'speed .1', 'Turbolader', 'Turbocharger'],
    ['s13', 6, -1, 's10 s11', '500', 3, 'quake 1', 'Nachbeben', 'Aftershock'],
    ['s14', 6, 1, 's11 s12', '30m', 10, 'xScoop .5', 'Legendäre Schaufel', 'Legendary bucket'],
    ['s15', 7, 0, 's13 s14', '150m', 1, 'echo 1', 'Schatten-Bagger', 'Shadow digger', 'Jeder Hub trifft noch einmal, spiegelverkehrt.', 'Every scoop hits again, mirrored.'],
  ],
  [ // ── Machines
    ['m1', 1, 0, 'hub', '1', 5, 'xMach .25', 'Dienstplan', 'Shift plan'],
    ['m2', 2, -1, 'm1', '2', 5, 'xM0 1', 'Suppenlöffel', 'Soup spoon'],
    ['m3', 2, 1, 'm1', '3', 5, 'xM1 .6', 'Familienrabatt', 'Family discount'],
    ['m4', 3, -1.5, 'm2', '10', 1, 'synergy .01', 'Beförderung', 'Promotion', 'Jeder Praktikant macht alle anderen Maschinen 1 % stärker.', 'Every intern makes all other machines 1% stronger.'],
    ['m5', 3, 0, 'm2 m3', '9', 5, 'xMach .3', 'Kaffeemaschine', 'Coffee machine'],
    ['m6', 3, 1.5, 'm3', '8', 5, 'xM2 .6', 'Neuer Beutel', 'New bag'],
    ['m7', 4, -1.5, 'm4', '30', 5, 'cheap .04', 'Mengenrabatt', 'Bulk discount'],
    ['m8', 4, 0, 'm5', '28', 5, 'xM3 .7', 'Biberzahnpasta', 'Beaver toothpaste'],
    ['m9', 4, 1.5, 'm6', '35', 5, 'xM4 .7', 'Uschis Geheimrezept', 'Doris\'s secret recipe'],
    ['m10', 5, -1.5, 'm7', '2m', 1, 'autobuy 1', 'Buchhalterin', 'Accountant', 'Kauft Maschinen selbstständig, sobald sie weniger als 10 % der Kasse kosten.', 'Buys machines on her own once they cost less than 10% of the till.'],
    ['m11', 5, 0, 'm8', '120', 5, 'xM6 1', 'Fischeimer', 'Bucket of fish'],
    ['m12', 5, 1.5, 'm9', '140', 5, 'xMach .35', 'Betriebsrat', 'Works council'],
    ['m13', 6, -1, 'm10 m11', '450', 5, 'xBig 1', 'Schwerlast-Führerschein', 'Heavy goods licence'],
    ['m14', 6, 1, 'm11 m12', '30m', 10, 'xMach .5', 'Schwarmintelligenz', 'Hive mind'],
    ['m15', 7, 0, 'm13 m14', '150m', 1, 'synergy .02', 'Praktikant wird Chef', 'Intern becomes CEO', 'Praktikanten stärken alle anderen Maschinen um weitere 2 %.', 'Interns strengthen all other machines by another 2%.'],
  ],
  [ // ── Heave-ho
    ['r1', 1, 0, 'hub', '1', 5, 'xPull .15', 'Feste Knoten', 'Tight knots'],
    ['r2', 2, -1, 'r1', '2', 5, 'zone .025', 'Taktgefühl', 'Sense of rhythm'],
    ['r3', 2, 1, 'r1', '3', 5, 'xReward .25', 'Bergelohn', 'Salvage fee'],
    ['r4', 3, -1.5, 'r2', '6', 5, 'sync .15', 'Shantychor', 'Shanty choir'],
    ['r5', 3, 0, 'r2 r3', '12', 1, 'winch 4', 'Winde', 'Winch', 'Zieht langsam ganz allein. Das Schiff rückt auch ohne dich vor.', 'Pulls slowly on its own. The ship moves without you.'],
    ['r6', 3, 1.5, 'r3', '10', 5, 'need .015', 'Gleitmittel', 'Lubricant'],
    ['r7', 4, -1.5, 'r4', '26', 5, 'xPull .2', 'Zweites Seil', 'Second rope'],
    ['r8', 4, 0, 'r5', '30', 5, 'winch 3', 'Winde geölt', 'Oiled winch'],
    ['r9', 4, 1.5, 'r6', '32', 5, 'xReward .35', 'Trinkgeld', 'Tips'],
    ['r10', 5, -1.5, 'r7', '110', 3, 'zone .04', 'Metronom', 'Metronome'],
    ['r11', 5, 0, 'r8', '4m', 1, 'wake 1', 'Bugwelle', 'Bow wave', 'Jeder Ruck spült ein Zehntel des nächsten Hangs weg.', 'Every heave washes away a tenth of the next bank.'],
    ['r12', 5, 1.5, 'r9', '130', 5, 'need .015', 'Schmierseife', 'Soft soap'],
    ['r13', 6, -1, 'r10 r11', '420', 5, 'winch 8', 'Schlepperflotte', 'Tug fleet'],
    ['r14', 6, 1, 'r11 r12', '30m', 8, 'xReward .6', 'Rettungsmedaille', 'Rescue medal'],
    ['r15', 7, 0, 'r13 r14', '150m', 3, 'wake 1', 'Tsunami', 'Tsunami', 'Die Bugwelle spült noch mehr weg.', 'The bow wave washes away even more.'],
  ],
  [ // ── Harbour
    ['h1', 1, 0, 'hub', '1', 5, 'xCoin .2', 'Zollstempel', 'Customs stamp'],
    ['h2', 2, -1, 'h1', '2', 5, 'qcap 4', 'Längerer Stau', 'Longer queue'],
    ['h3', 2, 1, 'h1', '3', 5, 'xToll .3', 'Maut mit Aufpreis', 'Premium toll'],
    ['h4', 3, -1.5, 'h2', '8', 1, 'kiosk 1', 'Eis-Kiosk', 'Ice cream kiosk', 'Wartende Boote kaufen Eis. Je länger der Stau, desto mehr Umsatz.', 'Waiting boats buy ice cream. Longer queue, more sales.'],
    ['h5', 3, 0, 'h2 h3', '10', 5, 'xCoin .25', 'Schwarzgeldkoffer', 'Suspicious briefcase'],
    ['h6', 3, 1.5, 'h3', '7', 4, 'offline 1.5', 'Nachtschicht', 'Night shift'],
    ['h7', 4, -1.5, 'h4', '25', 6, 'kiosk .5', 'Drei neue Sorten', 'Three new flavours'],
    ['h8', 4, 0, 'h5', '30', 4, 'qrate .25', 'Umleitung ignorieren', 'Ignore the detour'],
    ['h9', 4, 1.5, 'h6', '30', 5, 'xToll .4', 'Expressmaut', 'Express toll'],
    ['h10', 5, -1.5, 'h7', '110', 5, 'qcap 6', 'Warteschlange für die Warteschlange', 'A queue for the queue'],
    ['h11', 5, 0, 'h8', '3m', 5, 'xCoin .4, xToll .4', 'Souvenirladen', 'Gift shop'],
    ['h12', 5, 1.5, 'h9', '120', 5, 'xBolt .15', 'Schraubenzähler', 'Bolt counter'],
    ['h13', 6, -1, 'h10 h11', '450', 5, 'xCoin .5', 'Steueroase', 'Tax haven'],
    ['h14', 6, 1, 'h11 h12', '25m', 6, 'xBolt .25', 'Schraubenfabrik', 'Bolt factory'],
    ['h15', 7, 0, 'h13 h14', '150m', 5, 'xCoin 1', 'Der Kanal gehört jetzt dir', 'You own the canal now', 'Verdoppelt alle Einnahmen, dann noch mal, und noch mal.', 'Doubles all income, then does it again.'],
  ],
  [ // ── Nonsense
    ['u1', 1, 0, 'hub', '1', 5, 'event .15', 'Offene Augen', 'Eyes open'],
    ['u2', 2, -1, 'u1', '2', 5, 'find .25', 'Metalldetektor', 'Metal detector'],
    ['u3', 2, 1, 'u1', '3', 5, 'buff .2', 'Thermoskanne', 'Thermos flask'],
    ['u4', 3, -1.5, 'u2', '7', 5, 'chest .35', 'Verlorene Ladung', 'Lost cargo'],
    ['u5', 3, 0, 'u2 u3', '9', 1, 'goose 1', 'Gänseflüsterer', 'Goose whisperer', 'Die Gans zahlt doppelte Zinsen und lässt manchmal Schrauben fallen.', 'The goose pays double interest and sometimes drops bolts.'],
    ['u6', 3, 1.5, 'u3', '8', 5, 'event .15', 'Buntes Treiben', 'Hustle and bustle'],
    ['u7', 4, -1.5, 'u4', '28', 5, 'find .3', 'Archäologiestudium', 'Archaeology degree'],
    ['u8', 4, 0, 'u5', '30', 5, 'xMeme .1', 'Selfie-Stick', 'Selfie stick'],
    ['u9', 4, 1.5, 'u6', '26', 5, 'buff .3', 'Kekse', 'Biscuits'],
    ['u10', 5, -1.5, 'u7', '110', 5, 'chest .5', 'Schatzkammer', 'Treasure vault'],
    ['u11', 5, 0, 'u8', '5m', 5, 'xMeme .15', 'Eigener Hashtag', 'Own hashtag'],
    ['u12', 5, 1.5, 'u9', '130', 5, 'event .2', 'Betriebsausflug', 'Company outing'],
    ['u13', 6, -1, 'u10 u11', '450', 5, 'xScoop .4, xMach .4', 'Glücksunterhose', 'Lucky underpants'],
    ['u14', 6, 1, 'u11 u12', '25m', 8, 'xMeme .2', 'Doku-Serie', 'Documentary series'],
    ['u15', 7, 0, 'u13 u14', '150m', 5, 'xScoop 1, xMach 1', 'Kosmischer Unsinn', 'Cosmic nonsense', 'Niemand versteht, warum das funktioniert. Es funktioniert.', 'Nobody understands why this works. It works.'],
  ],
  [ // ── Gadgets
    ['g1', 1, 0, 'hub', '1', 5, 'gad .15', 'Bedienungsanleitung', 'User manual'],
    ['g2', 2, -1, 'g1', '2', 5, 'gcd .05', 'Größere Batterie', 'Bigger battery'],
    ['g3', 2, 1, 'g1', '3', 5, 'gad .2', 'Verlängerungskabel', 'Extension lead'],
    ['g4', 3, -1.5, 'g2', '7', 5, 'gcd .05', 'Ersatzteile', 'Spare parts'],
    ['g5', 3, 0, 'g2 g3', '10', 1, 'gflow 1', 'Geräteschuppen', 'Tool shed', 'Jeder Volltreffer beim Graben lädt alle Geräte eine Sekunde schneller auf.', 'Every critical scoop recharges all gadgets by one second.'],
    ['g6', 3, 1.5, 'g3', '8', 4, 'gdur .2', 'Voller Tank', 'Full tank'],
    ['g7', 4, -1.5, 'g4', '28', 5, 'greset .04', 'Wackelkontakt', 'Loose connection'],
    ['g8', 4, 0, 'g5', '32', 5, 'gad .3', 'Garantie erloschen', 'Warranty void'],
    ['g9', 4, 1.5, 'g6', '28', 4, 'gdur .25', 'Zweiter Tank', 'Second tank'],
    ['g10', 5, -1.5, 'g7', '110', 5, 'gcd .05', 'Schnellladegerät', 'Fast charger'],
    ['g11', 5, 0, 'g8', '4m', 1, 'gauto 1', 'Praktikant darf an die Knöpfe', 'Intern gets the buttons', 'Geräte lösen von allein aus, wenn du sie zehn Sekunden lang vergisst.', 'Gadgets fire on their own when you forget them for ten seconds.'],
    ['g12', 5, 1.5, 'g9', '120', 5, 'gad .4', 'Drehstrom', 'Three-phase power'],
    ['g13', 6, -1, 'g10 g11', '450', 5, 'greset .05', 'Panzerband', 'Duct tape'],
    ['g14', 6, 1, 'g11 g12', '28m', 8, 'gad .4', 'Prototypen', 'Prototypes'],
    ['g15', 7, 0, 'g13 g14', '150m', 5, 'gad 1', 'Weltraumprogramm', 'Space programme', 'Alle Geräte kommen jetzt aus der Zukunft.', 'All gadgets now come from the future.'],
  ],
]

/** outer rings cost more than the table says, tuned with scripts/balance.ts */
const RING = [1, 1.5, 4, 8, 16, 32, 64]

export const NODES: Node[] = rows.flatMap((list, arm) =>
  list.map(([id, ring, side, from, cost, max, fx, de, en, kd, ke]): Node => ({
    id, arm, ring, side, max,
    from: from.split(' '),
    cur: cost.endsWith('m') ? 'm' : 'b',
    cost: Math.round(parseFloat(cost) * RING[ring - 1]!),
    grow: max > 5 ? 1.45 : 1.6,
    fx: fx.split(', ').map((p) => { const [k, v] = p.split(' '); return [k as Fx, +v!] }),
    name: [de, en],
    key: kd ? [kd, ke!] : undefined,
  })),
)
export const NODE = new Map(NODES.map((n) => [n.id, n]))
export const nodeCost = (n: Node, level: number) => Math.ceil(n.cost * n.grow ** level)
export const nodeOpen = (n: Node, tree: Record<string, number>) => n.from.some((f) => f === 'hub' || (tree[f] ?? 0) > 0)

const pct = (v: number) => `${Math.round(v * 1000) / 10} %`
const FXT: Record<Fx, (v: number) => T> = {
  xScoop: (v) => [`+${pct(v)} Schaufelkraft`, `+${pct(v)} scoop force`],
  speed: (v) => [`+${pct(v)} Grabtempo`, `+${pct(v)} dig speed`],
  radius: (v) => [`+${v} Schaufelradius`, `+${v} bucket radius`],
  crit: (v) => [`+${pct(v)} Chance auf Volltreffer`, `+${pct(v)} critical chance`],
  critx: (v) => [`+${pct(v)} Volltreffer-Schaden`, `+${pct(v)} critical damage`],
  flow: (v) => [`+${v} maximaler Schwung`, `+${v} maximum flow`],
  quake: () => ['Stärkeres Beben', 'Stronger quake'],
  autodig: () => ['Gräbt allein weiter', 'Digs on its own'],
  xBlast: (v) => [`+${pct(v)} Wirkung von Explosionen, Rissen und Kristallen`, `+${pct(v)} power of blasts, cracks and crystals`],
  xMach: (v) => [`+${pct(v)} Leistung aller Maschinen`, `+${pct(v)} output of all machines`],
  xM0: (v) => [`+${pct(v)} Praktikanten-Leistung`, `+${pct(v)} intern output`],
  xM1: (v) => [`+${pct(v)} Schwager-Leistung`, `+${pct(v)} brother-in-law output`],
  xM2: (v) => [`+${pct(v)} Staubsauger-Leistung`, `+${pct(v)} hoover output`],
  xM3: (v) => [`+${pct(v)} Biber-Leistung`, `+${pct(v)} beaver output`],
  xM4: (v) => [`+${pct(v)} Sprengleistung`, `+${pct(v)} demolition output`],
  xM5: (v) => [`+${pct(v)} Maulwurf-Leistung`, `+${pct(v)} mole output`],
  xM6: (v) => [`+${pct(v)} Wal-Leistung`, `+${pct(v)} whale output`],
  xBig: (v) => [`+${pct(v)} Leistung ab dem Katapult aufwärts`, `+${pct(v)} output from the catapult upwards`],
  gad: (v) => [`+${pct(v)} Gerätekraft`, `+${pct(v)} gadget force`],
  gcd: (v) => [`Geräte laden ${pct(v)} schneller`, `Gadgets recharge ${pct(v)} faster`],
  gdur: (v) => [`Geräte laufen ${pct(v)} länger`, `Gadgets run ${pct(v)} longer`],
  greset: (v) => [`${pct(v)} Chance, dass ein Gerät sofort wieder bereit ist`, `${pct(v)} chance that a gadget is ready again at once`],
  gauto: () => ['Geräte lösen allein aus', 'Gadgets fire on their own'],
  gflow: () => ['Volltreffer laden Geräte auf', 'Criticals recharge gadgets'],
  synergy: () => ['Praktikanten stärken Maschinen', 'Interns strengthen machines'],
  autobuy: () => ['Kauft Maschinen allein', 'Buys machines for you'],
  cheap: (v) => [`Maschinen ${pct(v)} billiger`, `Machines ${pct(v)} cheaper`],
  xPull: (v) => [`+${pct(v)} Zugkraft`, `+${pct(v)} heave force`],
  zone: (v) => [`+${pct(v)} breitere Trefferzone`, `+${pct(v)} wider target zone`],
  winch: (v) => [`+${v} Zug pro Sekunde`, `+${v} pull per second`],
  sync: (v) => [`+${pct(v)} Bonus für gemeinsames Ziehen und perfekte Züge`, `+${pct(v)} bonus for heaving together and perfect heaves`],
  xReward: (v) => [`+${pct(v)} Lohn pro Ruck`, `+${pct(v)} reward per heave`],
  need: (v) => [`${pct(v)} weniger Hang nötig`, `${pct(v)} less bank to clear`],
  wake: () => ['Größere Bugwelle', 'Bigger bow wave'],
  xCoin: (v) => [`+${pct(v)} Münzen`, `+${pct(v)} coins`],
  xToll: (v) => [`+${pct(v)} Maut`, `+${pct(v)} toll`],
  qcap: (v) => [`+${v} Plätze im Stau`, `+${v} places in the queue`],
  qrate: (v) => [`Stau wächst ${pct(v)} schneller`, `Queue grows ${pct(v)} faster`],
  kiosk: (v) => [`+${pct(v)} Kiosk-Umsatz`, `+${pct(v)} kiosk sales`],
  offline: (v) => [`+${v} Stunden Arbeit, während du weg bist`, `+${v} hours of work while you are away`],
  xBolt: (v) => [`+${pct(v)} Schrauben`, `+${pct(v)} bolts`],
  find: (v) => [`+${pct(v)} Fundstücke`, `+${pct(v)} finds`],
  event: (v) => [`+${pct(v)} mehr Ereignisse`, `+${pct(v)} more events`],
  xMeme: (v) => [`+${pct(v)} Memes`, `+${pct(v)} memes`],
  chest: (v) => [`+${pct(v)} mehr Kisten`, `+${pct(v)} more crates`],
  buff: (v) => [`Kaffee und Sandsturm wirken ${pct(v)} länger`, `Coffee and sandstorms last ${pct(v)} longer`],
  goose: () => ['Doppelte Gänsezinsen', 'Double goose interest'],
  echo: () => ['Gespiegelter Hub', 'Mirrored scoop'],
}
export const nodeText = (n: Node): T => {
  if (n.key) return n.key
  const parts = n.fx.map(([k, v]) => FXT[k](v))
  const join = (i: 0 | 1) => { const s = parts.map((p) => p[i]).join(', '); return i ? s.replace(/ %/g, '%') : s.replace(/(\d)\.(\d)/g, '$1,$2') }
  return [join(0), join(1)]
}
