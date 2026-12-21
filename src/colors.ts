/*!
 * Arbre-o-matic color scheme engine
 * Ported from FlorianCassayre/Arbre-o-matic (assets/scripts/arbreomatic/fan.js & ui.js)
 * Copyright (c) 2019 Florian Cassayre (https://github.com/FlorianCassayre/Arbre-o-matic)
 * Licensed under the MIT License.
 */

import type { HierarchyNode } from 'd3-hierarchy';
import type { ArbreNode } from './adapter.js';

export type ColorSchemeId =
  | 'sex'
  | 'generation'
  | 'patronym'
  | 'birthtown'
  | 'birthregion'
  | 'agedeath'
  | 'agemarriage'
  | 'birthdate'
  | 'occupation'
  | 'childrencount'
  | 'none';

export type Rgb = [number, number, number];

type ColorSchemeSpec =
  | { type: 'none' }
  | { type: 'dual'; f: (d: ArbreNode) => boolean | null; color1: string; color2: string }
  | {
      type: 'gradient';
      f: (d: ArbreNode) => number | null;
      colorStart: string;
      colorEnd: string;
      darkColorStart: string;
      darkColorEnd: string;
    }
  | { type: 'textual'; f: (d: ArbreNode) => string | null };

export interface ColorResolver {
  getCellRgb: (node: ArbreNode) => Rgb;
  textFillFor: (node: ArbreNode, isMarriage: boolean) => string;
  marriageFill: string;
  strokeColor: string;
}

const COLOR_SCHEMES: Record<ColorSchemeId, ColorSchemeSpec> = {
  none: { type: 'none' },
  sex: { type: 'dual', f: (d) => d.sex, color1: '#d8f0ff', color2: '#ffdce9' },
  generation: {
    type: 'gradient',
    f: (d) => d.generation,
    colorStart: '#fbc79f',
    colorEnd: '#ceffce',
    darkColorStart: '#7c3f1d',
    darkColorEnd: '#1d5e3a',
  },
  agedeath: {
    type: 'gradient',
    f: (d) => {
      const by = d.birth.date?.year;
      const dy = d.death.date?.year;
      if (by === undefined || dy === undefined) return null;
      return dy - by;
    },
    colorStart: '#f9b4b4',
    colorEnd: '#bafcff',
    darkColorStart: '#7a2832',
    darkColorEnd: '#155e75',
  },
  agemarriage: {
    type: 'gradient',
    f: (d) => {
      const by = d.birth.date?.year;
      const my = d.parentNode?.marriage.date?.year;
      if (by === undefined || my === undefined) return null;
      return my - by;
    },
    colorStart: '#8ef389',
    colorEnd: '#d5b4f9',
    darkColorStart: '#1e5c35',
    darkColorEnd: '#55327a',
  },
  birthdate: {
    type: 'gradient',
    f: (d) => d.birth.date?.year ?? null,
    colorStart: '#5b6474',
    colorEnd: '#bafcff',
    darkColorStart: '#273449',
    darkColorEnd: '#145d75',
  },
  patronym: { type: 'textual', f: (d) => d.surname || null },
  birthtown: { type: 'textual', f: (d) => d.birth.place?.town ?? null },
  birthregion: {
    type: 'textual',
    f: (d) => d.birth.place?.region ?? d.birth.place?.country ?? null,
  },
  occupation: { type: 'textual', f: (d) => d.occupation },
  childrencount: {
    type: 'gradient',
    f: (d) => d.childrenCount,
    colorStart: '#bafcff',
    colorEnd: '#f9b4b4',
    darkColorStart: '#155e75',
    darkColorEnd: '#7a2832',
  },
};

/** Converts a 3- or 6-digit hex color string into an `[r, g, b]` tuple. */
function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = Number.parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Converts normalized HSL values (`0..1`) into an `[r, g, b]` tuple (`0..255`). */
function hslToRgb(h: number, s: number, l: number): Rgb {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number): number => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

/** Deterministically shuffles `arr` in place using a linear congruential generator. */
function seededShuffle<T>(arr: T[], seed = 42): T[] {
  let s = seed >>> 0;
  const rand = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

/**
 * Builds a color resolver for the active `colorScheme` and `theme`, computing gradient ranges
 * or distinct categorical hues across the hierarchy.
 */
export function createColorResolver(
  rootNode: HierarchyNode<ArbreNode>,
  colorScheme: ColorSchemeId,
  theme: 'light' | 'dark',
): ColorResolver {
  const isDark = theme === 'dark';
  const defaultIndividualRgb: Rgb = isDark ? [30, 41, 59] : [255, 255, 255];
  const emptySlotRgb: Rgb = isDark ? [23, 32, 51] : [248, 250, 252];
  const marriageFill = isDark ? '#334155' : '#efefef';
  const strokeColor = isDark ? '#64748b' : '#1e293b';

  const scheme = COLOR_SCHEMES[colorScheme] ?? COLOR_SCHEMES.sex;
  let valueColorFn: (val: unknown) => Rgb = () => defaultIndividualRgb;

  if (scheme.type === 'gradient') {
    const vals: number[] = [];
    rootNode.each((d) => {
      if (d.data.id === null) return;
      const v = scheme.f(d.data);
      if (v !== null && Number.isFinite(v)) vals.push(v);
    });
    const minVal = vals.length ? Math.min(...vals) : 0;
    const maxVal = vals.length ? Math.max(...vals) : 1;
    const c1 = hexToRgb(isDark ? scheme.darkColorStart : scheme.colorStart);
    const c2 = hexToRgb(isDark ? scheme.darkColorEnd : scheme.colorEnd);
    valueColorFn = (raw) => {
      if (typeof raw !== 'number' || !Number.isFinite(raw)) return defaultIndividualRgb;
      const t = maxVal !== minVal ? (raw - minVal) / (maxVal - minVal) : 0.5;
      return [
        Math.round(t * (c2[0] - c1[0]) + c1[0]),
        Math.round(t * (c2[1] - c1[1]) + c1[1]),
        Math.round(t * (c2[2] - c1[2]) + c1[2]),
      ];
    };
  } else if (scheme.type === 'textual') {
    const seen = new Set<string>();
    const unique: string[] = [];
    rootNode.each((d) => {
      if (d.data.id === null) return;
      const v = scheme.f(d.data)?.trim();
      if (v && !seen.has(v)) {
        seen.add(v);
        unique.push(v);
      }
    });
    seededShuffle(unique, 42);
    const indexMap = new Map<string, number>();
    unique.forEach((v, i) => indexMap.set(v, i));
    const sat = isDark ? 0.48 : 0.72;
    const light = isDark ? 0.36 : 0.84;
    valueColorFn = (raw) => {
      if (typeof raw !== 'string' || !raw.trim()) return defaultIndividualRgb;
      const idx = indexMap.get(raw.trim());
      if (idx === undefined || unique.length === 0) return defaultIndividualRgb;
      return hslToRgb(idx / unique.length, sat, light);
    };
  }

  const getCellRgb = (node: ArbreNode): Rgb => {
    if (node.id === null) return emptySlotRgb;
    if (scheme.type === 'none') return defaultIndividualRgb;
    if (scheme.type === 'dual') {
      const v = scheme.f(node);
      if (v === null) return defaultIndividualRgb;
      if (isDark) {
        return v ? [30, 58, 95] : [80, 32, 56];
      }
      return hexToRgb(v ? scheme.color1 : scheme.color2);
    }
    return valueColorFn(scheme.f(node));
  };

  const textFillFor = (node: ArbreNode, isMarriage: boolean): string => {
    if (isMarriage) return isDark ? '#e2e8f0' : '#1e293b';
    const [r, g, b] = getCellRgb(node);
    const lum = r * 0.299 + g * 0.587 + b * 0.114;
    return lum > 155 ? '#0f172a' : '#f8fafc';
  };

  return { getCellRgb, textFillFor, marriageFill, strokeColor };
}
