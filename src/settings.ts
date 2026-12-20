/**
 * Declarative OAKS settings schema and typed parser for the Arbre-o-matic Fan Chart plugin.
 */

import type { SettingsSchema, SettingsValues } from '@oaksjs/plugin';
import { mergeSettings } from '@oaksjs/plugin/helpers';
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

const DEFAULT_RAW_SETTINGS: SettingsValues = {
  generations: 6,
  angle: '210',
  colorScheme: 'sex',
  showMarriages: true,
  chronologyMode: false,
  showMissing: false,
  placesMode: 'reduced',
  yearsOnly: true,
  givenFirst: true,
  firstNameOnly: false,
  invertTextArc: true,
};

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
  const merged = mergeSettings(DEFAULT_RAW_SETTINGS, raw);
  const g = Number(merged.generations);
  const a = Number(merged.angle);
  const schemeRaw = String(merged.colorScheme) as ColorSchemeId;
  const placesRaw = String(merged.placesMode);
  return {
    maxGenerations: Number.isInteger(g) && g >= 2 && g <= 10 ? g : 6,
    angleDeg: Number.isFinite(a) && a >= 180 && a <= 360 ? a : 210,
    colorScheme: VALID_SCHEMES.has(schemeRaw) ? schemeRaw : 'sex',
    showMarriages: merged.showMarriages !== false,
    chronologyMode: merged.chronologyMode === true,
    showMissing: merged.showMissing === true,
    placesMode: placesRaw === 'full' || placesRaw === 'none' ? placesRaw : 'reduced',
    yearsOnly: merged.yearsOnly !== false,
    givenFirst: merged.givenFirst !== false,
    firstNameOnly: merged.firstNameOnly === true,
    invertTextArc: merged.invertTextArc !== false,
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
            type: 'number',
            label: m.generations,
            min: 2,
            max: 10,
            step: 1,
            default: 6,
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
