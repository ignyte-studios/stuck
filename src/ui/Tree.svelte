<script lang="ts">
  import { ARMS, NODES, nodeCost, nodeOpen, nodeText, type Node } from '../sim/tree'
  import { game } from './game.svelte'
  import Icon from './Icon.svelte'
  const HUE = ['#e9a92f', '#4fa3d8', '#e5573a', '#3fb3a0', '#c58cff', '#ff8fb0']
  const pos = (n: { arm: number; ring: number; side: number }) => {
    const a = (-90 + n.arm * 60) * (Math.PI / 180), r = 84 + n.ring * 112
    const s = n.side * 86
    return { x: Math.cos(a) * r - Math.sin(a) * s, y: Math.sin(a) * r + Math.cos(a) * s }
  }
  const P = new Map(NODES.map((n) => [n.id, pos(n)]))
  const at = (id: string, arm: number) => P.get(id) ?? { x: Math.cos((-90 + arm * 60) * Math.PI / 180) * 62, y: Math.sin((-90 + arm * 60) * Math.PI / 180) * 62 }
  const lvl = (id: string) => game.s.tree[id] ?? 0
  const near = (n: Node) => lvl(n.id) > 0 || nodeOpen(n, game.s.tree) || n.from.some((f) => { const p = NODES.find((k) => k.id === f); return p && nodeOpen(p, game.s.tree) })
  const canBuy = (n: Node) => lvl(n.id) < n.max && nodeOpen(n, game.s.tree) && (n.cur === 'b' ? game.s.bolts : game.s.memes) >= nodeCost(n, lvl(n.id))
  let sel = $state<Node | null>(null)
  let view = $state({ x: 0, y: 0, k: 1 })
  let w = $state(1), h = $state(1)
  let drag: { x: number; y: number; vx: number; vy: number; moved: boolean } | null = null
  const pts = new Map<number, { x: number; y: number }>()
  let pinch = 0
  $effect(() => { view.k = Math.min(1.05, Math.max(0.42, Math.min(w, h) / 1000)) })
  const own = $derived.by(() => { void game.rev; return Object.values(game.s.tree).reduce((a, b) => a + b, 0) })
  const all = NODES.reduce((a, n) => a + n.max, 0)
  function buy(n: Node) { sel = n; if (canBuy(n)) game.act({ a: 'node', id: n.id }) }
  function down(e: PointerEvent) { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false }; pinch = 0 }
  function move(e: PointerEvent) {
    if (!pts.has(e.pointerId) || !drag) return
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pts.size === 2) { const [a, b] = [...pts.values()] as [{ x: number; y: number }, { x: number; y: number }]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoom(d / pinch); pinch = d; drag.moved = true; return }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) > 6) drag.moved = true
    if (drag.moved) { view.x = drag.vx + dx; view.y = drag.vy + dy }
  }
  function up(e: PointerEvent) { pts.delete(e.pointerId); pinch = 0; if (!pts.size) setTimeout(() => (drag = null)) }
  function zoom(f: number) { const k = Math.min(2, Math.max(0.3, view.k * f)); view.x *= k / view.k; view.y *= k / view.k; view.k = k }
</script>

<svelte:window onpointermove={move} onpointerup={up} onpointercancel={up} />
<div class="treev" role="dialog" aria-modal="true" aria-label={game.t(['Skilltree', 'Skill tree'])} bind:clientWidth={w} bind:clientHeight={h}>
  <svg class="map" role="presentation" onpointerdown={down} onwheel={(e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0012)) }}>
    <g transform="translate({w / 2 + view.x} {h / 2 + view.y}) scale({view.k})">
      {#each [196, 308, 420, 532, 644, 756, 868] as r}<circle {r} fill="none" stroke="#f7f3e8" stroke-opacity=".07" stroke-width="2" />{/each}
      {#each NODES as n}{#each n.from as f}
        {@const a = at(f, n.arm)}{@const b = P.get(n.id)!}
        {#if near(n)}
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={lvl(n.id) ? HUE[n.arm] : '#4d737c'} stroke-width={lvl(n.id) ? 8 : 4} stroke-linecap="round" />
          {#if lvl(n.id)}<line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#14252b" stroke-opacity=".4" stroke-width="8" stroke-dasharray="2 9" />{/if}
        {/if}
      {/each}{/each}
      <g>
        {#each Array(8) as _, i}<line x2={Math.cos(i * Math.PI / 4 + 0.39) * 62} y2={Math.sin(i * Math.PI / 4 + 0.39) * 62} stroke="#b87a33" stroke-width="9" stroke-linecap="round" />{/each}
        <circle r="40" fill="none" stroke="#8a5a2c" stroke-width="12" /><circle r="13" fill="#e0a92f" stroke="#14252b" stroke-width="3" />
      </g>
      {#each ARMS as arm, i}
        {@const p = pos({ arm: i, ring: 7.9, side: 0 })}
        <text x={p.x} y={p.y} text-anchor="middle" dominant-baseline="middle" fill={HUE[i]} class="sten" font-size="40">{game.t(arm)}</text>
      {/each}
      {#each NODES as n (n.id)}
        {@const p = P.get(n.id)!}{@const l = lvl(n.id)}{@const open = nodeOpen(n, game.s.tree)}{@const r = n.key ? 31 : 24}{@const can = canBuy(n)}
        {#if near(n)}
          <g class={['nodeg', can && 'can']} transform="translate({p.x} {p.y})" role="button" tabindex="0" aria-label="{game.t(n.name)}, {l}/{n.max}"
            onpointerup={() => { if (!drag?.moved) buy(n) }} onpointerenter={(e) => { if (e.pointerType === 'mouse') sel = n }}
            onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); buy(n) } }} onfocus={() => (sel = n)}>
            <circle r={r + 12} fill="transparent" />
            <circle class="rim" {r} fill={l ? HUE[n.arm] : open ? '#1c5563' : '#123f4b'} stroke={can ? '#ffc928' : l >= n.max ? '#f7f3e8' : l ? '#14252b' : '#4d737c'} stroke-width={can ? 6 : 4} stroke-dasharray={n.cur === 'm' && !l ? '7 4' : undefined} />
            {#if n.cur === 'm'}<circle {r} fill="none" stroke="#c58cff" stroke-width="2" stroke-opacity=".9" transform="scale(1.2)" />{/if}
            <text y="6" font-size="18" style="fill:{l ? '#14252b' : '#f7f3e8'}">{open || l ? `${l}/${n.max}` : '?'}</text>
            {#if open || l}<text y={r + 19} font-size="15">{game.t(n.name)}</text>{/if}
          </g>
        {/if}
      {/each}
    </g>
  </svg>
  <div class="bar2">
    <div class="purse sten num"><span><Icon k="bolt" /> {game.f(game.s.bolts)}</span>{#if game.s.fame > 0}<span><Icon k="meme" /> {game.f(game.s.memes)}</span>{/if}<span class="muted" style="font-size:18px;align-self:center">{own}/{all}</span></div>
    <button class="x" onclick={() => (game.panel = null)} aria-label={game.t(['Schließen', 'Close'])}>×</button>
  </div>
  <div class="card">
    {#if sel}
      {@const l = lvl(sel.id)}{@const open = nodeOpen(sel, game.s.tree) || l > 0}
      <div><h3 class="sten">{open ? game.t(sel.name) : game.t(['Noch verdeckt', 'Still hidden'])}</h3><p>{open ? game.t(nodeText(sel)) : game.t(['Schalte zuerst einen Knoten davor frei.', 'Unlock a node before it first.'])}</p></div>
      {#if open}
        {#if l >= sel.max}<strong>{game.t(['Fertig ausgebaut', 'Maxed out'])}</strong>
        {:else}<button class="btn num" disabled={!canBuy(sel)} onclick={() => sel && buy(sel)}><Icon k={sel.cur === 'b' ? 'bolt' : 'meme'} /> {game.f(nodeCost(sel, l))}</button>{/if}
      {/if}
    {:else}
      <p style="grid-column:1/-1">{game.t(['Jeder Ruck bringt Schrauben, jedes Hindernis Memes. Gib sie hier aus.', 'Every heave brings bolts, every obstacle brings memes. Spend them here.'])}</p>
    {/if}
  </div>
</div>
