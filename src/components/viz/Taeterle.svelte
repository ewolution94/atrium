<script lang="ts">
  // Täterle's shelf: a dozen case files, each a floor plan with everybody already placed — one to a
  // row and one to a column, the way the app's own puzzles come out. One of them is the case that
  // broke: two people ended up in the same room, so one is the victim, in the correction pencil's
  // red, and the other is ringed. Hovering solves them again, left to right, and the ring closes
  // last. Drawn, not data: the plans are real permutations over real room maps, so nothing on the
  // tile is an arrangement the app would refuse. Only transforms, opacity and a dash offset move.
  let { awake = false }: { awake?: boolean } = $props();

  const N = 5;
  const U = 10; // a square, in a plan's own units

  // Three room maps, one letter a square, and twelve placements over them.
  const MAPS = [
    ['AABBB', 'AABBB', 'AACCC', 'DDCCC', 'DDCCC'],
    ['AAABB', 'AAABB', 'CCCBB', 'CCDDD', 'CCDDD'],
    ['AABBB', 'AABBB', 'AABBB', 'CCCDD', 'CCCDD'],
  ];
  const COLS = [
    [2, 0, 4, 1, 3], [1, 3, 0, 4, 2], [0, 2, 4, 3, 1], [3, 1, 4, 0, 2],
    [4, 2, 0, 3, 1], [2, 4, 1, 3, 0], [1, 4, 2, 0, 3], [0, 3, 1, 4, 2],
    [3, 0, 2, 1, 4], [4, 1, 3, 2, 0], [2, 3, 0, 4, 1], [1, 0, 3, 2, 4],
  ];

  function plan(map: string[], cols: number[]) {
    const room = (c: number, r: number) => map[r][c];
    const who = cols.map((c, r) => ({ c, r, k: room(c, r) }));

    const walls: string[] = [`M0 0H${N * U}V${N * U}H0Z`];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (c + 1 < N && room(c, r) !== room(c + 1, r)) walls.push(`M${(c + 1) * U} ${r * U}v${U}`);
        if (r + 1 < N && room(c, r) !== room(c, r + 1)) walls.push(`M${c * U} ${(r + 1) * U}h${U}`);
      }
    }

    // The room that holds exactly two: the victim, and whoever was left alone with them.
    const byRoom = new Map<string, typeof who>();
    for (const p of who) byRoom.set(p.k, [...(byRoom.get(p.k) ?? []), p]);
    const pair = [...byRoom.values()].find((g) => g.length === 2) ?? null;

    return { who, walls: walls.join(''), victim: pair?.[0] ?? null, killer: pair?.[1] ?? null };
  }

  const plans = COLS.map((cols, i) => plan(MAPS[i % MAPS.length], cols));
  // Only one file on the shelf is the case that broke; the rest are just plans.
  const open = plans.findIndex((p) => p.killer);

  const grid: string[] = [];
  for (let i = 1; i < N; i++) grid.push(`M${i * U} 0V${N * U}`, `M0 ${i * U}H${N * U}`);
  const GRID = grid.join('');
</script>

<div class="viz" class:awake aria-hidden="true">
  <div class="shelf">
    {#each plans as p, i (i)}
      <svg class="file" class:open={i === open} viewBox="-2 -2 {N * U + 4} {N * U + 4}" style:--k={i}>
        <path class="grid" d={GRID} />
        <path class="walls" d={p.walls} />
        {#if i === open && p.killer}
          <circle class="ring" cx={p.killer.c * U + U / 2} cy={p.killer.r * U + U / 2} r="5.4" pathLength="1" />
        {/if}
        {#each p.who as w (`${w.c}-${w.r}`)}
          <rect
            class="who"
            class:victim={i === open && w === p.victim}
            x={w.c * U + 2.4}
            y={w.r * U + 2.4}
            width={U - 4.8}
            height={U - 4.8}
            rx="1.4"
            style:--w={w.r}
          />
        {/each}
      </svg>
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

  .shelf {
    --n: 10;
    --span: calc(var(--n) * 62 - 12);
    --u: min(2.6px, calc(100cqh / 54), calc((100cqw - 40px) / var(--span)));
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: space-evenly;
    gap: calc(12 * var(--u));
  }

  .file {
    width: calc(50 * var(--u));
    height: calc(50 * var(--u));
    flex: none;
    overflow: visible;
  }

  .grid {
    fill: none;
    stroke: var(--ewo-fg);
    stroke-width: 0.4;
    opacity: 0.14;
  }

  .walls {
    fill: none;
    stroke: var(--ewo-fg);
    stroke-width: 1.2;
    stroke-linecap: square;
    opacity: 0.42;
  }

  .open .walls {
    opacity: 0.6;
  }

  /* Still, every case is already solved and the ring is closed. */
  .who {
    fill: var(--ewo-fg);
    opacity: 0.5;
    transform-box: fill-box;
    transform-origin: center;
  }

  .open .who {
    opacity: 0.68;
  }

  .who.victim {
    fill: var(--ewo-accent);
    opacity: 1;
  }

  .ring {
    fill: none;
    stroke: var(--ewo-accent);
    stroke-width: 1.3;
    stroke-dasharray: 1;
    stroke-dashoffset: 0;
  }

  /* Awake, they are solved again, file after file, and the ring closes last. */
  .awake .who {
    animation: land 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) calc(var(--k) * 0.07s + var(--w) * 0.04s) both;
  }

  .awake .ring {
    animation: close 0.55s ease-out calc(var(--k) * 0.07s + 0.4s) both;
  }

  @keyframes land {
    from {
      transform: scale(0.15);
      opacity: 0;
    }
  }

  @keyframes close {
    from {
      stroke-dashoffset: 1;
    }
  }

  .file:nth-child(n + 11) {
    display: none;
  }

  @container (max-width: 760px) {
    .shelf {
      --n: 8;
    }

    .file:nth-child(n + 9) {
      display: none;
    }
  }

  @container (max-width: 480px) {
    .shelf {
      --n: 5;
    }

    .file:nth-child(n + 6) {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .awake .who,
    .awake .ring {
      animation: none;
    }
  }
</style>
