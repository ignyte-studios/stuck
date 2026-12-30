<script lang="ts">
  import { needleAt } from '../sim/sim'
  import { game } from './game.svelte'
  let x = $state(0.5)
  const zone = $derived.by(() => { void game.rev; return game.d.zone * (game.me?.role === 3 ? 1.35 : 1) })
  $effect(() => {
    let id = 0, last = performance.now(), t = game.session.sim.s.needle
    // the sim moves in steps, the needle must not
    const loop = (now: number) => {
      t += (now - last) / 1000; last = now
      const real = game.session.sim.s.needle, diff = ((real - t) % 2.4 + 3.6) % 2.4 - 1.2
      t += diff * (Math.abs(diff) > 0.3 ? 1 : 0.12)
      x = needleAt(t); id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  })
</script>

<div class="heave">
  <div class="gauge" aria-hidden="true">
    <span class="good" style="width:{zone * 100}%"></span><span class="best" style="width:{zone * 44}%"></span>
    <span class="needle" style="left:{x * 100}%"></span>
  </div>
  <div class="bar ten"><i style="transform:scaleX({Math.min(1, game.s.tension / 100)});background:var(--yellow)"></i></div>
  <button class="go sten" onpointerdown={(e) => { e.preventDefault(); game.pull() }}>{game.t(['Hau ruck!', 'Heave-ho!'])}</button>
</div>
