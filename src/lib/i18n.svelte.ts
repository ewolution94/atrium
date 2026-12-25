// English and German: the one picked in Settings, else Dashboard's default (#ewo-config), else the
// browser's (src/lib/defaults.ts). The choice is kept under `ewo:lang` (the landing's key; Default
// removes it); public/boot.js applies the same before first paint.

import { readConfig } from '../../vendor/ewo/elements/config-client.js';
import { themeShift } from '../../vendor/ewo/elements/theme-shift.js';
import { languageFor } from './defaults';
import type { Lang } from './types';

const KEY = 'ewo:lang';

export type LangPref = 'system' | Lang;

const browser = (): Lang => (navigator.language?.toLowerCase().startsWith('de') ? 'de' : 'en');

function storedPref(): LangPref {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === 'en' || stored === 'de') return stored;
  } catch {
    // storage blocked: follow the browser
  }
  return 'system';
}

const resolve = (pref: LangPref): Lang => languageFor(pref, readConfig().lang, browser());

/** `pref`: the choice in Settings. `lang`: the language on screen, which follows it. */
export const i18n = $state({ pref: storedPref(), lang: resolve(storedPref()) });

function show(lang: Lang) {
  i18n.lang = lang;
  document.documentElement.lang = lang;
}

/**
 * A pick in Settings. When it changes the language on screen, the page blurs for a moment while the
 * new one comes in (Folio's themeShift, like a theme change).
 */
export function setLanguage(pref: LangPref) {
  i18n.pref = pref;
  try {
    if (pref === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {
    // not kept, still applied
  }
  const next = resolve(pref);
  if (next !== i18n.lang) themeShift(() => show(next));
}

// The browser's own language changing under Default applies at once (unless Dashboard set one).
addEventListener('languagechange', () => {
  if (i18n.pref === 'system') show(resolve('system'));
});

const STRINGS = {
  en: {
    apps: 'apps',
    allOperational: 'All operational',
    degraded: '{n} degraded',
    down: '{n} down',
    statusUnknown: 'Status unknown',
    checked: 'Checked {time}',
    lastKnown: 'Last known, {time}',
    open: 'Open',
    howItWorks: 'How it works',
    source: 'Source',
    allApps: 'All apps',
    kind: 'Kind',
    webApp: 'Web app',
    stack: 'Stack',
    since: 'Since',
    address: 'Address',
    uptime: 'Uptime',
    days90: '90 days',
    daysAgo: '90 days ago',
    today: 'Today',
    wall: 'Wall',
    icons: 'Icons',
    layout: 'Layout',
    search: 'Search',
    openApp: 'Open an app',
    move: 'move',
    details: 'details',
    close: 'Close',
    settings: 'Settings',
    general: 'General',
    private: 'Private',
    yours: 'Only for you',
    signIn: 'Sign in',
    signOut: 'Sign out',
    notLive: 'Not live yet',
    draftShown: 'Preview of your draft from Dashboard. Not live yet: it follows your changes there until you apply or discard.',
    draftMissing: 'This draft is over: applied or discarded in Dashboard, or a day old. Below is the live wall.',
    draftSignIn: 'Sign in to see the draft from Dashboard. Below is the live wall.',
    draftNoLogin: 'Previews need the owner’s sign-in, which is off here. Below is the live wall.',
    draftClose: 'Close preview',
    theme: 'Theme',
    week: 'Week {n}',
    playoffs: 'Playoffs',
    playoffPicture: 'Playoff picture',
    live: 'Live',
    upOf: '{up} of {of} up',
    up: 'up',
    pasteLink: 'Paste a YouTube link',
    openInFermata: 'Open in Fermata',
    vegan: 'Vegan',
    vegetarian: 'Vegetarian',
    closed: 'Closed',
    nothing: 'Nothing found',
    statusFrom: 'Status from Pulse',
  },
  de: {
    apps: 'Apps',
    allOperational: 'Alles in Betrieb',
    degraded: '{n} eingeschränkt',
    down: '{n} ausgefallen',
    statusUnknown: 'Status unbekannt',
    checked: 'Geprüft {time}',
    lastKnown: 'Zuletzt bekannt, {time}',
    open: 'Öffnen',
    howItWorks: 'So funktioniert’s',
    source: 'Quellcode',
    allApps: 'Alle Apps',
    kind: 'Art',
    webApp: 'Web-App',
    stack: 'Stack',
    since: 'Seit',
    address: 'Adresse',
    uptime: 'Verfügbarkeit',
    days90: '90 Tage',
    daysAgo: 'vor 90 Tagen',
    today: 'Heute',
    wall: 'Wand',
    icons: 'Symbole',
    layout: 'Ansicht',
    search: 'Suchen',
    openApp: 'App öffnen',
    move: 'wählen',
    details: 'Details',
    close: 'Schließen',
    settings: 'Einstellungen',
    general: 'Allgemein',
    private: 'Privat',
    yours: 'Nur für dich',
    signIn: 'Anmelden',
    signOut: 'Abmelden',
    notLive: 'Noch nicht live',
    draftShown: 'Vorschau deines Entwurfs aus Dashboard. Noch nicht live: Sie folgt deinen Änderungen dort, bis du übernimmst oder verwirfst.',
    draftMissing: 'Dieser Entwurf ist vorbei: in Dashboard übernommen oder verworfen, oder einen Tag alt. Darunter die Wand, wie sie live ist.',
    draftSignIn: 'Melde dich an, um den Entwurf aus Dashboard zu sehen. Darunter die Wand, wie sie live ist.',
    draftNoLogin: 'Vorschauen brauchen die Anmeldung des Besitzers, die hier aus ist. Darunter die Wand, wie sie live ist.',
    draftClose: 'Vorschau schließen',
    theme: 'Design',
    week: 'Woche {n}',
    playoffs: 'Playoffs',
    playoffPicture: 'Playoff-Bild',
    live: 'Live',
    upOf: '{up} von {of} erreichbar',
    up: 'erreichbar',
    pasteLink: 'YouTube-Link einfügen',
    openInFermata: 'In Fermata öffnen',
    vegan: 'Vegan',
    vegetarian: 'Vegetarisch',
    closed: 'Geschlossen',
    nothing: 'Nichts gefunden',
    statusFrom: 'Status von Pulse',
  },
} satisfies Record<Lang, Record<string, string>>;

export type Key = keyof typeof STRINGS.en;

/** A string in the current language, with {name} placeholders filled in. */
export function t(key: Key, vars: Record<string, string | number> = {}): string {
  return STRINGS[i18n.lang][key].replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ''));
}

const times = new Map<string, Intl.DateTimeFormat>();
function format(lang: Lang, options: Intl.DateTimeFormatOptions) {
  const key = lang + JSON.stringify(options);
  let f = times.get(key);
  if (!f) times.set(key, (f = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-GB', { timeZone: 'Europe/Berlin', ...options })));
  return f;
}

/** 17:31, in Berlin time (where the apps and their canteen live). */
export const clock = (ms: number) => format(i18n.lang, { hour: '2-digit', minute: '2-digit' }).format(ms);

/** 17:31 for today, "23 Dec, 17:31" for another day. */
export const moment = (ms: number) => {
  const day = { day: 'numeric', month: 'short' } as const;
  const same = format(i18n.lang, day).format(ms) === format(i18n.lang, day).format(Date.now());
  return same ? clock(ms) : `${format(i18n.lang, day).format(ms)}, ${clock(ms)}`;
};

/** "Mon" / "Mo" for a YYYY-MM-DD date. */
export const weekday = (date: string) => format(i18n.lang, { weekday: 'short' }).format(new Date(`${date}T12:00:00Z`)).replace(/\.$/, '');

/** "2 Oct" / "2. Okt." for a YYYY-MM-DD date. */
export const dayMonth = (date: string) => format(i18n.lang, { day: 'numeric', month: 'short' }).format(new Date(`${date}T12:00:00Z`));

/** 99.9% / 99,9%: the language's decimal mark, no space before the sign. */
export const percent = (n: number) => `${n.toLocaleString(i18n.lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: 1 })}%`;

/** Prices as the user writes them in both languages: 5,80€. */
export const price = (euros: number) => `${euros.toFixed(2).replace('.', ',')}€`;
