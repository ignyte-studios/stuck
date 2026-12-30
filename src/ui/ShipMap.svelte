<script lang="ts">
  import { STAGES, ZONES, ZONE_LEN } from '../sim/content'
  import { game } from './game.svelte'
  // the whole ship from the side, bow on the left, 400 units long; it is freed from bow to stern
  const x = $derived.by(() => { void game.rev; return ((game.s.stage % STAGES) / STAGES) * 400 })
  const boxes = Array.from({ length: 36 }, (_, i) => ({ x: 34 + i * 8.6, n: 1 + ((i * 7) % 3), c: ['#d8573a', '#2f9c95', '#e9a92f', '#3f6fb0', '#c9cfd2'][(i * 3) % 5] }))
</script>

<svg class="map" viewBox="-4 -26 408 52" role="img" aria-label="{Math.round(x)} m / 400 m">
  <clipPath id="done"><rect x="-6" y="-30" width={x + 6} height="60" /></clipPath>
  {#snippet hull(on: boolean)}
    {#each boxes as b}{#each Array(b.n) as _, i}<rect x={b.x} y={-6 - i * 5} width="7.600" height="4.300" fill={on ? b.c : '#4d737c'} />{/each}{/each}
    <path d="M350-22h26v24h-26zM362-26h8v6h-8z" fill={on ? '#f2efe6' : '#5d828b'} />
    <path d="M0-3L10 12Q4 16 11 21H380l6-8 14-3V-1H14Z" fill={on ? '#2f8f7b' : '#35606b'} />
    <path d="M10 13Q4 16 11 21H380l5-8Z" fill={on ? '#c9492f' : '#2b525d'} />
  {/snippet}
  {@render hull(false)}<g clip-path="url(#done)">{@render hull(true)}</g>
  {#each ZONES as _, i}{#if i}<path d="M{i * ZONE_LEN * 2}-1v22" stroke="#0a2a33" stroke-width="1.600" />{/if}{/each}
  <path d="M{x}-9v32" stroke="#ffc928" stroke-width="3" /><path d="M{x - 6}-17h12l-6 8z" fill="#ffc928" />
</svg>
