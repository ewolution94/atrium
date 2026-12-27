<script lang="ts">
  // What a tile shows above its name: a live glimpse where the app has data to give (Clinch,
  // Cantina, Pulse, Aale Spiele's games), its motif where it doesn't, its icon until it has one
  // (Generic). `awake` plays the hover state for good, as on the app's own page.
  import type { AaleTile, App, CantinaTile, ClinchTile, PulseTile } from '../lib/types';
  import Clinch from './viz/Clinch.svelte';
  import Planum from './viz/Planum.svelte';
  import Pulse from './viz/Pulse.svelte';
  import Cantina from './viz/Cantina.svelte';
  import Axioma from './viz/Axioma.svelte';
  import Fermata from './viz/Fermata.svelte';
  import AaleSpiele from './viz/AaleSpiele.svelte';
  import Tcgsl from './viz/Tcgsl.svelte';
  import Schaetzle from './viz/Schaetzle.svelte';
  import Vollmond from './viz/Vollmond.svelte';
  import Kritzle from './viz/Kritzle.svelte';
  import Cdnms from './viz/Cdnms.svelte';
  import Stichle from './viz/Stichle.svelte';
  import Stammtisch from './viz/Stammtisch.svelte';
  import Wuerfle from './viz/Wuerfle.svelte';
  import Yksi from './viz/Yksi.svelte';
  import Skibbo from './viz/Skibbo.svelte';
  import Randomiser from './viz/Randomiser.svelte';
  import Curveextreme from './viz/Curveextreme.svelte';
  import Pokeproxy from './viz/Pokeproxy.svelte';
  import Pitcher from './viz/Pitcher.svelte';
  import Fundus from './viz/Fundus.svelte';
  import Linea from './viz/Linea.svelte';
  import Wichtle from './viz/Wichtle.svelte';
  import Verso from './viz/Verso.svelte';
  import Encore from './viz/Encore.svelte';
  import Werkling from './viz/Werkling.svelte';
  import Haeusle from './viz/Haeusle.svelte';
  import Census from './viz/Census.svelte';
  import Folio from './viz/Folio.svelte';
  import Dashboard from './viz/Dashboard.svelte';
  import Continuum from './viz/Continuum.svelte';
  import Taeterle from './viz/Taeterle.svelte';
  import Mememaker from './viz/Mememaker.svelte';
  import Rewind from './viz/Rewind.svelte';
  import Generic from './viz/Generic.svelte';

  let { app, awake = false }: { app: App; awake?: boolean } = $props();
</script>

{#if app.slug === 'clinch'}
  <Clinch tile={app.tile as ClinchTile | null} {awake} />
{:else if app.slug === 'planum'}
  <Planum {awake} />
{:else if app.slug === 'pulse'}
  <Pulse tile={app.tile as PulseTile | null} {awake} />
{:else if app.slug === 'cantina'}
  <Cantina tile={app.tile as CantinaTile | null} {awake} />
{:else if app.slug === 'axioma'}
  <Axioma {awake} />
{:else if app.slug === 'fermata'}
  <Fermata url={app.url} {awake} />
{:else if app.slug === 'aale-spiele'}
  <AaleSpiele tile={app.tile as AaleTile | null} {awake} />
{:else if app.slug === 'tcgsl'}
  <Tcgsl {awake} />
{:else if app.slug === 'schaetzle'}
  <Schaetzle {awake} />
{:else if app.slug === 'vollmond'}
  <Vollmond {awake} />
{:else if app.slug === 'kritzle'}
  <Kritzle {awake} />
{:else if app.slug === 'cdnms'}
  <Cdnms {awake} />
{:else if app.slug === 'stichle'}
  <Stichle {awake} />
{:else if app.slug === 'stammtisch'}
  <Stammtisch {awake} />
{:else if app.slug === 'wuerfle'}
  <Wuerfle {awake} />
{:else if app.slug === 'yksi'}
  <Yksi {awake} />
{:else if app.slug === 'skibbo'}
  <Skibbo {awake} />
{:else if app.slug === 'randomiser'}
  <Randomiser {awake} />
{:else if app.slug === 'curveextreme'}
  <Curveextreme {awake} />
{:else if app.slug === 'pokeproxy'}
  <Pokeproxy {awake} />
{:else if app.slug === 'pitcher'}
  <Pitcher {awake} />
{:else if app.slug === 'fundus'}
  <Fundus {awake} />
{:else if app.slug === 'linea'}
  <Linea {awake} />
{:else if app.slug === 'wichtle'}
  <Wichtle {awake} />
{:else if app.slug === 'continuum'}
  <Continuum {awake} />
{:else if app.slug === 'taeterle'}
  <Taeterle {awake} />
{:else if app.slug === 'mememaker'}
  <Mememaker {awake} />
{:else if app.slug === 'rewind'}
  <Rewind {awake} />
{:else if app.slug === 'verso'}
  <Verso {awake} />
{:else if app.slug === 'encore'}
  <Encore {awake} />
{:else if app.slug === 'werkling'}
  <Werkling {awake} />
{:else if app.slug === 'haeusle'}
  <Haeusle {awake} />
{:else if app.slug === 'census'}
  <Census {awake} />
{:else if app.slug === 'folio'}
  <Folio {awake} />
{:else if app.slug === 'dashboard'}
  <Dashboard {awake} />
{:else}
  <Generic slug={app.slug} {awake} />
{/if}
