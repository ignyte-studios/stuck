<script lang="ts">
  import { MACHINES, TOOLS } from '../sim/content'
  import { milestone, nextMilestone } from '../sim/sim'
  import { game } from './game.svelte'
  import Icon from './Icon.svelte'
  const PAINT = ['#8a5a1c', '#23507f', '#2a7d78', '#7a4a2a', '#a5382a', '#2f5f86', '#5a4a86', '#1f6b5c']
  const steps = [1, 10, 0]
  const count = (kind: 'tool' | 'mach', k: number) => {
    const can = game.sim.affordable(kind, k)
    if (!game.buyN) return Math.max(1, can)
    return kind === 'tool' ? Math.min(game.buyN, Math.max(1, TOOLS[k]!.max - game.s.tools[k]!)) : game.buyN
  }
  const shown = $derived.by(() => { void game.rev; let n = 0; game.s.machines.forEach((c, i) => { if (c > 0) n = i + 1 }); while (n < MACHINES.length && game.s.stats.earned > MACHINES[n]!.cost * 0.5 && n < 8) { if (game.s.machines[n]! === 0 && game.s.coins < MACHINES[n]!.cost * 0.4) break; n++ } return Math.max(1, n) })
  const pct = (v: number) => Math.round(v * 100) + ' %'
  const toolNow = (k: number) => {
    const d = game.d
    return k === 0 ? `${game.f(d.scoop)} ${game.t(['Kraft pro Hub', 'force per scoop'])}`
      : k === 1 ? `${d.perSec.toFixed(1).replace('.', game.lang === 'de' ? ',' : '.')} ${game.t(['Hübe pro Sekunde', 'scoops per second'])}`
      : k === 2 ? `${game.t(['Radius', 'Radius'])} ${d.radius.toFixed(1).replace('.', game.lang === 'de' ? ',' : '.')}`
      : `${pct(d.pull)} ${game.t(['Zugkraft', 'heave force'])}`
  }
</script>

<aside class="shop">
  <div class="head">
    <h3 class="sten">{game.t(['Ausrüstung', 'Equipment'])}</h3>
    <div class="seg" role="group" aria-label={game.t(['Kaufmenge', 'Buy amount'])}>
      {#each steps as n}<button class={[(game.buyN === n) && 'on']} aria-pressed={game.buyN === n} onclick={() => (game.buyN = n)}>{n ? '×' + n : 'Max'}</button>{/each}
    </div>
  </div>
  <div class="stack">
    {#each TOOLS as tool, k}
      {@const own = game.s.tools[k] ?? 0}
      {@const full = own >= tool.max}
      {@const n = count('tool', k)}
      {@const cost = game.sim.toolCost(k, n)}
      <button class="crate" style="--paint:#c07a14" disabled={full || game.s.coins < cost} onclick={() => game.act({ a: 'tool', k, n })}>
        <span><span class="nm sten">{game.t(tool.name)}</span><small>{toolNow(k)}</small></span>
        <span><span class="lv sten num">{own}</span><span class="pr num" style="display:block">{full ? 'Max' : `${n > 1 ? '×' + n + '  ' : ''}${game.f(cost)}`}</span></span>
      </button>
    {/each}
    <h3>{game.t(['Helfer, die auch ohne dich graben', 'Helpers that dig without you'])}</h3>
    {#each MACHINES.slice(0, shown) as m, k}
      {@const own = game.s.machines[k] ?? 0}
      {@const n = count('mach', k)}
      {@const cost = game.sim.machCost(k, n)}
      {@const next = nextMilestone(own)}
      {@const prev = [0, 10, 25, 50, 100].filter((x) => x <= own).pop()! >= 100 ? Math.floor(own / 50) * 50 : [0, 10, 25, 50, 100].filter((x) => x <= own).pop()!}
      <button class="crate" style="--paint:{PAINT[k]}" disabled={game.s.coins < cost} onclick={() => game.act({ a: 'mach', k, n })}
        title={game.t([`Bei ${next} Stück verdoppelt sich die Leistung`, `Output doubles at ${next}`])}>
        <span><span class="nm sten">{game.t(m.name)}</span><small>{own ? `${game.f(game.d.mach[k] ?? 0)}/s, ×2 ${game.t(['bei', 'at'])} ${next}` : game.t(m.text)}</small></span>
        <span><span class="lv sten num">{own}</span><span class="pr num" style="display:block">{n > 1 ? '×' + n + '  ' : ''}{game.f(cost)}</span></span>
        {#if own}<span class="mile"><i style="width:{((own - prev) / (next - prev)) * 100}%"></i></span>{/if}
      </button>
    {/each}
    {#if shown < MACHINES.length}
      <div class="crate next"><span><span class="nm sten">{game.t(['Noch verschlossen', 'Still sealed'])}</span><small>{game.t(['Öffnet sich bei etwa', 'Opens at about'])} {game.f(MACHINES[shown]!.cost * 0.4)}</small></span><Icon k="coin" /></div>
    {/if}
  </div>
</aside>
