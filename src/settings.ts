/**
 * Declarative OAKS settings schema and typed parser for the Arbre-o-matic Fan Chart plugin.
 */

import type { SettingsSchema, SettingsValues } from '@oaksjs/plugin';
import type { PlacesDisplayMode } from './adapter.js';
import type { ColorSchemeId } from './colors.js';
import { getMessages } from './i18n.js';

export interface PluginSettings {
  maxGenerations: number;
  angleDeg: number;
  colorScheme: ColorSchemeId;
  showMarriages: boolean;
  chronologyMode: boolean;
  showMissing: boolean;
  placesMode: PlacesDisplayMode;
  yearsOnly: boolean;
  givenFirst: boolean;
  firstNameOnly: boolean;
  invertTextArc: boolean;
}

const VALID_SCHEMES = new Set<ColorSchemeId>([
  'sex',
  'generation',
  'patronym',
  'birthtown',
  'birthregion',
  'agedeath',
  'agemarriage',
  'birthdate',
  'occupation',
  'childrencount',
  'none',
]);

/** Validates and normalizes raw OAKS `SettingsValues` into strongly typed `PluginSettings`. */
export function parseSettings(raw: SettingsValues | undefined): PluginSettings {
  const g = Number(raw?.generations ?? 6);
  const a = Number(raw?.angle ?? 210);
  const schemeRaw = String(raw?.colorScheme ?? 'sex') as ColorSchemeId;
  const placesRaw = String(raw?.placesMode ?? 'reduced');
  return {
    maxGenerations: Number.isInteger(g) && g >= 2 && g <= 10 ? g : 6,
    angleDeg: Number.isFinite(a) && a >= 180 && a <= 360 ? a : 210,
    colorScheme: VALID_SCHEMES.has(schemeRaw) ? schemeRaw : 'sex',
    showMarriages: raw?.showMarriages !== false,
    chronologyMode: raw?.chronologyMode === true,
    showMissing: raw?.showMissing === true,
    placesMode: placesRaw === 'full' || placesRaw === 'none' ? placesRaw : 'reduced',
    yearsOnly: raw?.yearsOnly !== false,
    givenFirst: raw?.givenFirst !== false,
    firstNameOnly: raw?.firstNameOnly === true,
    invertTextArc: raw?.invertTextArc !== false,
  };
}

/** Builds the localized OAKS `SettingsSchema` describing all configurable fan chart options. */
export function buildSettingsSchema(locale: string): SettingsSchema {
  const m = getMessages(locale);
  return {
    sections: [
      {
        id: 'layout',
        title: m.sectionLayout,
        fields: [
          {
            key: 'generations',
            type: 'select',
            label: m.generations,
            default: '6',
            options: Array.from({ length: 9 }, (_, i) => {
              const v = String(i + 2);
              return { value: v, label: v };
            }),
          },
          {
            key: 'angle',
            type: 'select',
            label: m.angle,
            default: '210',
            options: [
              { value: '180', label: '180°' },
              { value: '210', label: '210°' },
              { value: '240', label: '240°' },
              { value: '270', label: '270°' },
              { value: '360', label: '360°' },
            ],
          },
          {
            key: 'chronologyMode',
            type: 'boolean',
            label: m.chronologyMode,
            description: m.chronologyDesc,
            default: false,
          },
          {
            key: 'showMarriages',
            type: 'boolean',
            label: m.showMarriages,
            default: true,
          },
          {
            key: 'showMissing',
            type: 'boolean',
            label: m.showMissing,
            default: false,
          },
        ],
      },
      {
        id: 'colors',
        title: m.sectionColors,
        fields: [
          {
            key: 'colorScheme',
            type: 'select',
            label: m.colorScheme,
            default: 'sex',
            options: [
              { value: 'sex', label: m.schemeSex },
              { value: 'generation', label: m.schemeGeneration },
              { value: 'patronym', label: m.schemePatronym },
              { value: 'birthtown', label: m.schemeBirthTown },
              { value: 'birthregion', label: m.schemeBirthRegion },
              { value: 'agedeath', label: m.schemeAgeDeath },
              { value: 'agemarriage', label: m.schemeAgeMarriage },
              { value: 'birthdate', label: m.schemeBirthDate },
              { value: 'occupation', label: m.schemeOccupation },
              { value: 'childrencount', label: m.schemeChildrenCount },
              { value: 'none', label: m.schemeNone },
            ],
          },
        ],
      },
      {
        id: 'content',
        title: m.sectionContent,
        fields: [
          {
            key: 'placesMode',
            type: 'select',
            label: m.placesMode,
            default: 'reduced',
            options: [
              { value: 'reduced', label: m.placesReduced },
              { value: 'full', label: m.placesFull },
              { value: 'none', label: m.placesNone },
            ],
          },
          {
            key: 'yearsOnly',
            type: 'boolean',
            label: m.yearsOnly,
            default: true,
          },
          {
            key: 'givenFirst',
            type: 'boolean',
            label: m.givenFirst,
            default: true,
          },
          {
            key: 'firstNameOnly',
            type: 'boolean',
            label: m.firstNameOnly,
            default: false,
          },
          {
            key: 'invertTextArc',
            type: 'boolean',
            label: m.invertTextArc,
            default: true,
          },
        ],
      },
    ],
  };
}
