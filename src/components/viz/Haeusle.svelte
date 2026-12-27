<script lang="ts">
  // Häusle's street: a row of terraced houses, the orange one in the middle the one that opens. Hovering
  // swings its front apart like the app does, the rooms behind it light up and a duty waits in each; the
  // neighbours' windows light outward from it. The app's page plays that once on arrival. Drawn, not data:
  // the duties never leave the device they're kept on. Only transforms and opacity move.
  let { awake = false }: { awake?: boolean } = $props();

  // Units: every house is 44 wide and stands on the street at H; ours is wider and taller.
  const H = 92;
  const SIDE = 8;
  // The neighbours' eaves and roofs, by their distance from ours, left and right.
  const eaves = [44, 50, 40, 47, 42, 51, 45, 48];
  const houses = [
    ...eaves.map((e, i) => ({ e, rank: SIDE - i, gable: i % 3 === 0 })),
    ...eaves.map((e, i) => ({ e: eaves[(i + 3) % SIDE], rank: i + 1, gable: i % 3 === 1 })),
  ];
  const span = (max: number) => 64 + 44 * 2 * max;
</script>

<div class="viz" class:awake aria-hidden="true">
  <div class="street" style:--s17={span(8)} style:--s11={span(5)} style:--s7={span(3)} style:--s5={span(2)}>
    {#each houses.slice(0, SIDE) as h, i (i)}{@render house(h, i)}{/each}
    <svg class="ours" viewBox="0 0 64 {H}">
      <path class="stone" d="M46 6h7v18h-7Z" />
      <!-- The rooms, and what waits in them: the bed under the open window, the cot, the bin, the washing. -->
      <path class="room a" d="M5 38h27v26H5Z" /><path class="room b" d="M32 38h27v26H32Z" />
      <path class="room c" d="M5 64h27v28H5Z" /><path class="room d" d="M32 64h27v28H32Z" />
      <path class="line" d="M5 64H59M32 38V92" />
      <path class="thing" d="M9 56h18v8H9ZM9 52h5v4H9ZM38 54h14v10H38ZM13 80h9v12H13ZM12 77h11v2H12ZM38 78h14v14H38Z" />
      <circle class="drum" cx="45" cy="85" r="4" />
      <g class="leaf l">
        <path class="front" d="M5 38h27v54H5Z" />
        <path class="pane" d="M11 44h14v13H11ZM11 70h14v12H11Z" />
      </g>
      <g class="leaf r">
        <path class="front" d="M32 38h27v54H32Z" />
        <path class="pane" d="M39 44h14v13H39Z" /><path class="door" d="M40 69h12v23H40Z" />
      </g>
      <path class="roof" d="M32 9L62 38H2Z" />
      <circle class="pane" cx="32" cy="27" r="5" />
    </svg>
    {#each houses.slice(SIDE) as h, i (i)}{@render house(h, i + 5)}{/each}
  </div>
</div>

{#snippet house(h: { e: number; rank: number; gable: boolean }, seed: number)}
  <svg class="next r{h.rank}" viewBox="0 0 44 {H}">
    <path class="side" d="M0 {h.e}H44V{H}H0Z" />
    <path class="tiles" d={h.gable ? `M22 ${h.e - 20}L44 ${h.e}H0Z` : `M5 ${h.e - 13}H39L44 ${h.e}H0Z`} />
    {#each [0, 1, 2, 3] as w (w)}
      {@const x = w % 2 ? 26 : 8}
      {@const y = h.e + 7 + (w > 1 ? 20 : 0)}
      <rect class="win" {x} {y} width="10" height="11" />
      <rect class="lamp" class:later={(seed + w * 3) % 4 !== 0} style:--d="{350 + h.rank * 90 + w * 50}ms" {x} {y} width="10" height="11" />
    {/each}
  </svg>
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
  /* Seventeen houses on a wide wall, fewer where the tile is narrower. --u is one unit: as large as the
     tile's height (the street, 92 units) and width both allow. */
  .street {
    --span: var(--s17);
    --u: min(1.9px, calc(100cqh / 94), calc((100cqw - 40px) / var(--span)));
    flex: 1;
    display: flex;
    align-items: flex-end;
    justify-content: space-evenly;
    border-bottom: 1.5px solid var(--ewo-line-strong);
  }
  @container (max-width: 1100px) {
    .street {
      --span: var(--s11);
    }
    .r6,
    .r7,
    .r8 {
      display: none;
    }
  }
  @container (max-width: 640px) {
    .street {
      --span: var(--s7);
    }
    .r4,
    .r5 {
      display: none;
    }
  }
  @container (max-width: 420px) {
    .street {
      --span: var(--s5);
    }
    .r3 {
      display: none;
    }
  }
  svg {
    flex: none;
    height: calc(92 * var(--u));
    overflow: visible;
  }
  .ours {
    width: calc(64 * var(--u));
  }
  .next {
    width: calc(44 * var(--u));
  }
  /* The neighbours stay pale, so ours stands out in both themes. */
  .side {
    fill: color-mix(in oklab, var(--ewo-accent) 26%, var(--ewo-panel));
  }
  .tiles {
    fill: color-mix(in oklab, var(--ewo-accent) 46%, var(--ewo-panel));
  }
  .win {
    fill: color-mix(in oklab, var(--ewo-panel) 80%, var(--ewo-accent));
  }
  .lamp,
  .pane {
    fill: var(--lamp);
  }
  .front {
    fill: #ff8a3d;
  }
  .roof {
    fill: #d0452f;
  }
  .stone {
    fill: #a8604c;
  }
  .door,
  .drum {
    fill: #2456a6;
  }
  .a {
    fill: #a08cf0;
  }
  .b {
    fill: #ffd76a;
  }
  .c {
    fill: #7fcfc0;
  }
  .d {
    fill: #2fa79b;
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
  }
  .l {
    transform-origin: 5px 0;
  }
  .r {
    transform-origin: 59px 0;
  }

  /* Transitions live in the hover rules only, so leaving is instant (Tile.svelte). */
  :global(.tile:hover) .leaf,
  .awake .leaf {
    transform: scaleX(0.1);
    transition: transform 0.55s cubic-bezier(0.45, 0, 0.25, 1);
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
