/**
 * Localized UI messages for the Arbre-o-matic Fan Chart plugin (15 locales).
 */

import { BG } from './locales/bg.js';
import { CS } from './locales/cs.js';
import { DE } from './locales/de.js';
import { EN } from './locales/en.js';
import { ES } from './locales/es.js';
import { FI } from './locales/fi.js';
import { FR } from './locales/fr.js';
import { HU } from './locales/hu.js';
import { IT } from './locales/it.js';
import { NL } from './locales/nl.js';
import { PL } from './locales/pl.js';
import { PT } from './locales/pt.js';
import { RU } from './locales/ru.js';
import { SV } from './locales/sv.js';
import { UK } from './locales/uk.js';

export interface ArbreMessages {
  title: string;
  sectionLayout: string;
  sectionContent: string;
  generations: string;
  angle: string;
  chronologyMode: string;
  chronologyDesc: string;
  showMarriages: string;
  showMissing: string;
  colorScheme: string;
  schemeSex: string;
  schemeGeneration: string;
  schemePatronym: string;
  schemeBirthTown: string;
  schemeBirthRegion: string;
  schemeAgeDeath: string;
  schemeAgeMarriage: string;
  schemeBirthDate: string;
  schemeOccupation: string;
  schemeChildrenCount: string;
  schemeNone: string;
  placesMode: string;
  placesReduced: string;
  placesFull: string;
  placesNone: string;
  yearsOnly: string;
  givenFirst: string;
  firstNameOnly: string;
  invertTextArc: string;
  emptyNoRoot: string;
  emptyNotFound: string;
  loadError: string;
  loading: string;
  partialNotice: string;
  dismissNotice: string;
  unnamed: string;
  selectedPersonFallback: string;
  zoomIn: string;
  zoomOut: string;
  zoomFit: string;
  setAsRoot: string;
  sosaLabel: (n: number) => string;
}

export const SUPPORTED_LOCALES = [
  'bg',
  'cs',
  'de',
  'en',
  'es',
  'fi',
  'fr',
  'hu',
  'it',
  'nl',
  'pl',
  'pt',
  'ru',
  'sv',
  'uk',
] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

const CATALOGS: Record<SupportedLocale, ArbreMessages> = {
  bg: BG,
  cs: CS,
  de: DE,
  en: EN,
  es: ES,
  fi: FI,
  fr: FR,
  hu: HU,
  it: IT,
  nl: NL,
  pl: PL,
  pt: PT,
  ru: RU,
  sv: SV,
  uk: UK,
};

/** Resolves a BCP-47 or POSIX locale tag to a supported primary subtag (defaults to `'en'`). */
export function resolveLocale(locale: string | undefined): SupportedLocale {
  const primary = locale
    ?.trim()
    .split(/[-_.@]/)[0]
    ?.toLowerCase();
  if (primary && Object.hasOwn(CATALOGS, primary)) {
    return primary as SupportedLocale;
  }
  return 'en';
}

/** Returns the localized message catalog matching `locale` (defaults to English). */
export function getMessages(locale: string | undefined): ArbreMessages {
  return CATALOGS[resolveLocale(locale)];
}
