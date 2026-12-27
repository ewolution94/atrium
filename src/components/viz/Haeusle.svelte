<script lang="ts">
  // Häusle's street: blocks of four white terraced houses under flat roofs, ours the end of the middle one.
  // Hovering swings its front over the neighbour's like the app does, the rooms behind it show with a duty
  // in each, and the other houses' windows light outward from it. The app's page plays that once on arrival.
  // Drawn, not data: the duties never leave the device they're kept on. Only transforms and opacity move.
  let { awake = false }: { awake?: boolean } = $props();

  // Units: a house is 40 wide and 76 high, an end wall 14, and all stand on the street at H.
  const H = 92;
  const TOP = 18;
  const DOORS = ['#2f6f8f', '#5b7f5a', '#b5533c', '#d9a62e'];
  const floors = [0, 1, 2].map((k) => TOP + 7 + k * 24);
</script>

<div class="viz" class:awake aria-hidden="true">
  <div class="street">
    <svg class="block far" viewBox="0 0 174 {H}">{@render row(4, 4)}{@render end(160)}</svg>
    <svg class="block" viewBox="0 0 174 {H}">
      {@render row(3, 1)}
      <path class="room a" d="M120 18H160V42H120Z" /><path class="room b" d="M120 42H160V66H120Z" /><path class="room c" d="M120 66H160V92H120Z" />
      <path class="line" d="M120 42H160M120 66H160" />
      <path class="bed" d="M124 34h17v7h-17Z" /><path class="thing" d="M146 52h11v13h-11Z" /><path class="sofa" d="M124 82h18v9h-18Z" />
      <circle class="drum" cx="151.5" cy="59" r="3.2" />
      <g class="leaf">
        <path class="wall" d="M120 18H160V92H120Z" />
        {#each floors as y, k (k)}
          <rect class="lit" x="125" {y} width="12" height="12" />
          {#if k < 2}<rect class="lit" x="143" {y} width="12" height="12" />{/if}
        {/each}
        <path class="door" d="M144 73h10v19h-10Z" /><path class="edge" d="M141 71h16v2h-16Z" />
      </g>
      {@render end(160)}
      <path class="flue" d="M130 8h5v9h-5Z" />
    </svg>
    <svg class="block far" viewBox="0 0 174 {H}">{@render row(4, 5)}{@render end(160)}</svg>
  </div>
</div>

{#snippet row(count: number, seed: number)}
  <path class="side" d="M0 {TOP}H{count * 40}V{H}H0Z" />
  {#each Array.from({ length: count }, (_, i) => i) as i (i)}
    {#each [0, 1, 2, 3, 4] as w (w)}
      {@const x = i * 40 + (w % 2 ? 23 : 5)}
      {@const y = floors[w >> 1]}
      <rect class="win" {x} {y} width="12" height="12" />
      <rect class="lamp" class:later={(seed + i * 5 + w * 3) % 4 !== 0} style:--d="{350 + (seed > 3 ? 500 : 0) + (count - i) * 90 + w * 45}ms" {x} {y} width="12" height="12" />
    {/each}
    <rect x={i * 40 + 24} y="73" width="10" height="19" fill={DOORS[(i + seed) % 4]} />
    {#if i}<path class="joint" d="M{i * 40} {TOP}V{H}" />{/if}
  {/each}
  <path class="edge" d="M-1 15H161V19H-1Z" />
{/snippet}
{#snippet end(x: number)}
  <path class="shade" d="M{x} {TOP}L{x + 14} {TOP + 4}V{H - 2}L{x} {H}Z" />
  {#each floors as y (y)}<path class="lit" d="M{x + 4} {y + 2}l6 1.7v11l-6 -0.7Z" />{/each}
  <path class="edge" d="M{x} 15L{x + 15} 19V23L{x} 19Z" />
{/snippet}

<style>
  .viz {
    --lamp: light-dark(#ffcf5c, #ffe39a);
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 8px 20px 0;
    container-type: size;
  }
  /* Three blocks on a wide wall, only ours where the tile is narrow. --u is one unit: as large as the
     tile's height (the street, 92 units) and width both allow. */
  .street {
    --u: min(1.9px, calc(100cqh / 94), calc((100cqw - 40px) / 580));
    flex: 1;
    display: flex;
    align-items: flex-end;
    justify-content: space-evenly;
    border-bottom: 1.5px solid var(--ewo-line-strong);
  }
  @container (max-width: 640px) {
    .street {
      --u: min(1.9px, calc(100cqh / 94), calc((100cqw - 40px) / 176));
    }
    .far {
      display: none;
    }
  }
  svg {
    flex: none;
    width: calc(174 * var(--u));
    height: calc(92 * var(--u));
    overflow: visible;
  }
  /* White, as the houses are; in the dark a dusk grey, so the lit windows stand out. */
  .side {
    fill: light-dark(#eceef0, #454b57);
  }
  .wall {
    fill: light-dark(#ffffff, #c9ced8);
    stroke: light-dark(#cfd6de, transparent);
    stroke-width: 0.8;
  }
  .shade {
    fill: light-dark(#cdd8e2, #343a46);
  }
  .joint {
    stroke: light-dark(#c6cdd5, #343a46);
    stroke-width: 1;
  }
  .edge {
    fill: light-dark(#46506a, #7d879c);
  }
  .flue {
    fill: #9aa5b3;
  }
  .win {
    fill: light-dark(#9fb6d0, #2a303c);
  }
  .lamp,
  .lit {
    fill: var(--lamp);
  }
  .door {
    fill: #ff8a3d;
  }
  .drum,
  .bed {
    fill: #2f86d8;
  }
  .a {
    fill: #f6b79c;
  }
  .b {
    fill: #a08cf0;
  }
  .c {
    fill: #7fcfc0;
  }
  .sofa {
    fill: #e9566a;
  }
  .thing {
    fill: #fff4e2;
  }
  .line {
    fill: none;
    stroke: #fff4e2;
    stroke-width: 2;
  }
  .later {
    opacity: 0;
  }
  .leaf {
    transform-box: view-box;
    transform-origin: 120px 0;
  }

  /* Transitions live in the hover rules only, so leaving is instant (Tile.svelte). */
  :global(.tile:hover) .leaf,
  .awake .leaf {
    transform: scaleX(-0.94);
    transition: transform 0.7s cubic-bezier(0.45, 0, 0.25, 1);
  }
  :global(.tile:hover) .later,
  .awake .later {
    opacity: 1;
    transition: opacity 0.12s linear var(--d);
  }
  @media (prefers-reduced-motion: reduce) {
    :global(.tile:hover) .leaf,
    :global(.tile:hover) .later,
    .awake .leaf,
    .awake .later {
      transition: none;
    }
  }
</style>
