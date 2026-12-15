/*!
 * Arbre-o-matic radial generation weight calculations
 * Ported from FlorianCassayre/Arbre-o-matic (assets/scripts/arbreomatic/fan.js)
 * Copyright (c) 2019 Florian Cassayre (https://github.com/FlorianCassayre/Arbre-o-matic)
 * Licensed under the MIT License.
 */

import type { ArbreNode } from './adapter.js';

/** Base radial weights by generation band (root, inner curved, middle radial, outer radial). */
export const GEN_WEIGHTS = [1.0, 1.0, 1.8, 1.4] as const;

/**
 * Assigns radial weights to every node in `root` (either uniform per generation band or
 * chronologically proportional to birth-year gaps) and returns the maximum total radius weight.
 */
export function applyGenerationWeights(
  root: ArbreNode,
  chronologyMode: boolean,
  weightRadiusMarriage: number,
): number {
  const thirdLevel = 4;
  const seventhLayer = 8;

  const layerIndex = (gen: number): number => {
    if (gen < 1) return 0;
    if (gen < thirdLevel) return 1;
    if (gen < seventhLayer) return 2;
    return 3;
  };

  if (!chronologyMode) {
    const walk = (node: ArbreNode, gen: number): void => {
      node.weight = GEN_WEIGHTS[layerIndex(gen)]!;
      node.children?.forEach((c) => walk(c, gen + 1));
    };
    walk(root, 0);
  } else {
    const defaultAge = 24;
    const minAge = 14;
    const maxAge = 60;
    const minimums = [Infinity, Infinity, Infinity, Infinity];

    const computeRaw = (node: ArbreNode, refYear: number, gen: number): void => {
      const by = node.birth.date?.year;
      let diff = by !== undefined ? refYear - by : defaultAge;
      if (diff < minAge || diff > maxAge || gen === 0) {
        diff = defaultAge;
      }
      node.weight = diff;
      const idx = layerIndex(gen);
      minimums[idx] = Math.min(minimums[idx]!, diff);
      const nextRef = by ?? refYear - diff;
      node.children?.forEach((c) => computeRaw(c, nextRef, gen + 1));
    };

    computeRaw(root, new Date().getFullYear(), 0);

    let maxScale = 0;
    for (let i = 0; i < minimums.length; i++) {
      if (Number.isFinite(minimums[i]!)) {
        const s = (GEN_WEIGHTS[i]! + (i > 0 ? weightRadiusMarriage : 0)) / minimums[i]!;
        maxScale = Math.max(maxScale, s);
      }
    }
    if (maxScale <= 0) maxScale = 1 / defaultAge;

    const normalize = (node: ArbreNode, gen: number): void => {
      node.weight =
        gen === 0
          ? node.weight * maxScale
          : Math.max(0.35, node.weight * maxScale - weightRadiusMarriage);
      node.children?.forEach((c) => normalize(c, gen + 1));
    };
    normalize(root, 0);
  }

  const computeTotal = (node: ArbreNode, gen: number): number => {
    const cur = node.weight + (gen > 0 ? weightRadiusMarriage : 0);
    if (!node.children || node.children.length === 0) return cur;
    return cur + Math.max(...node.children.map((c) => computeTotal(c, gen + 1)));
  };

  return computeTotal(root, 0);
}
