<script lang="ts">
  import { ACHS, FINDS, QUEUE, ROLES } from '../sim/content'
  import { boats, metersFree } from '../sim/sim'
  import { dur } from '../sim/format'
  import { LocalSession, createSite } from '../net/session'
  import { CODE_RE, cleanName } from '../net/protocol'
  import { loadState } from '../sim/sim'
  import { game } from './game.svelte'
  import Icon from './Icon.svelte'
  import Sheet from './Sheet.svelte'
  const t = game.t
  let find = $state(0)
  let code = $state('')
  let busy = $state(false)
  let error = $state('')
  let copied = $state('')
  let save = $state('')
  let wipe = $state(false)
  const css = (n: number) => '#' + n.toString(16).padStart(6, '0')
  async function open(copy: boolean) {
    busy = true; error = ''
    try { const c = await createSite(copy ? game.session.sim.s : null); game.join(c) }
    catch { error = t(['Der Server antwortet nicht. Versuche es gleich noch einmal.', 'The server is not responding. Try again in a moment.']) }
    busy = false
  }
  function join(c: string) {
    const k = c.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (!CODE_RE.test(k)) { error = t(['Der Code hat sechs Zeichen, zum Beispiel KQ7XPM.', 'The code has six characters, for example KQ7XPM.']); return }
    error = ''; game.join(k)
  }
  async function copy(text: string, what: string) { try { await navigator.clipboard.writeText(text); copied = what; setTimeout(() => (copied = ''), 1800) } catch { save = text } }
  function setName(v: string) { game.prefs.name = cleanName(v); game.savePrefs() }
  function role(k: number) { game.prefs.role = k; game.savePrefs(); game.act({ a: 'role', k }) }
  function load() {
    try { const s = loadState(JSON.parse(decodeURIComponent(escape(atob(save.trim()))))); if (game.code) game.solo(); game.session.close(); LocalSession.write(s); location.reload() }
    catch { error = t(['Das ist kein gültiger Spielstand.', 'This is not a valid save.']) }
  }
</script>

{#snippet roles()}
  <div class="field"><strong>{t(['Deine Rolle', 'Your role'])}</strong>
    <div class="roles">{#each ROLES as r, k}<button class={[(game.prefs.role === k) && 'sel']} aria-pressed={game.prefs.role === k} onclick={() => role(k)}><strong>{t(r.name)}</strong>{t(r.text)}</button>{/each}</div>
  </div>
{/snippet}

{#if game.panel === 'finds'}
  <Sheet title={t(['Fundbüro', 'Lost and found'])}>
    <p>{t(['Jedes neue Fundstück bringt 3 % mehr Münzen, jeder Erfolg auch.', 'Every new find adds 3% coins, and so does every achievement.'])}</p>
    <div class="toast" style="animation:none"><Icon k={game.s.finds[find] ? FINDS[find]!.icon : 'box'} cls="" /><div>
      {#if game.s.finds[find]}<strong class="sten">{t(FINDS[find]!.name)}</strong>{t(FINDS[find]!.text)}{:else}<strong class="sten">???</strong>{t(['Liegt noch irgendwo im Sand.', 'Still somewhere in the sand.'])}{/if}</div></div>
    <div class="finds">{#each FINDS as x, i}<button class={[(!game.s.finds[i]) && 'no', (find === i) && 'sel']} onclick={() => (find = i)}><Icon k={x.icon} cls="" />{game.s.finds[i] ? t(x.name) : '???'}</button>{/each}</div>
    <h2 class="sten">{t(['Im Stau hinter dir', 'In the queue behind you'])} {boats(game.s.stage)}/{QUEUE.length}</h2>
    <p>{t(['Alle vier Hau-rucks kommt jemand dazu. Jeder zahlt 2 % mehr Münzen, nur damit es weitergeht.', 'Someone joins every four heaves. Each one pays 2% extra coins just to get moving.'])}</p>
    <div class="achs">{#each QUEUE.slice(0, boats(game.s.stage)).reverse() as q}<div class="boat"><strong>{q[0]}</strong>{t(q[1])}</div>{/each}</div>
    <h2 class="sten">{t(['Erfolge', 'Achievements'])} {game.s.ach.length}/{ACHS.length}</h2>
    <div class="achs">{#each ACHS as a}<div class={[(game.s.ach.includes(a.id)) && 'got']}><strong>{t(a.name)}</strong>{t(a.text)}</div>{/each}</div>
  </Sheet>
{:else if game.panel === 'coop'}
  <Sheet title={t(['Zusammen graben', 'Dig together'])}>
    {#if !__COOP__}
      <p>{t(['Diese Vorschau läuft nur allein. Koop für bis zu vier Spieler gibt es in der Version auf Cloudflare.', 'This preview is solo only. Co-op for up to four players comes with the version on Cloudflare.'])}</p>
      {@render roles()}
    {:else if game.code}
      <div class="line" style="justify-content:space-between"><div><div>{t(['Code für deine Freunde', 'Code for your friends'])}</div><div class="code sten">{game.code}</div></div><button class="btn" onclick={() => copy(location.origin + '/#' + game.code, 'link')}>{copied === 'link' ? t(['Kopiert', 'Copied']) : t(['Link kopieren', 'Copy link'])}</button></div>
      <div class="canals">{#each game.peers as p}<div class="peer"><i style="background:{css(p.color)}"></i><strong>{p.name}</strong><span class="muted">{t(ROLES[p.role]!.name)}</span></div>{/each}</div>
      <p>{t(['Teambonus', 'Team bonus'])}: +{Math.round((game.d.team - 1) * 100)} %. {t(['Kasse und Skilltree gehören allen. Zieht gleichzeitig für den Sync-Bonus.', 'The till and skill tree belong to everyone. Heave together for the sync bonus.'])}</p>
      {@render roles()}
      <button class="btn plain" onclick={() => game.solo()}>{t(['Zurück zu meiner Solo-Baustelle', 'Back to my solo site'])}</button>
    {:else}
      <label class="field"><strong>{t(['Dein Name', 'Your name'])}</strong><input type="text" id="name" maxlength="16" value={game.prefs.name} onchange={(e) => setName(e.currentTarget.value)} /></label>
      {@render roles()}
      <div class="field"><strong>{t(['Neue gemeinsame Baustelle', 'New shared site'])}</strong><div class="line">
        <button class="btn" disabled={busy} onclick={() => open(false)}>{t(['Von vorn anfangen', 'Start fresh'])}</button>
        <button class="btn plain" disabled={busy} onclick={() => open(true)}>{t(['Mit Kopie meines Spielstands', 'With a copy of my save'])}</button></div></div>
      <form class="field" onsubmit={(e) => { e.preventDefault(); join(code) }}><label for="code"><strong>{t(['Einem Freund beitreten', 'Join a friend'])}</strong></label><div class="line" style="flex-wrap:nowrap"><input type="text" id="code" bind:value={code} maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="KQ7XPM" /><button class="btn">{t(['Beitreten', 'Join'])}</button></div></form>
      {#if game.prefs.sites.length}<div class="field"><strong>{t(['Letzte Baustellen', 'Recent sites'])}</strong><div class="line">{#each game.prefs.sites as c}<button class="btn plain" onclick={() => join(c)}>{c}</button>{/each}</div></div>{/if}
    {/if}
    {#if error}<p role="alert"><strong>{error}</strong></p>{/if}
  </Sheet>
{:else if game.panel === 'settings'}
  <Sheet title={t(['Einstellungen', 'Settings'])}>
    <div class="line"><div class="seg">{#each ['de', 'en'] as const as l}<button class={[(game.lang === l) && 'on']} onclick={() => { game.prefs.lang = l; document.documentElement.lang = l; game.savePrefs() }}>{l === 'de' ? 'Deutsch' : 'English'}</button>{/each}</div></div>
    <label class="field"><strong>{t(['Lautstärke', 'Volume'])}</strong><input type="range" min="0" max="1" step="0.05" bind:value={game.prefs.volume} oninput={() => { game.sound.unlock(); game.savePrefs() }} onchange={() => game.sound.coin()} /></label>
    <label class="check"><input type="checkbox" bind:checked={game.prefs.hover} onchange={() => game.savePrefs()} />{t(['Dauerbaggern: Der Bagger folgt der Maus, ohne dass du drückst', 'Hands-free digging: the digger follows the mouse without holding the button'])}</label>
    <label class="check"><input type="checkbox" bind:checked={game.prefs.calm} onchange={() => game.savePrefs()} />{t(['Ruhiges Bild: kein Wackeln, weniger Partikel', 'Calm picture: no shaking, fewer particles'])}</label>
    {#if game.sim.has('autobuy')}<label class="check"><input type="checkbox" checked={game.s.autobuy} onchange={(e) => game.act({ a: 'autobuy', on: e.currentTarget.checked })} />{t(['Die Buchhalterin kauft Maschinen', 'The accountant buys machines'])}</label>{/if}
    <div class="achs">
      <div class="got"><strong>{metersFree(game.s.stage)} m</strong>{t(['Schiff befreit', 'of ship freed'])}</div>
      <div class="got"><strong>{game.f(game.s.stats.cells)}</strong>{t(['Brocken geräumt', 'chunks cleared'])}</div>
      <div class="got"><strong>{game.f(game.s.stats.chain)}</strong>{t(['längste Kette', 'longest chain'])}</div>
      <div class="got"><strong>{dur(game.s.stats.time, game.lang)}</strong>{t(['gebaggert', 'spent digging'])}</div>
    </div>
    <div class="field"><strong>{t(['Spielstand', 'Save'])}</strong>
      <textarea rows="3" id="save" bind:value={save} placeholder={t(['Zum Laden hier einfügen', 'Paste here to load'])}></textarea>
      <div class="line"><button class="btn plain" onclick={() => { save = btoa(unescape(encodeURIComponent(JSON.stringify(game.session.sim.s)))); void copy(save, 'save') }}>{copied === 'save' ? t(['Kopiert', 'Copied']) : t(['Exportieren', 'Export'])}</button><button class="btn plain" disabled={!save.trim()} onclick={load}>{t(['Laden', 'Load'])}</button>
        {#if !game.code}<button class="btn bad" onclick={() => { if (!wipe) { wipe = true; return } game.session.close(); LocalSession.wipe(); location.reload() }}>{wipe ? t(['Wirklich alles löschen', 'Really delete everything']) : t(['Solo-Spielstand löschen', 'Delete solo save'])}</button>{/if}</div></div>
    {#if error}<p role="alert"><strong>{error}</strong></p>{/if}
  </Sheet>
{/if}
