<script lang="ts">
  // Mememaker's pile, laid out in a row: a card is a face with a line of text above and below it, and the
  // one in front is the app's own cat. Awake, the cards are dealt from the left and the shades drop onto
  // the cat last. Drawn, not data, and none of them is a real template: those aren't ours to show. Only
  // transforms and opacity move.
  let { awake = false }: { awake?: boolean } = $props();

  const CAT = 3;
  // Each card's tilt, the lengths of its two lines, and its mouth.
  const CARDS = [
    { tilt: -7, top: 30, bottom: 22, mouth: 'M19 38Q25 44 31 38' },
    { tilt: 5, top: 20, bottom: 32, mouth: 'M19 41H31' },
    { tilt: -4, top: 34, bottom: 26, mouth: 'M19 42Q25 36 31 42' },
    { tilt: 3, top: 28, bottom: 34, mouth: '' },
    { tilt: -6, top: 24, bottom: 30, mouth: 'M22 40a3 3.4 0 1 0 6 0a3 3.4 0 1 0 -6 0' },
    { tilt: 6, top: 32, bottom: 20, mouth: 'M18 40Q21.5 37 25 40T32 40' },
    { tilt: -3, top: 22, bottom: 28, mouth: 'M18 37Q25 47 32 37Z' },
    { tilt: 5, top: 30, bottom: 34, mouth: 'M20 41L30 38' },
    { tilt: -6, top: 34, bottom: 24, mouth: 'M19 38Q25 44 31 38' },
    { tilt: 4, top: 26, bottom: 30, mouth: 'M19 42Q25 36 31 42' },
  ];
</script>

<div class="viz" class:awake aria-hidden="true">
  <div class="row">
    {#each CARDS as c, i (i)}
      <svg class="card" class:cat={i === CAT} viewBox="0 0 50 64" style:--k={i} style:--tilt="{c.tilt}deg">
        <rect class="paper" x="1" y="1" width="48" height="62" rx="5" />
        <path class="text" d="M{25 - c.top / 2} 9H{25 + c.top / 2}M{25 - c.bottom / 2} 55H{25 + c.bottom / 2}" />
        {#if i === CAT}
          <path class="fur" d="M13 30L12 18Q12.5 16 14.5 17L21 21.5H29L35.5 17Q37.5 16 38 18L37 30C39 41 33 47 25 47C17 47 11 41 13 30Z" />
          <path class="shades" d="M9.5 28H40.5V31H38.5V34H36.5V36H29V34H27V31H23V34H21V36H13.5V34H11.5V31H9.5Z" />
        {:else}
          <circle class="face" cx="25" cy="32" r="14" />
          <circle class="eye" cx="20" cy="29" r="1.7" />
          <circle class="eye" cx="30" cy="29" r="1.7" />
          <path class="mouth" d={c.mouth} />
        {/if}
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

  .row {
    --n: 10;
    --u: min(2.2px, calc(100cqh / 72), calc((100cqw - 40px) / (var(--n) * 60)));
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: space-evenly;
  }

  .card {
    width: calc(50 * var(--u));
    height: calc(64 * var(--u));
    flex: none;
    overflow: visible;
    rotate: var(--tilt);
  }

  .paper {
    fill: none;
    stroke: var(--ewo-fg);
    stroke-width: 1.4;
    opacity: 0.3;
  }

  .text {
    fill: none;
    stroke: var(--ewo-fg);
    stroke-width: 4;
    stroke-linecap: round;
    opacity: 0.3;
  }

  .face,
  .mouth {
    fill: none;
    stroke: var(--ewo-fg);
    stroke-width: 1.4;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: 0.45;
  }

  .eye {
    fill: var(--ewo-fg);
    opacity: 0.55;
  }

  .cat .paper,
  .cat .text {
    stroke: var(--ewo-accent);
    opacity: 0.9;
  }

  .fur {
    fill: none;
    stroke: var(--ewo-accent-2);
    stroke-width: 1.8;
    stroke-linejoin: round;
  }

  .shades {
    fill: var(--ewo-fg);
    transform-box: fill-box;
    transform-origin: center;
  }

  .awake .card {
    animation: deal 0.5s cubic-bezier(0.34, 1.5, 0.64, 1) calc(var(--k) * 0.05s) both;
  }

  .awake .shades {
    animation: drop 0.5s cubic-bezier(0.34, 1.5, 0.64, 1) 0.7s both;
  }

  @keyframes deal {
    from {
      transform: translate(-60%, 30%) rotate(-16deg);
      opacity: 0;
    }
  }

  @keyframes drop {
    from {
      transform: translateY(-300%) rotate(-14deg);
      opacity: 0;
    }
  }

  @container (max-width: 760px) {
    .row {
      --n: 8;
    }

    .card:nth-child(n + 9) {
      display: none;
    }
  }

  @container (max-width: 480px) {
    .row {
      --n: 5;
    }

    .card:nth-child(n + 6) {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .awake .card,
    .awake .shades {
      animation: none;
    }
  }
</style>
