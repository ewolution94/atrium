<script lang="ts">
  // Rewind's ruler with an app's versions standing on it, further apart where more time passed: dotted
  // before the edge, finished after it, as in its icon. Awake, the edge is dragged back from today to where
  // it stands. Drawn, not data. Only transforms move.
  let { awake = false }: { awake?: boolean } = $props();

  // Each version's place on the ruler in per cent. A narrow tile leaves out every second one.
  const VERSIONS = [4, 15, 28, 40, 60, 71, 84, 96];
  const EDGE = 50;
  const TICKS = Array.from({ length: 49 }, (_, i) => i);
</script>

<div class="viz" class:awake aria-hidden="true">
  <div class="time">
    {#each VERSIONS as at, i (at)}
      <svg class="version" class:old={at < EDGE} class:spare={i % 2 === (at < EDGE ? 1 : 0)} viewBox="0 0 64 44" style:left="{at}%">
        <rect class="window" x="2" y="2" width="60" height="40" rx="6" />
        <path class="text" d="M11 13H31M11 21H24" />
        {#if at > EDGE}<rect class="block" x="36" y="12" width="17" height="21" rx="3" />{/if}
      </svg>
    {/each}
    <div class="ruler">
      {#each TICKS as t (t)}<i class:long={t % 6 === 0}></i>{/each}
    </div>
    <div class="way"><b></b></div>
  </div>
</div>

<style>
  .viz {
    flex: 1;
    min-height: 0;
    display: grid;
    align-content: center;
    padding: 10px 20px 4px;
    container-type: size;
  }

  .time {
    --h: min(64px, calc(100cqh - 26px), 11cqw);
    position: relative;
    height: calc(var(--h) + 26px);
    margin-inline: calc(var(--h) * 0.75);
  }

  .version {
    position: absolute;
    bottom: 20px;
    height: var(--h);
    aspect-ratio: 64 / 44;
    translate: -50%;
    color: var(--ewo-fg);
  }

  .window {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    opacity: 0.6;
  }

  .text {
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
    opacity: 0.45;
  }

  .old .window,
  .old .text {
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-dasharray: 0.1 5;
  }

  .block {
    fill: var(--ewo-accent);
  }

  .ruler {
    position: absolute;
    inset: auto 0 0;
    height: 14px;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-top: 1.5px solid color-mix(in srgb, var(--ewo-fg) 45%, transparent);
  }

  .ruler i {
    width: 1.5px;
    height: 6px;
    margin-inline: -0.75px;
    background: color-mix(in srgb, var(--ewo-fg) 38%, transparent);
  }

  .ruler .long {
    height: 12px;
  }

  /* As wide as the ruler, so its own width is the way the edge goes. */
  .way {
    position: absolute;
    inset: 0;
    transform: translateX(50%);
  }

  .way b {
    position: absolute;
    left: -2px;
    top: 0;
    bottom: 0;
    width: 4px;
    border-radius: 2px;
    background: var(--ewo-accent-2);
  }

  .awake .way {
    animation: back 0.9s cubic-bezier(0.3, 1.2, 0.5, 1) both;
  }

  @keyframes back {
    from {
      transform: translateX(100%);
    }
  }

  @container (max-width: 760px) {
    .spare,
    .ruler i:nth-child(even) {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .awake .way {
      animation: none;
    }
  }
</style>
