<script lang="ts">
  import { onMount } from 'svelte'
  import { SHIP_NAME } from '../sim/content'
  import { isBoss, lapOf, metersFree, obstacle, zone } from '../sim/sim'
  import Gadgets from './Gadgets.svelte'
  import ShipMap from './ShipMap.svelte'
  import { NODES, nodeCost, nodeOpen } from '../sim/tree'
  import { dur } from '../sim/format'
  import { game, type Panel } from './game.svelte'
  import Heave from './Heave.svelte'
  import Icon from './Icon.svelte'
  import Panels from './Panels.svelte'
  import Sheet from './Sheet.svelte'
  import Shop from './Shop.svelte'
  import Tree from './Tree.svelte'
  const t = game.t
  const touch = matchMedia('(pointer: coarse)').matches
  let host: HTMLDivElement
  let play = $state<HTMLDivElement>()
  let pop = $state(false)
  onMount(() => {
    document.documentElement.lang = game.lang
    void game.start(host)
    if (import.meta.env.DEV || location.search.includes('debug')) (window as unknown as { game: typeof game }).game = game
  })
  $effect(() => {
    if (!play) return
    const el = play
    const fit = () => { const r = el.getBoundingClientRect(); game.scene?.setArea(r.left, r.top, r.width, r.height) }
    const ro = new ResizeObserver(fit)
    ro.observe(el); fit()
    return () => ro.disconnect()
  })
  $effect(() => { if (game.bump) { pop = true; const id = setTimeout(() => (pop = false), 180); return () => clearTimeout(id) } })
  const ready = $derived.by(() => { void game.rev; if (!game.ready) return 0; return NODES.filter((n) => { const l = game.s.tree[n.id] ?? 0; return l < n.max && nodeOpen(n, game.s.tree) && (n.cur === 'b' ? game.s.bolts : game.s.memes) >= nodeCost(n, l) }).length })
  const open = (p: Panel) => { game.panel = game.panel === p ? null : p }
  function key(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
    if (e.key === 'Escape') { game.panel = null; if (game.scene) game.scene.aim = null; return }
    if (e.repeat || e.ctrlKey || e.metaKey) return
    if (e.code === 'Space' && !game.panel) { e.preventDefault(); game.pull() }
    else if (/^Digit[1-9]$/.test(e.code) && !game.panel) game.gadget(+e.code.slice(5) - 1, true)
    else if (e.key === 't') open('tree')
    else if (e.key === 'f') open('finds')
  }
  const LOST: Record<string, readonly [string, string]> = {
    connecting: ['Verbinde mit der Baustelle …', 'Connecting to the site …'],
    lost: ['Verbindung weg. Ich versuche es weiter.', 'Connection lost. Still trying.'],
    full: ['Auf dieser Baustelle graben schon vier.', 'Four people are already digging here.'],
    missing: ['Diese Baustelle gibt es nicht. Stimmt der Code?', 'There is no such site. Is the code right?'],
    idle: ['Du warst lange weg oder spielst in einem anderen Fenster.', 'You were away for a while or are playing in another window.'],
  }
</script>

<svelte:window onkeydown={key} onpointerdown={() => game.sound.unlock()} oncontextmenu={(e) => { if ((e.target as HTMLElement).tagName === 'CANVAS') e.preventDefault() }} />
<div class="root">
  <div class="canvas" bind:this={host}></div>
  {#if game.ready}
    {@const need = Math.ceil(game.s.total * game.d.need)}
    <div class="play" bind:this={play}>
      <div class="top">
        <div class="till">
          <div class="coins sten num"><span class={['ic', pop && 'pop']} style="display:block"><Icon k="coin" /></span>{game.f(game.s.coins)}</div>
          <div class="sub num"><span>{game.f(game.s.rate)}/s</span><span><Icon k="bolt" /> {game.f(game.s.bolts)}</span>{#if game.s.fame > 0}<span><Icon k="meme" /> {game.f(game.s.memes)}</span>{/if}</div>
        </div>
        <div class="ship">
          <div class="row"><h2 class="sten">{SHIP_NAME}</h2><strong class="num">{metersFree(game.s.stage)} / 400 m</strong></div>
          <ShipMap />
          <div class="row"><strong>{isBoss(game.s.stage) && game.s.phase !== 'sail' ? t(obstacle(game.s.stage)) : t(zone(game.s.stage).name)}{lapOf(game.s.stage) ? ` ${lapOf(game.s.stage) + 1}` : ''}</strong><span>{t(['Stau', 'Queue'])} {Math.floor(game.s.queue)}/{game.d.qcap}</span></div>
          <div class="bar"><i style="transform:scaleX({game.s.phase === 'dig' || game.s.phase === 'arrive' ? Math.min(1, game.s.cleared / Math.max(1, need)) : 1})"></i></div>
          <div class="row"><span>{game.s.phase === 'sail' ? t(['Freie Fahrt!', 'All clear!']) : game.s.phase === 'ruck' ? t(['Es bewegt sich!', 'It is moving!']) : game.s.cleared >= need ? t(['Bereit zum Ziehen', 'Ready to heave']) : `${t(['Noch', 'Still'])} ${need - game.s.cleared} ${t(['Brocken bis zum Ruck', 'chunks until the heave'])}`}</span></div>
        </div>
      </div>
      <div class="bottom">
        {#if game.sim.canPull}<Heave />
        {:else if game.s.stats.cells < 6 && game.s.phase === 'dig'}<div class="tip">{t([touch ? 'Halte den Finger auf den Sand und grab das Schiff frei' : 'Halte die Maus auf dem Sand gedrückt und grab das Schiff frei', 'Press and hold on the sand to dig the ship free'])}</div>
        {:else if game.s.stats.heaves === 1 && ready > 0 && !game.panel}<div class="tip">{t(['Du hast Schrauben! Öffne den Skilltree', 'You have bolts! Open the skill tree'])}</div>{/if}
        {#if game.aim !== null}<div class="tip">{t(['Klick auf die Stelle im Hang', 'Click the spot on the bank'])}</div>{/if}
        {#key game.radio.id}{#if game.radio.text}<div class="radio">{game.radio.text}</div>{/if}{/key}
        <Gadgets />
        <nav class="nav">
          <button class={[(ready > 0) && 'hot']} onclick={() => open('tree')} aria-label={t(['Skilltree', 'Skill tree'])}><Icon k="tree" /><span>{t(['Skilltree', 'Skill tree'])}</span>{#if ready}<em class="num">{ready}</em>{/if}</button>
          <button onclick={() => open('finds')} aria-label={t(['Fundbüro', 'Lost and found'])}><Icon k="box" /><span>{t(['Fundbüro', 'Lost and found'])}</span></button>
          <button onclick={() => open('coop')} aria-label={t(['Zusammen graben', 'Dig together'])}><Icon k="crew" /><span>{game.code ?? t(['Koop', 'Co-op'])}</span>{#if game.code}<em style="background:var(--teal)">{game.peers.length}/4</em>{/if}</button>
          <button onclick={() => open('settings')} aria-label={t(['Einstellungen', 'Settings'])}><Icon k="gear" /></button>
        </nav>
      </div>
    </div>
    <Shop />
    {#if game.panel === 'tree'}<Tree />{:else if game.panel}<Panels />{/if}
    {#if game.code && game.status !== 'ok'}
      <Sheet title={t(['Baustelle', 'Site']) + ' ' + game.code} close={() => game.solo()}>
        <p>{t(LOST[game.status]!)}</p>
        <div class="line">{#if game.status !== 'connecting' && game.status !== 'missing'}<button class="btn" onclick={() => game.code && game.join(game.code)}>{t(['Neu verbinden', 'Reconnect'])}</button>{/if}<button class="btn plain" onclick={() => game.solo()}>{t(['Allein spielen', 'Play solo'])}</button></div>
      </Sheet>
    {:else if game.finale}
      <Sheet title={t(['Das Schiff ist frei!', 'The ship is free!'])} close={() => (game.finale = false)}>
        <p style="font-size:20px">{t(['400 Meter. Ihr habt es wirklich getan. Der Kanal feiert, der Stau löst sich auf, und der Praktikant bekommt einen richtigen Löffel.', '400 metres. You actually did it. The canal is cheering, the queue is moving and the intern gets a proper spoon.'])}</p>
        <div class="achs"><div class="got"><strong>{dur(game.s.stats.time, game.lang)}</strong>{t(['gebaggert', 'spent digging'])}</div><div class="got"><strong>{game.f(game.s.stats.cells)}</strong>{t(['Brocken geräumt', 'chunks cleared'])}</div><div class="got"><strong>{game.f(game.s.stats.gadgets)}</strong>{t(['Geräte eingesetzt', 'gadgets used'])}</div><div class="got"><strong>{game.s.finds.filter((n) => n > 0).length}/24</strong>{t(['Fundstücke', 'finds'])}</div></div>
        <p>{t(['Drei Minuten später meldet der Kapitän: „Ihr werdet lachen.“ Wer mag, gräbt weiter. Der Sand ist jetzt härter, alles andere bleibt dir.', 'Three minutes later the captain calls: “You are going to laugh.” Keep digging if you like. The sand is tougher now, everything else stays yours.'])}</p>
        <button class="btn" onclick={() => (game.finale = false)}>{t(['Nicht schon wieder', 'Not again'])}</button>
      </Sheet>
    {:else if game.away}
      <Sheet title={t(['Willkommen zurück', 'Welcome back'])} close={() => (game.away = null)}>
        <p>{t(['Deine Helfer haben', 'Your helpers kept going for'])} {dur(game.away.sec, game.lang)} {t(['weitergemacht. Der Praktikant hat nur zweimal gefragt, wo du bist.', '. The intern only asked twice where you were.'])}</p>
        <p class="sten" style="font-size:38px;line-height:1"><Icon k="coin" /> +{game.f(game.away.coins)}</p>
        <button class="btn" onclick={() => (game.away = null)}>{t(['Weiter baggern', 'Keep digging'])}</button>
      </Sheet>
    {/if}
  {/if}
  <div class="toasts" aria-live="polite">{#each game.toasts as x (x.id)}<div class={['toast', (x.tone === 'bad') && 'bad']}>{#if x.icon}<Icon k={x.icon} cls="" />{/if}<div><strong class="sten">{x.title}</strong>{x.text}</div></div>{/each}</div>
</div>
