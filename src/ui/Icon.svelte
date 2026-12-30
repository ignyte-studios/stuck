<script lang="ts">
  import { ICON } from './icons'
  let { k, cls = 'ic' }: { k: string; cls?: string } = $props()
</script>

<svg class={cls} viewBox="0 0 32 32" aria-hidden="true">{@html ICON[k] ?? ''}</svg>
