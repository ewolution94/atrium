<script lang="ts">
  // Census's mark, drawn out: a month of days as columns, and today only just begun, its dot on the
  // baseline in Census's yellow (development/plans/census-motif). Replaced the tally marks on 2026-11-30.
  let { awake = false }: { awake?: boolean } = $props();
  // A made-up month with weekly dips and a slow rise: the shape of the drawing, not anyone's numbers.
  const DAYS = [52, 61, 58, 66, 44, 39, 70, 74, 69, 77, 58, 47, 80, 86, 79, 83, 64, 55, 88, 95, 90, 97, 74, 66, 101, 108, 99, 104, 86];
  const STEP = 10.6;
  const LEFT = 14;
  const BASE = 132;
</script>

<div class="viz" class:awake aria-hidden="true">
  <svg viewBox="0 0 330 150">
    <path class="base" d="M8 {BASE + 6}H322" />
    {#each DAYS as height, i (i)}
      <path class="day" style:--i={i} d="M{(LEFT + i * STEP).toFixed(1)} {BASE}V{BASE - height}" />
    {/each}
    <circle class="today" cx={(LEFT + DAYS.length * STEP).toFixed(1)} cy={BASE + 1} r="4.6" />
  </svg>
</div>

<style>
  .viz {
    flex: 1;
    display: grid;
    place-items: center;
    padding: 22px 26px 0;
  }
  svg {
    width: 100%;
    max-width: 420px;
    max-height: 100%;
  }
  .base {
    stroke: var(--ewo-fg-3);
    stroke-width: 1;
    stroke-dasharray: 2 4;
    opacity: 0.6;
  }
  .day {
    stroke: var(--ewo-fg-3);
    stroke-width: 5;
    stroke-linecap: round;
    /* Older days fainter, the way the month fades out behind today. */
    opacity: calc(0.45 + var(--i) * 0.019);
  }
  .today {
    fill: var(--ewo-project-census-2);
  }
  :global(.tile:hover) .day,
  .awake .day {
    opacity: 1;
    transition: opacity 0.4s calc(var(--i) * 18ms);
  }
</style>
