/**
 * Adapter converting OAKS `SimpleData` records into Arbre-o-matic's Sosa-numbered ancestor tree.
 */

import type { SimpleData, SimpleDate, SimpleEvent, SimpleIndividual } from '@oaksjs/plugin/types';
import { indexSimpleData } from '@oaksjs/plugin/helpers';

export type PlacesDisplayMode = 'reduced' | 'full' | 'none';

export interface ArbreDate {
  display: string;
  year?: number;
}

export interface ArbrePlace {
  display: string;
  town?: string;
  region?: string;
  country?: string;
}

export interface ArbreEvent {
  date?: ArbreDate;
  place?: ArbrePlace;
}

export interface ArbreNode {
  id: string | null;
  sosa: number;
  generation: number;
  name: string;
  surname: string;
  /** `true` for male, `false` for female, `null` for unknown. */
  sex: boolean | null;
  birth: ArbreEvent;
  death: ArbreEvent;
  marriage: ArbreEvent;
  occupation: string | null;
  childrenCount: number | null;
  weight: number;
  parentNode: ArbreNode | null;
  children?: ArbreNode[];
}

export interface AdapterOptions {
  maxGenerations: number;
  showMissing: boolean;
  yearsOnly: boolean;
  placesMode: PlacesDisplayMode;
}

/** Zero-pads a 1-digit calendar component to two characters. */
function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Formats an OAKS `SimpleDate` into compact Arbre-o-matic display text and numeric year. */
function formatArbreDate(date: SimpleDate | undefined, yearsOnly: boolean): ArbreDate | undefined {
  if (!date) return undefined;
  const prefix =
    date.qualifier === 'about' || date.qualifier === 'estimated' || date.qualifier === 'calculated'
      ? '~'
      : date.qualifier === 'before'
        ? '<'
        : date.qualifier === 'after'
          ? '>'
          : '';
  const year = typeof date.year === 'number' && Number.isFinite(date.year) ? date.year : undefined;
  if (year === undefined) {
    const raw = date.raw?.trim();
    return raw ? { display: raw } : undefined;
  }

  const endYear =
    (date.qualifier === 'between' || date.qualifier === 'from_to') &&
    typeof date.end?.year === 'number' &&
    Number.isFinite(date.end.year)
      ? date.end.year
      : undefined;
  const endSuffix = endYear !== undefined ? `–${endYear}` : '';

  if (yearsOnly || (!date.month && !date.day)) {
    return { display: `${prefix}${year}${endSuffix}`, year };
  }
  if (date.day && date.month) {
    return { display: `${prefix}${pad2(date.day)}/${pad2(date.month)}/${year}${endSuffix}`, year };
  }
  if (date.month) {
    return { display: `${prefix}${pad2(date.month)}/${year}${endSuffix}`, year };
  }
  return { display: `${prefix}${year}${endSuffix}`, year };
}

/** Parses a comma-separated place string into town/region/country and display label. */
function formatArbrePlace(
  rawPlace: string | undefined,
  placesMode: PlacesDisplayMode,
): ArbrePlace | undefined {
  const original = rawPlace?.trim();
  if (!original) return undefined;

  const parts = original
    .split(/\s*,\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  let town: string | undefined;
  let region: string | undefined;
  let country: string | undefined;

  if (parts.length === 1) {
    town = parts[0];
    region = parts[0];
  } else if (parts.length === 2) {
    town = parts[0];
    region = parts[1];
    country = parts[1];
  } else if (parts.length >= 3) {
    town = parts[0];
    region = parts[parts.length - 2];
    country = parts[parts.length - 1];
  }

  let display = '';
  if (placesMode === 'full') {
    display = original;
  } else if (placesMode === 'reduced') {
    display = town ?? original;
  }

  return { display, town, region, country };
}

/** Formats a birth, death, or marriage event according to adapter options. */
function buildArbreEvent(ev: SimpleEvent | undefined, opts: AdapterOptions): ArbreEvent {
  if (!ev) return {};
  const date = formatArbreDate(ev.date, opts.yearsOnly);
  const place = formatArbrePlace(ev.place, opts.placesMode);
  return {
    ...(date ? { date } : {}),
    ...(place ? { place } : {}),
  };
}

/** Extracts given name and surname from a `SimpleIndividual`, falling back to splitting `full`. */
function extractNames(ind: SimpleIndividual): { given: string; surname: string } {
  const given = (ind.name.given ?? '').trim();
  const surname = (ind.name.surname ?? '').trim();
  if (given || surname) {
    return { given, surname };
  }
  const full = (ind.name.full ?? '').trim();
  if (!full) return { given: '', surname: '' };
  const tokens = full.split(/\s+/);
  if (tokens.length === 1) return { given: tokens[0]!, surname: '' };
  return {
    given: tokens.slice(0, -1).join(' '),
    surname: tokens[tokens.length - 1]!,
  };
}

/**
 * Converts OAKS `SimpleData` into Arbre-o-matic's Sosa-numbered ancestor tree.
 */
export function buildArbreHierarchy(
  data: SimpleData,
  rootPersonId: string,
  options: AdapterOptions,
): ArbreNode | null {
  const index = indexSimpleData(data);
  const rootInd = index.getPerson(rootPersonId);
  if (!rootInd) return null;

  const maxHeight = Math.max(0, options.maxGenerations - 1);

  const countChildren = (ind: SimpleIndividual): number | null => {
    const childIds = new Set<string>();
    for (const fid of ind.fams) {
      const fam = index.getFamily(fid);
      if (!fam) return null;
      for (const cid of fam.children) childIds.add(cid);
    }
    return childIds.size;
  };

  const buildRecursive = (
    ind: SimpleIndividual | undefined,
    parentNode: ArbreNode | null,
    sosa: number,
    generation: number,
    ancestryPath: Set<string>,
  ): ArbreNode => {
    if (!ind) {
      const placeholder: ArbreNode = {
        id: null,
        sosa,
        generation,
        name: '',
        surname: '',
        sex: sosa % 2 === 0,
        birth: {},
        death: {},
        marriage: {},
        occupation: null,
        childrenCount: null,
        weight: 1,
        parentNode,
      };
      if (generation < maxHeight && options.showMissing) {
        placeholder.children = [
          buildRecursive(undefined, placeholder, sosa * 2, generation + 1, ancestryPath),
          buildRecursive(undefined, placeholder, sosa * 2 + 1, generation + 1, ancestryPath),
        ];
      }
      return placeholder;
    }

    const { given, surname } = extractNames(ind);
    const sex = ind.sex === 'M' ? true : ind.sex === 'F' ? false : null;
    const node: ArbreNode = {
      id: ind.id,
      sosa,
      generation,
      name: given,
      surname,
      sex,
      birth: buildArbreEvent(ind.birth, options),
      death: buildArbreEvent(ind.death, options),
      marriage: {},
      occupation: ind.occupations?.[0]?.trim() || null,
      childrenCount: countChildren(ind),
      weight: 1,
      parentNode,
    };

    if (generation < maxHeight) {
      const parentFam = ind.famc.map((fid) => index.getFamily(fid)).find(Boolean);
      const nextPath = new Set(ancestryPath);
      nextPath.add(ind.id);

      if (!parentFam) {
        if (options.showMissing) {
          node.children = [
            buildRecursive(undefined, node, sosa * 2, generation + 1, nextPath),
            buildRecursive(undefined, node, sosa * 2 + 1, generation + 1, nextPath),
          ];
        }
      } else {
        const husb =
          parentFam.husb && !nextPath.has(parentFam.husb)
            ? index.getPerson(parentFam.husb)
            : undefined;
        const wife =
          parentFam.wife && !nextPath.has(parentFam.wife)
            ? index.getPerson(parentFam.wife)
            : undefined;

        const parents: ArbreNode[] = [];
        if (husb || options.showMissing) {
          parents.push(buildRecursive(husb, node, sosa * 2, generation + 1, nextPath));
        }
        if (wife || options.showMissing) {
          parents.push(buildRecursive(wife, node, sosa * 2 + 1, generation + 1, nextPath));
        }

        if (parents.length > 0) {
          node.children = parents;
          node.marriage = buildArbreEvent(parentFam.marriage, options);
        }
      }
    }

    return node;
  };

  return buildRecursive(rootInd, null, 1, 0, new Set());
}

/** Formats a known `ArbreNode`'s display name, falling back to `fallback` (default `'N.N.'`) when unnamed. */
export function formatArbrePersonName(
  node: Pick<ArbreNode, 'name' | 'surname'>,
  fallback = 'N.N.',
): string {
  const full = `${node.name} ${node.surname}`.trim();
  return full || fallback;
}

/** Searches an `ArbreNode` tree depth-first for the first node matching `id`. */
export function findArbreNodeById(node: ArbreNode | null, id: string): ArbreNode | null {
  if (!node) return null;
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const hit = findArbreNodeById(child, id);
    if (hit) return hit;
  }
  return null;
}
