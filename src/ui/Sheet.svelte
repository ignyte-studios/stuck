<script lang="ts">
  import type { Snippet } from 'svelte'
  import { game } from './game.svelte'
  let { title, children, close = () => (game.panel = null) }: { title: string; children: Snippet; close?: () => void } = $props()
  let el: HTMLDivElement
  $effect(() => { el.querySelector<HTMLElement>('.x')?.focus({ preventScroll: true }) })
</script>

<div class="veil" role="presentation" onpointerdown={(e) => e.target === e.currentTarget && close()}>
  <div class="sheet" role="dialog" aria-modal="true" aria-label={title} bind:this={el}>
    <header><h2 class="sten">{title}</h2><button class="x" onclick={close} aria-label={game.t(['Schließen', 'Close'])}>×</button></header>
    <div class="body">{@render children()}</div>
  </div>
</div>
