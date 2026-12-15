/**
 * Unit tests for the Arbre-o-matic adapter, generation weights, color resolver, and settings parser.
 */

import { hierarchy } from 'd3-hierarchy';
import { describe, expect, it } from 'vitest';
import type { SimpleData } from '@oaksjs/plugin/types';
import { buildArbreHierarchy, findArbreNodeById } from './adapter.js';
import { createColorResolver } from './colors.js';
import { parseSettings } from './settings.js';
import { applyGenerationWeights } from './weights.js';

/** Builds a small 3-generation `SimpleData` fixture for adapter and weight tests. */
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
      },
    ],
  };
}

describe('Arbre-o-matic adapter, weights, colors & settings', () => {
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

  it('resolves dual, gradient, and textual color schemes with contrast text fills', () => {
    const root = buildArbreHierarchy(createSampleSimpleData(), 'I1', {
      maxGenerations: 4,
      showMissing: false,
      yearsOnly: true,
      placesMode: 'reduced',
    })!;
    const h = hierarchy(root);

    const sexColors = createColorResolver(h, 'sex', 'light');
    expect(sexColors.getCellRgb(root)).toEqual([216, 240, 255]);
    expect(sexColors.textFillFor(root, false)).toBe('#0f172a');

    const darkSexColors = createColorResolver(h, 'sex', 'dark');
    expect(darkSexColors.textFillFor(root, false)).toBe('#f8fafc');

    const townColors = createColorResolver(h, 'birthtown', 'light');
    expect(townColors.getCellRgb(root)).toHaveLength(3);
  });

  it('normalizes valid and out-of-range settings safely', () => {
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
  });
});
