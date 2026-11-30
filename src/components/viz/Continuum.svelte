<script lang="ts">
  // Continuum's shelf: the posters of the shows someone follows, drawn like the app's own (a moon over
  // two hills, each in its night colours), with the season's ticks under each, the watched ones in
  // the marquee's amber. Hovering is an evening of watching: the next tick lights under one poster
  // after another, and each poster's moon climbs as its tick comes on. The app's page plays it once
  // on arrival. Drawn, not data: the shelf spreads across the tile and drops posters where it's
  // narrow. Only transforms and opacity move.
  let { awake = false }: { awake?: boolean } = $props();

  // sky: the poster's top and foot; far, near: the hills; moon: its colour, mx and my where it hangs
  // (on a poster 40 units wide and 60 tall); ticks: the season's episodes and how many are watched.
  // hills: the near hill's heights at its start, its crest and its end.
  const shows = [
    { sky: ['#1a2b3d', '#0c1520'], far: '#13202e', near: '#0a121b', moon: '#e6a35c', mx: 28, my: 14, ticks: 8, on: 2, hills: [36, 26, 30] },
    { sky: ['#3a2c4f', '#17111f'], far: '#2a2038', near: '#120d1a', moon: '#f4d6a0', mx: 12, my: 12, ticks: 10, on: 6, hills: [30, 38, 28] },
    { sky: ['#14393a', '#081a1b'], far: '#1a3031', near: '#071314', moon: '#e8e4d0', mx: 26, my: 18, ticks: 6, on: 1, hills: [34, 28, 36] },
    { sky: ['#5a2a1a', '#22110b'], far: '#3a1c12', near: '#160a06', moon: '#f4a259', mx: 14, my: 16, ticks: 8, on: 5, hills: [28, 34, 32] },
    { sky: ['#2b3a63', '#111930'], far: '#1e2a48', near: '#0a1020', moon: '#cfd8ff', mx: 30, my: 12, ticks: 12, on: 3, hills: [36, 30, 26] },
    { sky: ['#2f3a1c', '#13190a'], far: '#222b14', near: '#0b0f05', moon: '#ffd66b', mx: 20, my: 14, ticks: 6, on: 4, hills: [30, 36, 34] },
    { sky: ['#4a1f33', '#1c0c14'], far: '#331626', near: '#14080e', moon: '#ffc2a8', mx: 10, my: 18, ticks: 9, on: 0, hills: [34, 30, 38] },
    { sky: ['#1f2f4a', '#0b121f'], far: '#182540', near: '#090e18', moon: '#e6a35c', mx: 27, my: 15, ticks: 10, on: 7, hills: [28, 36, 30] },
    { sky: ['#3d2a14', '#1a1108'], far: '#2b1e0e', near: '#110b04', moon: '#f4e3b5', mx: 16, my: 12, ticks: 8, on: 3, hills: [36, 32, 28] },
    { sky: ['#1c3b33', '#0a1a16'], far: '#163029', near: '#07120f', moon: '#d8f0e4', mx: 30, my: 16, ticks: 7, on: 2, hills: [30, 28, 36] },
    { sky: ['#33305a', '#141228'], far: '#25224a', near: '#0e0c1e', moon: '#f4a259', mx: 12, my: 14, ticks: 10, on: 5, hills: [34, 38, 30] },
    { sky: ['#4b3a1a', '#1d160a'], far: '#352914', near: '#140f06', moon: '#ffe9b0', mx: 24, my: 12, ticks: 6, on: 1, hills: [28, 32, 34] },
  ];

  const far = (a: number, b: number, c: number) => `M0 ${a - 6}Q12 ${b - 12} 22 ${c - 8}T40 ${a - 4}V60H0Z`;
  const near = (a: number, b: number, c: number) => `M0 ${a}Q14 ${b} 24 ${c - 2}T40 ${c}V60H0Z`;
</script>

<div class="viz" class:awake aria-hidden="true">
  <div class="shelf">
    {#each shows as show, i (i)}
      <div class="show" style:--k={i}>
        <svg class="poster" viewBox="0 0 40 60" style:background="linear-gradient(color-mix(in oklab, {show.sky[0]}, white 22%), {show.sky[0]} 45%, {show.sky[1]} 80%)">
          <circle class="moon" cx={show.mx} cy={show.my} r="5.5" fill={show.moon} />
          <path d={far(show.hills[0], show.hills[1], show.hills[2])} fill={show.far} />
          <path d={near(show.hills[0] + 8, show.hills[1] + 8, show.hills[2] + 8)} fill={show.near} />
        </svg>
        <span class="ticks">
          {#each { length: show.ticks } as _, t (t)}
            <i class:on={t < show.on} class:next={t === show.on}></i>
          {/each}
        </span>
      </div>
    {/each}
  </div>
</div>

<style>
  .viz {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    padding: 10px 20px 4px;
    container-type: size;
  }
  /* Twelve posters on a wide wall, fewer where the tile is narrower. --span is the shelf's width in
     units (40 a poster, 12 between), --u one unit: as large as the tile's height (a poster and its
     ticks, 69 units) and width both allow. */
  .shelf {
    --n: 12;
    --span: calc(var(--n) * 52 - 12);
    --u: min(1.7px, calc(100cqh / 69), calc((100cqw - 40px) / var(--span)));
    flex: 1;
    display: flex;
    align-items: flex-end;
    justify-content: space-evenly;
    gap: calc(12 * var(--u));
  }
  @container (max-width: 1100px) {
    .shelf {
      --n: 9;
    }
    .show:nth-child(n + 10) {
      display: none;
    }
  }
  @container (max-width: 640px) {
    .shelf {
      --n: 6;
    }
    .show:nth-child(n + 7) {
      display: none;
    }
  }
  @container (max-width: 420px) {
    .shelf {
      --n: 4;
    }
    .show:nth-child(n + 5) {
      display: none;
    }
  }
  .show {
    flex: none;
    width: calc(40 * var(--u));
    display: flex;
    flex-direction: column;
    gap: calc(6 * var(--u));
  }
  .poster {
    display: block;
    width: 100%;
    height: calc(60 * var(--u));
    border-radius: calc(4 * var(--u));
    box-shadow: 0 calc(3 * var(--u)) calc(8 * var(--u)) calc(-4 * var(--u)) rgba(0, 0, 0, 0.5);
    outline: 1px solid color-mix(in oklab, var(--ewo-fg) 8%, transparent);
    outline-offset: -1px;
  }
  .moon {
    transform-box: fill-box;
    transform-origin: center;
  }
  .ticks {
    display: flex;
    gap: calc(1.5 * var(--u));
    height: calc(3 * var(--u));
  }
  .ticks i {
    position: relative;
    flex: 1;
    border-radius: 2px;
    background: color-mix(in oklab, var(--ewo-fg) 16%, transparent);
  }
  .ticks i.on,
  .ticks i.next::after {
    background: var(--ewo-accent);
  }
  .ticks i.next::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    opacity: 0;
  }

  /* Transitions live in the hover rules only, so leaving is instant (Tile.svelte). */
  :global(.tile:hover) .ticks i.next::after,
  .awake .ticks i.next::after {
    opacity: 1;
    transition: opacity 0.25s var(--ewo-ease) calc(0.15s + var(--k) * 110ms);
  }
  :global(.tile:hover) .moon,
  .awake .moon {
    translate: 0 -45%;
    transition: translate 0.6s var(--ewo-ease) calc(0.1s + var(--k) * 110ms);
  }
  @media (prefers-reduced-motion: reduce) {
    :global(.tile:hover) .ticks i.next::after,
    :global(.tile:hover) .moon,
    .awake .ticks i.next::after,
    .awake .moon {
      transition: none;
    }
  }
</style>
