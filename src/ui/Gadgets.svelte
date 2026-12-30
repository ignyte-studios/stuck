<script lang="ts">
  import { GADGETS } from '../sim/content'
  import { game } from './game.svelte'
  import Icon from './Icon.svelte'
  const t = game.t
  const open = $derived.by(() => { void game.rev; return GADGETS.filter((_, k) => game.session.sim.gadgetOpen(k)).length })
  const left = (k: number) => game.me?.gcd[k] ?? 0
</script>

{#if open}
  <div class="gads" role="group" aria-label={t(['Geräte', 'Gadgets'])}>
    {#each GADGETS.slice(0, open) as g, k (g.id)}
      <button class={[game.aim === k && 'aim', left(k) <= 0 && 'ok']} disabled={left(k) > 0} title="{t(g.name)}: {t(g.text)}" aria-label={t(g.name)} onclick={() => game.gadget(k, false)}>
        <Icon k={g.id} cls="" /><kbd>{k + 1}</kbd>
        {#if left(k) > 0}<i style="transform:scaleY({Math.min(1, left(k) / g.cd)})"></i><b class="num">{Math.ceil(left(k) / game.d.gcd)}</b>{/if}
      </button>
    {/each}
    {#if open < GADGETS.length}<span class="soon">{t(['Nächstes Gerät bei', 'Next gadget at'])}<br /><strong>{GADGETS[open]!.at * 2} m</strong></span>{/if}
  </div>
{/if}
