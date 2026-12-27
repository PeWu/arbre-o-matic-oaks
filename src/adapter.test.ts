/**
 * Unit tests for the Arbre-o-matic adapter, generation weights, all 11 color schemes,
 * settings schema/parser, and i18n <-> manifest parity.
 */

import { hierarchy } from 'd3-hierarchy';
import { describe, expect, it } from 'vitest';
import type { SimpleData } from '@oaksjs/plugin/types';
import manifest from '../manifest.json' with { type: 'json' };
import { buildArbreHierarchy, findArbreNodeById, formatArbrePersonName } from './adapter.js';
import { createColorResolver, type ColorSchemeId } from './colors.js';
import { getMessages, resolveLocale, SUPPORTED_LOCALES } from './i18n.js';
import { buildSettingsSchema, parseSettings } from './settings.js';
import { applyGenerationWeights } from './weights.js';

const ALL_SCHEMES: ColorSchemeId[] = [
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
];

const GRADIENT_SCHEMES: ColorSchemeId[] = [
  'generation',
  'agedeath',
  'agemarriage',
  'birthdate',
  'childrencount',
];

/** Builds a small 3-generation `SimpleData` fixture for adapter, weight, and color tests. */
function createSampleSimpleData(): SimpleData {
  return {
    individuals: [
      {
        id: 'I1',
        name: { given: 'Marek', surname: 'Kowalski', full: 'Marek Kowalski' },
        sex: 'M',
        birth: { date: { year: 2012, month: 6, day: 19 }, place: 'Kraków, Małopolskie, Polska' },
        famc: ['F1'],
        fams: [],
        mediaIds: [],
      },
      {
        id: 'I2',
        name: { given: 'Łukasz', surname: 'Kowalski', full: 'Łukasz Kowalski' },
        sex: 'M',
        birth: { date: { year: 1982, month: 5, day: 14 }, place: 'Kraków, Polska' },
        death: { date: { year: 2024 } },
        occupations: ['Software Architect'],
        famc: ['F2'],
        fams: ['F1'],
        mediaIds: [],
      },
      {
        id: 'I3',
        name: { given: 'Ewa', surname: 'Zielińska', full: 'Ewa Zielińska' },
        sex: 'F',
        birth: { date: { year: 1984 }, place: 'Gdańsk, Polska' },
        famc: [],
        fams: ['F1'],
        mediaIds: [],
      },
      {
        id: 'I4',
        name: { given: 'Piotr', surname: 'Kowalski', full: 'Piotr Kowalski' },
        sex: 'M',
        birth: { date: { year: 1954 }, place: 'Tarnów, Polska' },
        death: { date: { year: 2020 } },
        occupations: ['Engineer'],
        famc: [],
        fams: ['F2'],
        mediaIds: [],
      },
    ],
    families: [
      {
        id: 'F1',
        husb: 'I2',
        wife: 'I3',
        children: ['I1'],
        marriage: { date: { year: 2009, month: 8, day: 20 }, place: 'Gdańsk, Polska' },
      },
      {
        id: 'F2',
        husb: 'I4',
        children: ['I2'],
        marriage: { date: { year: 1980 } },
      },
    ],
  };
}

describe('Arbre-o-matic adapter, weights, colors, settings & i18n', () => {
  it('builds Sosa hierarchy with marriage rings, reduced places, and children counts', () => {
    const root = buildArbreHierarchy(createSampleSimpleData(), 'I1', {
      maxGenerations: 4,
      showMissing: false,
      yearsOnly: true,
      placesMode: 'reduced',
    });

    expect(root).not.toBeNull();
    expect(root!.sosa).toBe(1);
    expect(root!.marriage.date?.display).toBe('2009');
    expect(root!.marriage.place?.display).toBe('Gdańsk');
    expect(root!.children?.map((c) => [c.sosa, c.id])).toEqual([
      [2, 'I2'],
      [3, 'I3'],
    ]);
    expect(root!.children?.[0]?.occupation).toBe('Software Architect');
    expect(root!.children?.[0]?.childrenCount).toBe(1);
    expect(root!.children?.[0]?.children?.[0]?.sosa).toBe(4);
    expect(findArbreNodeById(root, 'I4')?.sosa).toBe(4);
  });

  it('fills missing ancestor placeholders and computes chronological weights', () => {
    const root = buildArbreHierarchy(createSampleSimpleData(), 'I1', {
      maxGenerations: 3,
      showMissing: true,
      yearsOnly: false,
      placesMode: 'full',
    })!;

    // Ewa (sosa 3) has no parents in dataset, so showMissing adds placeholders 6 and 7
    expect(root.children?.[1]?.children?.map((c) => [c.sosa, c.id])).toEqual([
      [6, null],
      [7, null],
    ]);

    const normalWeight = applyGenerationWeights(root, false, 0.22);
    const timeWeight = applyGenerationWeights(root, true, 0.22);
    expect(normalWeight).toBeGreaterThan(2);
    expect(timeWeight).toBeGreaterThan(2);
  });

  it('handles unnamed people with N.N. display fallback without polluting surname', () => {
    const data: SimpleData = {
      individuals: [
        {
          id: 'I1',
          name: { full: '   ' },
          sex: 'U',
          famc: [],
          fams: [],
          mediaIds: [],
        },
      ],
      families: [],
    };
    const root = buildArbreHierarchy(data, 'I1', {
      maxGenerations: 3,
      showMissing: false,
      yearsOnly: true,
      placesMode: 'reduced',
    })!;
    expect(root.name).toBe('');
    expect(root.surname).toBe('');
    expect(formatArbrePersonName(root)).toBe('N.N.');
    expect(formatArbrePersonName({ name: 'Ada', surname: '' })).toBe('Ada');
  });

  it('formats between and from_to date ranges with end year', () => {
    const data: SimpleData = {
      individuals: [
        {
          id: 'I1',
          name: { given: 'Jan', surname: 'Nowak', full: 'Jan Nowak' },
          sex: 'M',
          birth: { date: { qualifier: 'between', year: 1840, end: { year: 1845 } } },
          death: { date: { qualifier: 'from_to', year: 1901, end: { year: 1903 } } },
          famc: [],
          fams: [],
          mediaIds: [],
        },
      ],
      families: [],
    };
    const root = buildArbreHierarchy(data, 'I1', {
      maxGenerations: 2,
      showMissing: false,
      yearsOnly: true,
      placesMode: 'none',
    })!;
    expect(root.birth.date?.display).toBe('1840–1845');
    expect(root.birth.date?.year).toBe(1840);
    expect(root.death.date?.display).toBe('1901–1903');
    expect(root.death.date?.year).toBe(1901);
  });

  it('guards against ancestor cycles and supports pedigree collapse safely', () => {
    // Cycle: I1 -> parent I2 -> parent I1
    const cyclicData: SimpleData = {
      individuals: [
        { id: 'I1', name: { full: 'Alice' }, sex: 'F', famc: ['F1'], fams: ['F2'], mediaIds: [] },
        { id: 'I2', name: { full: 'Bob' }, sex: 'M', famc: ['F2'], fams: ['F1'], mediaIds: [] },
      ],
      families: [
        { id: 'F1', husb: 'I2', children: ['I1'] },
        { id: 'F2', wife: 'I1', children: ['I2'] },
      ],
    };
    const cyclicRoot = buildArbreHierarchy(cyclicData, 'I1', {
      maxGenerations: 6,
      showMissing: false,
      yearsOnly: true,
      placesMode: 'none',
    })!;
    expect(cyclicRoot.id).toBe('I1');
    expect(cyclicRoot.children?.map((c) => c.id)).toEqual(['I2']);
    // I2's parent I1 is already on the ancestry path, so recursion terminates safely
    expect(cyclicRoot.children?.[0]?.children).toBeUndefined();

    // Pedigree collapse: I4 is grandfather on both paternal and maternal sides
    const collapseData: SimpleData = {
      individuals: [
        { id: 'I1', name: { full: 'Child' }, sex: 'M', famc: ['F1'], fams: [], mediaIds: [] },
        { id: 'I2', name: { full: 'Father' }, sex: 'M', famc: ['F2'], fams: ['F1'], mediaIds: [] },
        { id: 'I3', name: { full: 'Mother' }, sex: 'F', famc: ['F3'], fams: ['F1'], mediaIds: [] },
        {
          id: 'I4',
          name: { full: 'Shared Granddad' },
          sex: 'M',
          famc: [],
          fams: ['F2', 'F3'],
          mediaIds: [],
        },
      ],
      families: [
        { id: 'F1', husb: 'I2', wife: 'I3', children: ['I1'] },
        { id: 'F2', husb: 'I4', children: ['I2'] },
        { id: 'F3', husb: 'I4', children: ['I3'] },
      ],
    };
    const collapseRoot = buildArbreHierarchy(collapseData, 'I1', {
      maxGenerations: 4,
      showMissing: false,
      yearsOnly: true,
      placesMode: 'none',
    })!;
    expect(collapseRoot.children?.[0]?.children?.[0]).toMatchObject({ id: 'I4', sosa: 4 });
    expect(collapseRoot.children?.[1]?.children?.[0]).toMatchObject({ id: 'I4', sosa: 6 });
  });

  it('resolves all 11 color schemes in both light and dark modes with readable contrast', () => {
    const root = buildArbreHierarchy(createSampleSimpleData(), 'I1', {
      maxGenerations: 4,
      showMissing: true,
      yearsOnly: true,
      placesMode: 'reduced',
    })!;
    const h = hierarchy(root);
    const knownNodes = h.descendants().filter((d) => d.data.id !== null);

    for (const scheme of ALL_SCHEMES) {
      const light = createColorResolver(h, scheme, 'light');
      const dark = createColorResolver(h, scheme, 'dark');

      for (const d of knownNodes) {
        const lRgb = light.getCellRgb(d.data);
        const dRgb = dark.getCellRgb(d.data);
        expect(lRgb).toHaveLength(3);
        expect(dRgb).toHaveLength(3);
        for (const ch of [...lRgb, ...dRgb]) {
          expect(ch).toBeGreaterThanOrEqual(0);
          expect(ch).toBeLessThanOrEqual(255);
        }
        expect(['#0f172a', '#f8fafc']).toContain(light.textFillFor(d.data, false));
        expect(['#0f172a', '#f8fafc']).toContain(dark.textFillFor(d.data, false));
      }

      if (GRADIENT_SCHEMES.includes(scheme)) {
        // Dark-mode gradient ramps must use dark-appropriate fills and light text
        for (const d of knownNodes) {
          const [r, g, b] = dark.getCellRgb(d.data);
          const lum = r * 0.299 + g * 0.587 + b * 0.114;
          expect(lum).toBeLessThan(155);
          expect(dark.textFillFor(d.data, false)).toBe('#f8fafc');
        }
      }
    }
  });

  it('normalizes valid and out-of-range settings and builds localized schemas for EN/PL/FR', () => {
    expect(parseSettings(undefined)).toMatchObject({
      maxGenerations: 6,
      angleDeg: 210,
      colorScheme: 'sex',
      placesMode: 'reduced',
    });
    expect(
      parseSettings({
        generations: '99',
        angle: '45',
        colorScheme: 'bogus',
        placesMode: 'invalid',
      }),
    ).toMatchObject({
      maxGenerations: 6,
      angleDeg: 210,
      colorScheme: 'sex',
      placesMode: 'reduced',
    });

    for (const locale of SUPPORTED_LOCALES) {
      const schema = buildSettingsSchema(locale);
      expect(schema.sections).toHaveLength(2);
      const keys = schema.sections.flatMap((s) => s.fields.map((f) => f.key));
      expect(keys).toEqual([
        'generations',
        'angle',
        'colorScheme',
        'chronologyMode',
        'showMarriages',
        'showMissing',
        'placesMode',
        'yearsOnly',
        'givenFirst',
        'firstNameOnly',
        'invertTextArc',
      ]);
      for (const section of schema.sections) {
        expect(section.title.trim().length).toBeGreaterThan(0);
        for (const field of section.fields) {
          expect(field.label.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('keeps all 15 i18n catalogs in exact parity with EN and manifest.json', () => {
    expect([...SUPPORTED_LOCALES].sort()).toEqual([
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
    ]);

    const en = getMessages('en');
    const enKeys = Object.keys(en).sort();
    expect(en.title).toBe(manifest.title);
    expect(manifest.capabilities.queries).toEqual(['getAncestors', 'getPeople']);

    const manifestLocales = manifest.locales as Record<
      string,
      { title: string; description: string; readme?: string }
    >;
    expect(Object.keys(manifestLocales).sort()).toEqual(
      SUPPORTED_LOCALES.filter((l) => l !== 'en').sort(),
    );

    for (const locale of SUPPORTED_LOCALES) {
      expect(resolveLocale(locale)).toBe(locale);
      expect(resolveLocale(`${locale.toUpperCase()}-XX`)).toBe(locale);
      expect(resolveLocale(` ${locale}_YY.UTF-8@euro `)).toBe(locale);

      const catalog = getMessages(locale);
      expect(Object.keys(catalog).sort(), `key mismatch for ${locale}`).toEqual(enKeys);

      if (locale !== 'en') {
        const entry = manifestLocales[locale];
        expect(entry, `missing manifest.locales.${locale}`).toBeDefined();
        expect(catalog.title).toBe(entry.title);
        expect(entry.title.length).toBeLessThanOrEqual(120);
        expect(entry.description.trim().length).toBeGreaterThan(0);
        expect(entry.description.length).toBeLessThanOrEqual(500);
        expect(entry.readme).toBeUndefined();
      }

      for (const [key, value] of Object.entries(catalog)) {
        const enValue = en[key as keyof typeof en];
        expect(typeof value, `type mismatch for ${locale}.${key}`).toBe(typeof enValue);
        if (typeof value === 'string') {
          expect(value.trim().length, `empty string for ${locale}.${key}`).toBeGreaterThan(0);
        } else {
          const formatted = value(42);
          expect(
            formatted.trim().length,
            `empty formatted sosa for ${locale}.${key}`,
          ).toBeGreaterThan(0);
          expect(formatted, `missing numeric placeholder for ${locale}.${key}`).toContain('42');
        }
      }
    }

    for (const fallback of [
      undefined,
      '',
      '  ',
      'xx',
      'zz-ZZ',
      'ja-JP',
      'constructor',
      'toString',
    ]) {
      expect(resolveLocale(fallback)).toBe('en');
      expect(getMessages(fallback)).toBe(en);
    }
  });
});
