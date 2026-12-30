/** All static game content. Every text is a [German, English] pair. */
export type T = readonly [de: string, en: string]

// ───────────────────────── Materials ─────────────────────────
export type OnBreak = 'blast' | 'crack' | 'row' | 'find' | 'chest'
export interface Material {
  name: T
  /** hp and coin multiplier relative to the plain filling of the canal */
  hp: number
  coin: number
  color: number
  on?: OnBreak
  /** share of max hp regrown per second when left alone */
  heal?: number
}
export const MAT: Material[] = [
  { name: ['Sand', 'Sand'], hp: 1, coin: 1, color: 0xe9bd6c },
  { name: ['Nasser Sand', 'Wet sand'], hp: 1.7, coin: 1.9, color: 0xc9924a },
  { name: ['Lehm', 'Clay'], hp: 3, coin: 3.6, color: 0xa7633c },
  { name: ['Fels', 'Rock'], hp: 7, coin: 9, color: 0x7d7a82 },
  { name: ['Gasblase', 'Gas pocket'], hp: 1.2, coin: 2, color: 0xf0713a, on: 'blast' },
  { name: ['Kiste', 'Crate'], hp: 3, coin: 25, color: 0xf6d34b, on: 'chest' },
  { name: ['Schnee', 'Snow'], hp: 1, coin: 1, color: 0xf1f6fb },
  { name: ['Eis', 'Ice'], hp: 2.2, coin: 2.6, color: 0x93d3ee, on: 'crack' },
  { name: ['Erde', 'Soil'], hp: 1, coin: 1, color: 0x8a5a3a },
  { name: ['Ranke', 'Vine'], hp: 2.4, coin: 4, color: 0x4fa14a, heal: 0.12 },
  { name: ['Gouda', 'Gouda'], hp: 1, coin: 1, color: 0xf7c843 },
  { name: ['Käseblase', 'Cheese bubble'], hp: 1.3, coin: 1.8, color: 0xffe795, on: 'blast' },
  { name: ['Mondstaub', 'Moon dust'], hp: 1, coin: 1, color: 0xb9b9cc },
  { name: ['Kristall', 'Crystal'], hp: 4, coin: 8, color: 0xb18cff, on: 'row' },
  { name: ['Fundstück', 'Buried find'], hp: 1.5, coin: 3, color: 0xff8fb0, on: 'find' },
]
export const M = { sand: 0, wet: 1, clay: 2, rock: 3, gas: 4, chest: 5, snow: 6, ice: 7, soil: 8, vine: 9, gouda: 10, bubble: 11, dust: 12, crystal: 13, find: 14 } as const

// ───────────────────────── The ship ─────────────────────────
export const SHIP_NAME = 'UNSTOPPABLE'
/** 200 heaves of two metres each */
export const STAGES = 200
export const METERS = 400
export const ZONE_LEN = 40

/** The ship is one long dig from bow to stern. Leaking cargo decides what you dig through. */
export interface Zone {
  name: T
  rule: T
  /** [surface, middle, deep] filling */
  layers: [number, number, number]
  /** [material, chance per cell] */
  extras: [number, number][]
  sky: [number, number]
  water: number
  ground: number
}
export const ZONES: Zone[] = [
  {
    name: ['Bug', 'Bow'],
    rule: ['Gasblasen explodieren und reißen alles in der Nähe mit.', 'Gas pockets explode and take the neighbours with them.'],
    layers: [M.sand, M.wet, M.clay], extras: [[M.gas, 0.03], [M.rock, 0.02]],
    sky: [0x6fc3d6, 0xfbe3b0], water: 0x1f8a93, ground: 0xc58f4b,
  },
  {
    name: ['Kühlladung', 'Cold hold'],
    rule: ['Die Kühlcontainer sind ausgelaufen. Risse springen von Eis zu Eis.', 'The cold containers have leaked. Cracks jump from ice to ice.'],
    layers: [M.snow, M.snow, M.wet], extras: [[M.ice, 0.3], [M.rock, 0.03]],
    sky: [0x5b7fc0, 0xdcecf5], water: 0x2a6fa3, ground: 0xa9c4d8,
  },
  {
    name: ['Mittschiff', 'Midship'],
    rule: ['Hier war Saatgut geladen. Ranken heilen, wenn du sie in Ruhe lässt.', 'This hold carried seeds. Vines heal when left alone.'],
    layers: [M.soil, M.soil, M.clay], extras: [[M.vine, 0.2], [M.gas, 0.03], [M.rock, 0.03]],
    sky: [0x3d9c8a, 0xf3e7a0], water: 0x2f7f5a, ground: 0x5f4a2c,
  },
  {
    name: ['Maschinenraum', 'Engine room'],
    rule: ['900 Tonnen Gouda lagen neben dem heißen Motor. Käseblasen platzen in Ketten.', '900 tonnes of Gouda sat next to the hot engine. Cheese bubbles pop in chains.'],
    layers: [M.gouda, M.gouda, M.gouda], extras: [[M.bubble, 0.16], [M.clay, 0.06]],
    sky: [0xe58f6a, 0xfff0c4], water: 0xd9a441, ground: 0xb8742e,
  },
  {
    name: ['Heck', 'Stern'],
    rule: ['Der Container „Nicht öffnen“ ist offen. Kristalle räumen ganze Reihen ab.', 'The container marked “Do not open” is open. Crystals clear whole rows.'],
    layers: [M.dust, M.dust, M.rock], extras: [[M.crystal, 0.035], [M.gas, 0.02]],
    sky: [0x15123a, 0x5a4a8c], water: 0x3c3f7a, ground: 0x77758c,
  },
]

/** Every tenth heave something bigger is in the way. */
export const OBSTACLES: T[] = [
  ['Der eigene Anker', 'Its own anchor'], ['Ein sehr sturer Felsen', 'A very stubborn rock'], ['Schild „Hier nicht graben“', 'A “No digging” sign'], ['Das Sandburg-Museum', 'The sandcastle museum'],
  ['Eisberg, klein, aber stolz', 'Iceberg, small but proud'], ['Eingefrorener Lieferwagen', 'Frozen delivery van'], ['Curlingverein beim Training', 'Curling club at practice'], ['Der Schneemann, der zurückschaut', 'The snowman that looks back'],
  ['Wurzel mit Eigentumswohnung', 'A root with a flat in it'], ['Verlassenes Baumhaus', 'Abandoned tree house'], ['Tempel eines Vorgängers', 'Temple of a previous digger'], ['Eine beleidigte Schlingpflanze', 'An offended creeper'],
  ['Das Fondue ist fest geworden', 'The fondue has set'], ['Mäusegewerkschaft im Streik', 'Mouse union on strike'], ['Rad aus Parmesan, 40 Tonnen', 'Wheel of parmesan, 40 tonnes'], ['Käsehobel in Schiffsgröße', 'Cheese slicer, ship size'],
  ['Etwas, das summt', 'Something that hums'], ['Etwas, das zurücksummt', 'Something that hums back'], ['Die Schiffsschraube', 'The propeller'], ['Das letzte Sandkorn', 'The last grain of sand'],
]

// ───────────────────────── The queue ─────────────────────────
/** Everyone stuck behind you: name and cargo. A new one arrives every four heaves. */
export const QUEUE: [string, T][] = ([
  [
    ['MS Oopsie', ['400 Gummistiefel, alle links', '400 rubber boots, all left']],
    ['Lady Sideways', ['Lineale. Keins davon gerade', 'Rulers. None of them straight']],
    ['Wobbly Bob', ['Wackelpudding in loser Schüttung', 'Jelly, loose bulk']],
    ['Ding Dong Express', ['Türklingeln', 'Doorbells']],
    ['MS Detour', ['12.000 Navigationsgeräte', '12,000 satnavs']],
    ['Titanical', ['Eiswürfel, nur zur Sicherheit', 'Ice cubes, just in case']],
    ['Buoy George', ['Karaokemaschinen', 'Karaoke machines']],
    ['Unsinkable II', ['Schwimmwesten in Größe XS', 'Life vests, size XS']],
    ['Pier Pressure', ['Gruppenzwang und Paletten', 'Peer pressure and pallets']],
    ['EVER WIDER', ['Eine Autobahn, einzeln verpackt', 'One motorway, individually wrapped']],
  ],
  [
    ['Frosty Bottom', ['Thermounterwäsche', 'Thermal underwear']],
    ['MS Brain Freeze', ['Speiseeis, geschmolzen', 'Ice cream, melted']],
    ['Slippery Pete', ['Seife', 'Soap']],
    ['Cold Shoulder', ['Schals mit nur einem Ende', 'Scarves with only one end']],
    ['Penguin Taxi', ['Pinguine. Sie wollten nach Hause', 'Penguins. They wanted to go home']],
    ['Chill Bill', ['Gelbe Trainingsanzüge', 'Yellow tracksuits']],
    ['Ice Ice Maybe', ['Schallplatten, leicht verzogen', 'Vinyl records, slightly warped']],
    ['Snow Problem', ['Schneeschaufeln. Wie praktisch', 'Snow shovels. How convenient']],
    ['Polar Bearly', ['Ein Bär. Nicht öffnen', 'One bear. Do not open']],
    ['EVER COLDER', ['Der Winter 2010', 'The winter of 2010']],
  ],
  [
    ['Tarzan of the Freights', ['Lianen, gebraucht', 'Vines, pre-owned']],
    ['Mosquito Queen', ['Nur Mücken', 'Just mosquitoes']],
    ['Lost Again', ['Landkarten vom falschen Dschungel', 'Maps of the wrong jungle']],
    ['Monkey Business', ['Aktenkoffer voller Bananen', 'Briefcases full of bananas']],
    ['Root Canal', ['Zahnarztstühle', 'Dentist chairs']],
    ['Parrot Delivery', ['Papageien, die alles weitererzählen', 'Parrots that repeat everything']],
    ['Leaf Me Alone', ['Laubbläser', 'Leaf blowers']],
    ['Sloth Express', ['Eilsendungen von 1998', 'Express mail from 1998']],
    ['Anaconda Honda', ['Sehr lange Autos', 'Very long cars']],
    ['EVER GREENER', ['Der Rasen der anderen Seite', 'The grass from the other side']],
  ],
  [
    ['Gouda Vibes', ['Entspannter Käse', 'Relaxed cheese']],
    ['Brie Curious', ['Käse mit offenen Fragen', 'Cheese with open questions']],
    ['Fondue Me', ['Sehr lange Gabeln', 'Very long forks']],
    ['Holey Moley', ['Nur die Löcher aus dem Käse', 'Only the holes from the cheese']],
    ['Mouse Cruise', ['2 Mäuse, Stand gestern. Heute 900', '2 mice as of yesterday. 900 today']],
    ['Cheddar Late', ['Cracker, eine Woche zu spät', 'Crackers, one week late']],
    ['Feta Attraction', ['Romantische Salate', 'Romantic salads']],
    ['Smells Fine', ['Niemand möchte darüber reden', 'Nobody wants to talk about it']],
    ['Parmesan Voyage', ['Eine Reibe in Originalgröße', 'One life-size grater']],
    ['EVER CHEESIER', ['Liebeslieder und Raclette', 'Love songs and raclette']],
  ],
  [
    ['One Small Step', ['Schuhe, Größe riesig', 'Shoes, size giant']],
    ['No Atmosphere', ['Partydeko', 'Party decorations']],
    ['Houston Who', ['Probleme', 'Problems']],
    ['Low Gravity Larry', ['Hanteln, plötzlich leicht', 'Dumbbells, suddenly light']],
    ['Moon Landing Set B', ['Kulissen. Fragen Sie nicht', 'Studio props. Do not ask']],
    ['Crater Good', ['Löcher, neuwertig', 'Holes, as good as new']],
    ['Space Bar', ['Tastaturen ohne Leertaste', 'Keyboards missing one key']],
    ['Dark Side Dave', ['Glühbirnen', 'Light bulbs']],
    ['Orbit Later', ['Abgelaufene Termine', 'Missed appointments']],
    ['EVER AFTER', ['Das Ende. Oder?', 'The end. Or is it?']],
  ],
] as [string, T][][]).flat()
export const QUEUE_STEP = 4
export const EXCUSES: T[] = [
  ['Ich habe nur kurz geniest.', 'I only sneezed for a second.'],
  ['Der Kanal war gestern noch breiter.', 'The canal was wider yesterday.'],
  ['Das ist kein Unfall, das ist Einparken.', 'This is not an accident, it is parking.'],
  ['Mein Navi sagte: bitte wenden.', 'My satnav said: make a U-turn.'],
  ['Ich wollte nur dem Bagger winken.', 'I just wanted to wave at the digger.'],
  ['Links? Ich dachte, das andere Links.', 'Left? I thought the other left.'],
  ['Der Wind war sehr überzeugend.', 'The wind was very convincing.'],
  ['Mein Kaffee stand auf dem Lenkrad.', 'My coffee was on the steering wheel.'],
  ['Wir stecken nicht fest. Wir verweilen.', 'We are not stuck. We are lingering.'],
  ['Der Praktikant durfte auch mal.', 'It was the intern\'s turn.'],
  ['Eine Möwe hat mich beleidigt.', 'A seagull insulted me.'],
  ['Technisch gesehen ist das ein Damm.', 'Technically this is now a dam.'],
  ['Ich bin im Homeoffice. Wer steuert denn da?', 'I work from home. Who is steering?'],
  ['Das Schiff wollte es so.', 'The ship wanted it this way.'],
  ['Quer passt es auch, habe ich gesagt.', 'I said it would fit sideways too.'],
  ['Haben Sie es mit Aus- und Einschalten versucht?', 'Have you tried turning it off and on again?'],
  ['Ich dachte, Bug sei ein Softwareproblem.', 'I thought the bow was somebody else\'s job.'],
  ['Es ist nur leicht verkeilt.', 'It is only slightly stuck.'],
]

// ───────────────────────── Helpers ─────────────────────────
export type MachineShape = 'pick' | 'scoop' | 'column' | 'scatter' | 'blast' | 'splash' | 'tide' | 'bottom' | 'row' | 'hole'
export interface Machine { name: T; text: T; dps: number; cost: number; every: number; shape: MachineShape }
/** the heave around which each helper becomes affordable; prices follow the difficulty curve */
const HELPER_AT = [0, 1, 4, 8, 14, 22, 32, 44, 58, 74, 92, 112, 135, 160]
/** log10 of the hit points of plain sand at these heaves. Fitted with `npm run balance fit`. */
export const HP_AT = [...HELPER_AT, 180, 200]
export const HP_CURVE = [0, 0.32, 1.3, 3.9, 5.8, 7.9, 10.1, 12.35, 14.7, 17.15, 19.69, 22.45, 26.2, 30.8, 34.2, 35.8]
export const hpBase = (stage: number) => {
  let i = 0
  while (i < HP_AT.length - 2 && stage >= HP_AT[i + 1]!) i++
  const a = HP_CURVE[i]!, b = HP_CURVE[i + 1]!, x = HP_AT[i]!
  return 10 ** (a + ((b - a) * (stage - x)) / (HP_AT[i + 1]! - x))
}
const price = (i: number) => (i < 2 ? [15, 180][i]! : 1250 * 10 ** HP_CURVE[i]!)
/** log10 of the digging power per coin; falls because skills and boats multiply everything. Fitted too. */
export const YIELD = [-1.4, -1.9, -3.2, -3.22, -3.5, -4.05, -4.42, -5.26, -6.3, -6.75, -7.96, -9.36, -10.76, -13.8]
const output = (i: number) => price(i) * 10 ** YIELD[i]!
const helper = (i: number, every: number, shape: MachineShape, name: T, text: T): Machine => ({ name, text, every, shape, dps: output(i), cost: price(i) })
/** the fitting script changes the curve and then calls this */
export const reprice = () => MACHINES.forEach((m, i) => { m.cost = price(i); m.dps = output(i) })
export const MACHINES: Machine[] = [
  helper(0, 0.5, 'pick', ['Praktikant mit Löffel', 'Intern with a spoon'], ['Unbezahlt, aber motiviert.', 'Unpaid but motivated.']),
  helper(1, 0.8, 'scoop', ['Schwager mit Bagger', 'Brother-in-law with a digger'], ['Er kennt sich aus. Sagt er.', 'He knows his stuff. He says.']),
  helper(2, 0.7, 'column', ['Industriestaubsauger', 'Industrial hoover'], ['Der Beutel ist immer voll.', 'The bag is always full.']),
  helper(3, 0.4, 'scatter', ['Biberkolonie', 'Beaver colony'], ['Eigentlich bauen sie Dämme. Pst.', 'They usually build dams. Shh.']),
  helper(4, 4, 'blast', ['Sprengmeisterin Uschi', 'Demolition Doris'], ['Hat noch fast alle Finger.', 'Still has most of her fingers.']),
  helper(5, 0.9, 'bottom', ['Maulwurf-Gewerkschaft', 'Mole union'], ['Graben von unten. Mit Mittagspause.', 'They dig from below. With a lunch break.']),
  helper(6, 5, 'splash', ['Dressierter Wal', 'Trained whale'], ['Arbeitet für Applaus.', 'Works for applause.']),
  helper(7, 3, 'blast', ['Katapult aus dem Museum', 'Catapult from the museum'], ['Leihgabe. Bitte nicht erwähnen.', 'On loan. Please do not mention it.']),
  helper(8, 2.2, 'row', ['Kran mit Höhenangst', 'Crane with a fear of heights'], ['Räumt nur, was er sehen kann.', 'Only clears what it can see.']),
  helper(9, 3.5, 'hole', ['Riesenbaby mit Förmchen', 'Giant baby with sand toys'], ['Weint, wenn es aufhören soll.', 'Cries when told to stop.']),
  helper(10, 6, 'tide', ['Geliehener Mond', 'Borrowed moon'], ['Flut auf Knopfdruck. Bitte zurückgeben.', 'High tide on demand. Please return.']),
  helper(11, 1, 'scatter', ['Zeitmaschine', 'Time machine'], ['Gräbt gestern schon.', 'Already dug this yesterday.']),
  helper(12, 4, 'hole', ['Schwarzes Loch, handlich', 'Black hole, travel size'], ['Nicht in die Hosentasche stecken.', 'Do not keep in your pocket.']),
  helper(13, 0.8, 'column', ['Zweiter Kanal', 'Second canal'], ['Einfach drumherum graben. Genial.', 'Just dig around it. Genius.']),
]

// ───────────────────────── Gadgets ─────────────────────────
/** Devices you fire yourself. `at` is the heave that unlocks them, `dur` the seconds they stay on. */
export interface Gadget { id: string; name: T; text: T; at: number; cd: number; dur: number; aim: boolean }
export const GADGETS: Gadget[] = [
  { id: 'dynamite', at: 2, cd: 16, dur: 0, aim: true, name: ['Dynamit', 'Dynamite'], text: ['Großes Loch, sofort.', 'Big hole, right now.'] },
  { id: 'hose', at: 7, cd: 26, dur: 5, aim: true, name: ['Wasserwerfer', 'Fire hose'], text: ['Spült weg, worauf du zielst.', 'Washes away whatever you aim at.'] },
  { id: 'magnet', at: 14, cd: 45, dur: 0, aim: false, name: ['Riesenmagnet', 'Giant magnet'], text: ['Reißt Kisten, Fundstücke, Felsen und alles Besondere heraus.', 'Rips out crates, finds, rocks and everything special.'] },
  { id: 'ball', at: 24, cd: 32, dur: 1.2, aim: true, name: ['Abrissbirne', 'Wrecking ball'], text: ['Schwingt einmal quer durch den Hang.', 'Swings right across the bank.'] },
  { id: 'drill', at: 36, cd: 28, dur: 2, aim: true, name: ['Tiefenbohrer', 'Deep drill'], text: ['Von oben bis ganz nach unten.', 'From the top all the way down.'] },
  { id: 'dryer', at: 52, cd: 75, dur: 0, aim: false, name: ['Riesenföhn', 'Giant hair dryer'], text: ['Trocknet den ganzen Hang. Alles wird bröselig.', 'Dries the whole bank. Everything turns crumbly.'] },
  { id: 'fries', at: 70, cd: 50, dur: 8, aim: true, name: ['Tüte Pommes', 'Bag of chips'], text: ['Lockt 200 Möwen an. Sie nehmen auch Sand.', 'Attracts 200 seagulls. They will take sand too.'] },
  { id: 'laser', at: 95, cd: 85, dur: 4, aim: true, name: ['Satellitenlaser', 'Satellite laser'], text: ['Folgt deiner Maus. Bitte nicht auf das Schiff.', 'Follows your mouse. Not on the ship, please.'] },
  { id: 'button', at: 125, cd: 110, dur: 0, aim: false, name: ['Roter Knopf', 'Red button'], text: ['Löst drei zufällige Geräte aus. Oder das Licht.', 'Sets off three random gadgets. Or the lights.'] },
]

// ───────────────────────── Tools ─────────────────────────
export interface Tool { name: T; text: T; cost: number; grow: number; max: number }
export const TOOLS: Tool[] = [
  { name: ['Schaufel', 'Bucket'], text: ['Mehr Kraft pro Hub', 'More force per scoop'], cost: 8, grow: 1.17, max: 1e9 },
  { name: ['Motor', 'Engine'], text: ['Schneller baggern', 'Dig faster'], cost: 40, grow: 1.75, max: 20 },
  { name: ['Schaufelbreite', 'Bucket width'], text: ['Größere Fläche', 'Bigger area'], cost: 120, grow: 3.4, max: 12 },
  { name: ['Zugseil', 'Tow rope'], text: ['Stärkerer Ruck', 'Stronger heave'], cost: 90, grow: 2.6, max: 15 },
]

// ───────────────────────── Roles ─────────────────────────
export const ROLES: { name: T; text: T }[] = [
  { name: ['Baggerfahrer', 'Operator'], text: ['+40 % Kraft pro Hub', '+40% force per scoop'] },
  { name: ['Sprengmeister', 'Blaster'], text: ['Jeder 8. Hub sprengt', 'Every 8th scoop explodes'] },
  { name: ['Schatzsucher', 'Treasure hunter'], text: ['+30 % Münzen, doppelt so viele Fundstücke', '+30% coins, twice as many finds'] },
  { name: ['Kapitän', 'Captain'], text: ['+70 % Zugkraft, breitere Zone', '+70% heave, wider zone'] },
]

// ───────────────────────── Finds ─────────────────────────
export const FINDS: { name: T; text: T; icon: string }[] = [
  { icon: 'duck', name: ['Badeente', 'Rubber duck'], text: ['Eine von 29.000. Die anderen sind noch unterwegs.', 'One of 29,000. The rest are still out there.'] },
  { icon: 'clip', name: ['Rote Büroklammer', 'Red paperclip'], text: ['Tausche gegen Haus.', 'Will trade for a house.'] },
  { icon: 'boot', name: ['Linker Stiefel', 'Left boot'], text: ['Auf der MS Oopsie vermisst man ihn.', 'The MS Oopsie is missing one.'] },
  { icon: 'bone', name: ['Dinoknochen', 'Dinosaur bone'], text: ['Oder ein sehr altes Hähnchen.', 'Or a very old chicken.'] },
  { icon: 'phone', name: ['Unzerstörbares Handy', 'Indestructible phone'], text: ['Akku: noch 84 %.', 'Battery: still 84%.'] },
  { icon: 'bottle', name: ['Flaschenpost', 'Message in a bottle'], text: ['„Wir stecken auch fest.“', '“We are stuck too.”'] },
  { icon: 'key', name: ['Schiffsschlüssel', 'Ship keys'], text: ['Ach, DA waren die.', 'Oh, THERE they are.'] },
  { icon: 'map', name: ['Schatzkarte', 'Treasure map'], text: ['Das X markiert genau diese Stelle.', 'The X marks this exact spot.'] },
  { icon: 'fork', name: ['Goldene Gabel', 'Golden fork'], text: ['Der Löffel des Praktikanten ist neidisch.', 'The intern\'s spoon is jealous.'] },
  { icon: 'hat', name: ['Kapitänsmütze', 'Captain\'s hat'], text: ['Größe: übertrieben.', 'Size: exaggerated.'] },
  { icon: 'cube', name: ['Ewiger Eiswürfel', 'Eternal ice cube'], text: ['Schmilzt aus Prinzip nicht.', 'Refuses to melt on principle.'] },
  { icon: 'skate', name: ['Schlittschuh', 'Ice skate'], text: ['Gehörte einem Pinguin mit Ehrgeiz.', 'Belonged to an ambitious penguin.'] },
  { icon: 'fish', name: ['Tiefkühlfisch', 'Frozen fish'], text: ['Er blinzelt.', 'It just blinked.'] },
  { icon: 'idol', name: ['Kleines Götzenbild', 'Small idol'], text: ['Keine rollende Kugel. Noch nicht.', 'No rolling boulder. Yet.'] },
  { icon: 'banana', name: ['Ur-Banane', 'Ancient banana'], text: ['Zum Größenvergleich.', 'For scale.'] },
  { icon: 'feather', name: ['Papageienfeder', 'Parrot feather'], text: ['Kitzelt und petzt.', 'Tickles and tattles.'] },
  { icon: 'mask', name: ['Holzmaske', 'Wooden mask'], text: ['Guckt immer in deine Richtung.', 'Always looks your way.'] },
  { icon: 'cheese', name: ['Käse von 1652', 'Cheese from 1652'], text: ['Mindestens haltbar bis 1653.', 'Best before 1653.'] },
  { icon: 'mouse', name: ['Pensionierte Maus', 'Retired mouse'], text: ['Hat ausgesorgt.', 'Set for life.'] },
  { icon: 'grater', name: ['Heilige Reibe', 'Holy grater'], text: ['Ihretwegen gab es Kriege. Mit Nudeln.', 'Wars were fought over it. With pasta.'] },
  { icon: 'flag', name: ['Fahne', 'Flag'], text: ['Weht. Ohne Wind. Verdächtig.', 'Waving. No wind. Suspicious.'] },
  { icon: 'golf', name: ['Golfball', 'Golf ball'], text: ['Der längste Abschlag der Geschichte.', 'The longest drive in history.'] },
  { icon: 'ufo', name: ['Sehr kleines UFO', 'Very small UFO'], text: ['Der Pilot steckt auch fest.', 'The pilot is stuck as well.'] },
  { icon: 'goose', name: ['Goldene Gans', 'Golden goose'], text: ['Sie hat DICH gefunden.', 'She found YOU.'] },
]

// ───────────────────────── Achievements ─────────────────────────
export const ACHS: { id: string; name: T; text: T }[] = [
  { id: 'm2', name: ['Es bewegt sich!', 'It moved!'], text: ['Befreie die ersten 2 Meter', 'Free the first 2 metres'] },
  { id: 'm20', name: ['Nasenspitze', 'Tip of the nose'], text: ['Befreie 20 Meter', 'Free 20 metres'] },
  { id: 'm80', name: ['Bug frei', 'Bow clear'], text: ['Befreie 80 Meter', 'Free 80 metres'] },
  { id: 'm160', name: ['Aufgetaut', 'Thawed out'], text: ['Befreie 160 Meter', 'Free 160 metres'] },
  { id: 'm240', name: ['Über den Berg', 'Over the hump'], text: ['Befreie 240 Meter', 'Free 240 metres'] },
  { id: 'm320', name: ['Käse gegessen', 'Hard cheese'], text: ['Befreie 320 Meter', 'Free 320 metres'] },
  { id: 'm400', name: ['Unaufhaltsam', 'Unstoppable'], text: ['Befreie das ganze Schiff', 'Free the whole ship'] },
  { id: 'cell1k', name: ['Sandkasten', 'Sandbox'], text: ['Räume 1.000 Brocken weg', 'Clear 1,000 chunks'] },
  { id: 'cell25k', name: ['Düne bezwungen', 'Dune done'], text: ['Räume 25.000 Brocken weg', 'Clear 25,000 chunks'] },
  { id: 'cell150k', name: ['Sahara light', 'Sahara lite'], text: ['Räume 150.000 Brocken weg', 'Clear 150,000 chunks'] },
  { id: 'chain15', name: ['Dominoeffekt', 'Domino effect'], text: ['Kette von 15 Explosionen oder Rissen', 'Chain 15 blasts or cracks'] },
  { id: 'chain60', name: ['Das war Absicht', 'Totally on purpose'], text: ['Kette von 60 Explosionen oder Rissen', 'Chain 60 blasts or cracks'] },
  { id: 'perfect10', name: ['Rhythmus im Blut', 'Got rhythm'], text: ['10-mal perfekt gezogen', '10 perfect heaves'] },
  { id: 'perfect100', name: ['Hau-ruck-Legende', 'Heave-ho legend'], text: ['100-mal perfekt gezogen', '100 perfect heaves'] },
  { id: 'intern50', name: ['Fachkräftemangel', 'Staff shortage'], text: ['Stelle 50 Praktikanten ein', 'Hire 50 interns'] },
  { id: 'zoo', name: ['Streichelzoo', 'Petting zoo'], text: ['Je 10 Biberkolonien, Maulwürfe und Wale', '10 each of beavers, moles and whales'] },
  { id: 'gad50', name: ['Knöpfchendrücker', 'Button pusher'], text: ['Setze 50-mal ein Gerät ein', 'Use a gadget 50 times'] },
  { id: 'gad500', name: ['Bedienungsanleitung verlegt', 'Lost the manual'], text: ['Setze 500-mal ein Gerät ein', 'Use a gadget 500 times'] },
  { id: 'queue40', name: ['Stauweltmeister', 'Traffic champion'], text: ['40 Boote im Stau', '40 boats waiting'] },
  { id: 'find8', name: ['Fundbüro', 'Lost and found'], text: ['8 verschiedene Fundstücke', '8 different finds'] },
  { id: 'find24', name: ['Museumsreif', 'Museum quality'], text: ['Alle 24 Fundstücke', 'All 24 finds'] },
  { id: 'goose', name: ['Frieden mit der Gans', 'Peace with the goose'], text: ['Hol den Geldsack zurück', 'Get the money bag back'] },
  { id: 'duck25', name: ['Entenflüsterer', 'Duck whisperer'], text: ['Fange 25 goldene Enten', 'Catch 25 golden ducks'] },
  { id: 'crew4', name: ['Volle Besetzung', 'Full crew'], text: ['Grabt zu viert', 'Dig with four players'] },
]
