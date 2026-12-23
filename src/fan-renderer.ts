/*!
 * Arbre-o-matic Fan Chart SVG renderer
 * Ported from FlorianCassayre/Arbre-o-matic (assets/scripts/arbreomatic/fan.js & ui.js)
 * Copyright (c) 2019 Florian Cassayre (https://github.com/FlorianCassayre/Arbre-o-matic)
 * Licensed under the MIT License.
 */

import { hierarchy, type HierarchyNode } from 'd3-hierarchy';
import { select } from 'd3-selection';
import { arc as d3Arc, line as d3Line } from 'd3-shape';
import { formatArbrePersonName, type ArbreNode, type PlacesDisplayMode } from './adapter.js';
import { createColorResolver, type ColorSchemeId } from './colors.js';
import { applyGenerationWeights, GEN_WEIGHTS } from './weights.js';

export type { ColorSchemeId } from './colors.js';
export { applyGenerationWeights } from './weights.js';

export interface FanRenderConfig {
  maxGenerations: number;
  /** Total fan span in degrees (`180`..`360`). */
  angleDeg: number;
  showMarriages: boolean;
  showMissing: boolean;
  chronologyMode: boolean;
  colorScheme: ColorSchemeId;
  placesMode: PlacesDisplayMode;
  yearsOnly: boolean;
  givenFirst: boolean;
  firstNameOnly: boolean;
  invertTextArc: boolean;
  theme: 'light' | 'dark';
  selectedPersonId: string | null;
  dimensions?: number;
  title?: string;
  backgroundColor?: string;
  unknownLabel?: string;
  sosaLabel?: (n: number) => string;
}

const SELECTION_RING_STROKE_WIDTH = '0.042px';
const SELECTION_HALO_STROKE_WIDTH = '0.11px';
const SVG_NS = 'http://www.w3.org/2000/svg';
let renderSeq = 0;

/**
 * Updates the active selection highlight in place without rebuilding the SVG or re-running
 * text auto-fitting. Renders a top-layer `.aom-selection-ring` so adjacent wedges and
 * marriage rings never clip the highlight.
 */
export function updateFanSelection(
  svgElement: SVGSVGElement,
  selectedPersonId: string | null,
): void {
  const wedges = svgElement.querySelectorAll<SVGPathElement>('.aom-wedge');
  const selectedPaths: string[] = [];

  for (const wedge of wedges) {
    const pid = wedge.getAttribute('data-person-id') || null;
    const isSelected = Boolean(selectedPersonId && pid === selectedPersonId);
    wedge.classList.toggle('is-selected', isSelected);
    if (pid && wedge.getAttribute('role') === 'button') {
      wedge.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    } else {
      wedge.removeAttribute('aria-pressed');
    }
    if (isSelected) {
      const d = wedge.getAttribute('d');
      if (d) selectedPaths.push(d);
    }
  }

  const overlay = svgElement.querySelector<SVGGElement>('.aom-selection-overlay');
  if (!overlay) return;
  overlay.replaceChildren();

  for (const d of selectedPaths) {
    const halo = document.createElementNS(SVG_NS, 'path');
    halo.setAttribute('class', 'aom-selection-halo');
    halo.setAttribute('d', d);
    halo.setAttribute('fill', 'none');
    halo.setAttribute('stroke', 'var(--oaks-selection-soft, rgba(15, 23, 42, 0.24))');
    halo.setAttribute('stroke-width', SELECTION_HALO_STROKE_WIDTH);
    halo.setAttribute('stroke-linejoin', 'round');
    overlay.append(halo);

    const ring = document.createElementNS(SVG_NS, 'path');
    ring.setAttribute('class', 'aom-selection-ring');
    ring.setAttribute('d', d);
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', 'var(--oaks-selection, #0f172a)');
    ring.setAttribute('stroke-width', SELECTION_RING_STROKE_WIDTH);
    ring.setAttribute('stroke-linejoin', 'round');
    overlay.append(ring);
  }
}

export interface FanRenderCallbacks {
  onSelectPerson?: (node: ArbreNode) => void;
  onFocusPerson?: (node: ArbreNode) => void;
}

interface PolarHierarchyNode extends HierarchyNode<ArbreNode> {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

interface TextLineSpec {
  text: (d: PolarHierarchyNode) => string;
  size: number;
  bold?: boolean;
}

/** Computes the circular mean of two angles in radians. */
function meanAngle(a: number, b: number): number {
  return Math.atan2((Math.sin(a) + Math.sin(b)) / 2, (Math.cos(a) + Math.cos(b)) / 2);
}

/** Shrinks overflowing `<textPath>` font sizes via binary search so labels fit inside wedges. */
function autoFitTextPaths(svgElement: SVGSVGElement): void {
  const pathsById = new Map<string, SVGPathElement>();
  for (const pathEl of svgElement.querySelectorAll<SVGPathElement>('defs path[id]')) {
    const id = pathEl.getAttribute('id');
    if (id) pathsById.set(id, pathEl);
  }

  const textPaths = svgElement.querySelectorAll<SVGTextPathElement>('textPath');
  for (const tp of textPaths) {
    const textEl = tp.parentElement as SVGTextElement | null;
    const href = tp.getAttribute('href') || tp.getAttribute('xlink:href');
    if (!textEl || !href?.startsWith('#')) continue;
    const pathEl = pathsById.get(href.slice(1));
    if (!pathEl || typeof pathEl.getTotalLength !== 'function') continue;

    const maxLen = pathEl.getTotalLength() / 2;
    if (!(maxLen > 0) || typeof textEl.getComputedTextLength !== 'function') continue;

    const initialSize = Number.parseFloat(tp.getAttribute('font-size') || '0.18');
    if (!Number.isFinite(initialSize) || initialSize <= 0) continue;

    const overflows = (): boolean => textEl.getComputedTextLength() > maxLen;
    if (overflows()) {
      const step = 0.02 * initialSize;
      let lower = step;
      let upper = initialSize;
      for (let iter = 0; iter < 8 && upper - lower > step; iter++) {
        const mid = (lower + upper) / 2;
        tp.setAttribute('font-size', `${mid}px`);
        if (overflows()) upper = mid;
        else lower = mid;
      }
      tp.setAttribute('font-size', `${lower}px`);
    }
  }
}

/**
 * Renders an Arbre-o-matic SVG fan chart into `svgElement` and returns its `{ width, height }`.
 */
export function renderArbreFan(
  svgElement: SVGSVGElement,
  data: ArbreNode,
  config: FanRenderConfig,
  callbacks: FanRenderCallbacks = {},
): { width: number; height: number } {
  const angleRad = (Math.PI * Math.min(360, Math.max(120, config.angleDeg))) / 180;
  const radius = Math.round((config.dimensions ?? 1000) / 2);
  const showMarriages = config.showMarriages;
  const weightRadiusMarriage = showMarriages ? 0.22 : 0;
  const weightRadiusFirst = GEN_WEIGHTS[0];

  const weightFontFirst = 0.24;
  const weightFontOther = 0.19;
  const weightFontFar = 0.1;
  const weightFontFurthest = 0.06;
  const weightFontMarriage = 0.14;
  const weightTextMargin = 0.09;

  const thirdLevel = 4;
  const fourthLevel = 5;
  const fifthLevel = 6;
  const sixthLevel = 7;
  const seventhLayer = 8;
  const eighthLayer = 9;

  const totalWeight = applyGenerationWeights(data, config.chronologyMode, weightRadiusMarriage);
  const angleInterpolate = angleRad / Math.PI - 1;

  const between = (a: number, b: number) => (d: PolarHierarchyNode) => d.depth >= a && d.depth < b;
  const isFirstLayer = between(0, 1);
  const isSecondLayer = between(1, thirdLevel);
  const isThirdLayer = between(thirdLevel, fourthLevel);
  const isFourthLayer = between(fourthLevel, fifthLevel);
  const isFifthLayer = between(fifthLevel, sixthLevel);
  const isSixthLayer = between(sixthLevel, seventhLayer);
  const isSeventhLayer = between(seventhLayer, eighthLayer);
  const isEighthLayer = (d: PolarHierarchyNode) => d.depth >= eighthLayer;
  const isMarriageFirst = (d: PolarHierarchyNode) =>
    between(0, fourthLevel)(d) && Boolean(d.children?.length);
  const isMarriageSecond = (d: PolarHierarchyNode) =>
    d.depth >= fourthLevel && Boolean(d.children?.length);

  // Assign polar hierarchy coordinates
  const rootNode = hierarchy<ArbreNode>(data) as PolarHierarchyNode;
  rootNode.each((raw) => {
    const d = raw as PolarHierarchyNode;
    const space = 2 * Math.PI - angleRad;
    if (!d.parent) {
      d.x0 = Math.PI - space / 2;
      d.x1 = -Math.PI + space / 2;
      d.y0 = 0;
      d.y1 = d.data.weight;
    } else {
      const p = d.parent as PolarHierarchyNode;
      const add = (p.x1 - p.x0) / 2;
      d.x0 = p.x0 + (d.data.sosa % 2 === 0 ? add : 0);
      d.x1 = d.x0 + add;
      d.y0 = p.y1 + weightRadiusMarriage;
      d.y1 = d.y0 + d.data.weight;
    }
  });

  const isDark = config.theme === 'dark';
  const { getCellRgb, textFillFor, marriageFill, strokeColor } = createColorResolver(
    rootNode,
    config.colorScheme,
    config.theme,
  );

  // Clear SVG and set up canvas geometry
  svgElement.replaceChildren();
  const width = 2 * radius;
  const fanHeight =
    radius +
    Math.max(radius * Math.cos(Math.PI - angleRad / 2), (radius * data.weight) / totalWeight);
  const interactive = Boolean(callbacks.onSelectPerson || callbacks.onFocusPerson);
  const hasTitle = Boolean(config.title?.trim());
  const titleSize = 0.055 * radius;
  const titleBlock = hasTitle ? titleSize * 1.8 : 0;
  const height = Math.ceil(fanHeight + titleBlock);

  const svg = select(svgElement)
    .attr('width', width)
    .attr('height', height)
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('font-family', 'system-ui, -apple-system, Helvetica, Arial, sans-serif');

  const scale = radius / totalWeight;
  const marginScale = 0.94;
  const defs = svg.append('defs');

  if (config.backgroundColor) {
    svg
      .append('rect')
      .attr('class', 'aom-bg-rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', config.backgroundColor);
  }

  const center = svg
    .append('g')
    .attr(
      'transform',
      `translate(${(width / 2) * (1 - marginScale)}, ${(fanHeight / 2) * (1 - marginScale) + titleBlock}) scale(${marginScale}, ${marginScale})`,
    );

  if (hasTitle) {
    center
      .append('text')
      .attr('x', width / 2)
      .attr('y', -titleSize * 0.45)
      .attr('font-size', titleSize * 0.72)
      .attr('font-weight', '700')
      .attr('text-anchor', 'middle')
      .attr('fill', isDark ? '#f1f5f9' : '#0f172a')
      .text(config.title!.trim());
  }

  const g = center
    .append('g')
    .attr('transform', `translate(${width / 2}, ${radius}) scale(${scale}, ${scale})`);

  // Arc generators
  const individualArc = d3Arc<PolarHierarchyNode>()
    .startAngle((d) => (!isFirstLayer(d) ? d.x0 : 0))
    .endAngle((d) => (!isFirstLayer(d) ? d.x1 : 2 * Math.PI))
    .innerRadius((d) => d.y0)
    .outerRadius((d) => d.y1);

  const marriageArc = d3Arc<PolarHierarchyNode>()
    .startAngle((d) => d.x0)
    .endAngle((d) => d.x1)
    .innerRadius((d) => d.y1)
    .outerRadius((d) => d.y1 + weightRadiusMarriage);

  const descendants = rootNode.descendants() as PolarHierarchyNode[];
  const strokeWidth = 0.014;
  const unknownLabel = config.unknownLabel ?? 'N.N.';
  const sosaLabel = config.sosaLabel ?? ((n: number) => `Sosa #${n}`);

  const buildAriaLabel = (d: PolarHierarchyNode): string | null => {
    if (!d.data.id) return null;
    const name = formatArbrePersonName(d.data, unknownLabel);
    const b = d.data.birth.date?.display ?? '';
    const de = d.data.death.date?.display ?? '';
    const lifespan = b && de ? `${b}–${de}` : b ? b : de ? `–${de}` : '';
    const parts = [name];
    if (lifespan) parts.push(lifespan);
    parts.push(sosaLabel(d.data.sosa));
    return parts.join(', ');
  };

  // Individual wedges
  g.append('g')
    .attr('class', 'aom-individual-boxes')
    .selectAll('path')
    .data(descendants)
    .enter()
    .append('path')
    .attr('class', (d) => `aom-wedge${d.data.id ? ' is-known' : ' is-empty'}`)
    .attr('data-person-id', (d) => d.data.id ?? '')
    .attr('data-sosa', (d) => String(d.data.sosa))
    .attr('tabindex', (d) => (interactive && d.data.id ? '0' : null))
    .attr('role', (d) => (interactive && d.data.id ? 'button' : null))
    .attr('aria-label', (d) => buildAriaLabel(d))
    .attr('d', (d) => individualArc(d) ?? '')
    .attr('fill', (d) => {
      const [r, gr, b] = getCellRgb(d.data);
      return `rgb(${r}, ${gr}, ${b})`;
    })
    .attr('stroke', strokeColor)
    .attr('stroke-width', `${strokeWidth}px`)
    .on('click', (event, d) => {
      if (event.defaultPrevented || !d.data.id) return;
      event.stopPropagation();
      callbacks.onSelectPerson?.(d.data);
    })
    .on('dblclick', (event, d) => {
      if (!d.data.id) return;
      event.stopPropagation();
      callbacks.onFocusPerson?.(d.data);
    })
    .on('keydown', (event: KeyboardEvent, d) => {
      if (!d.data.id) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        callbacks.onFocusPerson?.(d.data);
      } else if (event.key === ' ' || event.key === 'Spacebar') {
        event.preventDefault();
        event.stopPropagation();
        callbacks.onSelectPerson?.(d.data);
      }
    })
    .on('focus', (event) => {
      const focusOverlay = svgElement.querySelector<SVGGElement>('.aom-focus-overlay');
      if (!focusOverlay) return;
      focusOverlay.replaceChildren();
      const target = event.currentTarget as SVGPathElement | null;
      if (!target) return;
      let isFocusVisible = false;
      try {
        isFocusVisible = target.matches(':focus-visible');
      } catch {
        // Ignore environments without :focus-visible selector support
      }
      if (!isFocusVisible) return;
      const d = target.getAttribute('d');
      if (!d) return;
      const ring = document.createElementNS(SVG_NS, 'path');
      ring.setAttribute('class', 'aom-focus-ring');
      ring.setAttribute('d', d);
      ring.setAttribute('fill', 'none');
      ring.setAttribute('stroke', 'var(--oaks-accent, #2563eb)');
      ring.setAttribute('stroke-width', '2.5px');
      ring.setAttribute('stroke-linejoin', 'round');
      ring.setAttribute('vector-effect', 'non-scaling-stroke');
      focusOverlay.append(ring);
    })
    .on('blur', () => {
      svgElement.querySelector<SVGGElement>('.aom-focus-overlay')?.replaceChildren();
    });

  // Marriage rings
  if (showMarriages) {
    g.append('g')
      .attr('class', 'aom-marriage-boxes')
      .selectAll('path')
      .data(descendants.filter((d) => Boolean(d.children?.length)))
      .enter()
      .append('path')
      .attr('class', 'aom-marriage')
      .attr('d', (d) => marriageArc(d) ?? '')
      .attr('fill', marriageFill)
      .attr('stroke', strokeColor)
      .attr('stroke-width', `${strokeWidth}px`);
  }

  // Path helpers for curved and radial text (unique per render to avoid DOM ID collisions on export)
  const uid = ++renderSeq;
  const pathId = (sosa: number, line: number | 'm') => `aom_${uid}_s${sosa}_l${line}`;
  const lineGen = d3Line<[number, number]>();
  const simpleLine = (x0: number, y0: number, x1: number, y1: number) =>
    lineGen([
      [x0, y0],
      [x1, y1],
    ]) ?? '';

  const pureArc = (startAngle: number, endAngle: number, r: number): string => {
    const raw =
      d3Arc<unknown>().startAngle(startAngle).endAngle(endAngle).innerRadius(r).outerRadius(r)(
        {},
      ) ?? '';
    return raw.split('A').slice(0, 2).join('A');
  };

  // Generation 1 horizontal paths inside central circle
  const linesFirst = 4;
  const halfHeightFirst = ((linesFirst - 1) * weightFontFirst) / 2;
  for (let i = 0; i < linesFirst; i++) {
    const y = i * weightFontFirst - halfHeightFirst;
    const yabs = Math.abs(y) + weightFontFirst / 2;
    const x = Math.sqrt(Math.max(weightRadiusFirst * weightRadiusFirst - yabs * yabs, 0));
    defs
      .append('path')
      .attr('id', pathId(1, i))
      .attr('d', simpleLine(-2 * x, y, 2 * x, y));
  }

  // Generations 2–4 curved arc text paths
  const linesSecond = 4;
  const halfHeightSecond = ((linesSecond - 1) * weightFontOther) / 2;
  for (let i = 0; i < linesSecond; i++) {
    for (const d of descendants.filter(isSecondLayer)) {
      const midA = meanAngle(d.x0, d.x1);
      const invert = config.invertTextArc && (midA < -Math.PI / 2 || midA > Math.PI / 2);
      const y = (invert ? i : linesSecond - 1 - i) * weightFontOther - halfHeightSecond;
      const r = (d.y0 + d.y1) / 2 + y;
      const marginA = (weightTextMargin / Math.max(0.2, r)) * (d.depth === 1 ? 1.5 : 1);
      const minA = Math.min(d.x0, d.x1);
      const maxA = Math.max(d.x0, d.x1);
      const rangeA = Math.abs(d.x0 - d.x1) - 2 * marginA;
      const start = minA - 0.5 * rangeA + marginA;
      const end = maxA + 0.5 * rangeA - marginA;
      defs
        .append('path')
        .attr('id', pathId(d.data.sosa, i))
        .attr('d', pureArc(invert ? end : start, invert ? start : end, r));
    }
  }

  // Outer generations (5–10) radial text paths
  const generateRadialPaths = (
    lines: number,
    spacing: number,
    filter: (d: PolarHierarchyNode) => boolean,
  ) => {
    for (let i = 0; i < lines; i++) {
      for (const d of descendants.filter(filter)) {
        const angleSplitting = 1 / (1 << d.depth);
        const lineSpacing = angleSplitting * spacing;
        const halfH = ((lines - 1) * lineSpacing) / 2;
        const angleMid =
          (((meanAngle(d.x0, d.x1) - Math.PI / 2) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        const inverted = angleMid >= Math.PI / 2 && angleMid < (3 * Math.PI) / 2;
        const trueI = inverted ? lines - 1 - i : i;
        const angle = trueI * lineSpacing - halfH;
        const cx = Math.cos(angle + angleMid);
        const cy = Math.sin(angle + angleMid);
        const halfRange = (d.y1 - d.y0) / 2 - weightTextMargin;
        const y0 = inverted
          ? d.y1 - weightTextMargin + halfRange
          : d.y0 + weightTextMargin - halfRange;
        const y1 = inverted
          ? d.y0 + weightTextMargin - halfRange
          : d.y1 - weightTextMargin + halfRange;
        defs
          .append('path')
          .attr('id', pathId(d.data.sosa, i))
          .attr('d', simpleLine(cx * y0, cy * y0, cx * y1, cy * y1));
      }
    }
  };

  generateRadialPaths(4, Math.PI / 5, isThirdLayer);
  generateRadialPaths(3, Math.PI / 3.5, isFourthLayer);
  generateRadialPaths(2, Math.PI / 2.5, isFifthLayer);
  generateRadialPaths(1, 0, (d) => d.depth >= sixthLevel);

  // Marriage ring text paths
  if (showMarriages) {
    for (const d of descendants.filter((n) => Boolean(n.children?.length))) {
      const r = d.y1 + weightRadiusMarriage / 2;
      const marginA = d.depth < sixthLevel ? weightTextMargin / r : weightTextMargin / (4 * r);
      const min = Math.min(d.x0, d.x1);
      const max = Math.max(d.x0, d.x1);
      const range = Math.abs(d.x0 - d.x1) - 2 * marginA;
      const sA = range <= Math.PI ? min - 0.5 * range + marginA : -Math.PI + 1e-3;
      const eA = range <= Math.PI ? max + 0.5 * range - marginA : Math.PI - 1e-3;
      defs
        .append('path')
        .attr('id', pathId(d.data.sosa, 'm'))
        .attr('d', pureArc(sA, eA, r));
    }
  }

  // Text formatting helpers
  const isUnnamedKnown = (d: PolarHierarchyNode) =>
    d.data.id !== null && !d.data.name && !d.data.surname;
  const givenName = (d: PolarHierarchyNode) => {
    const full = d.data.name;
    return config.firstNameOnly ? (full.split(/\s+/)[0] ?? '') : full;
  };
  const nameFirst = (d: PolarHierarchyNode) => {
    if (isUnnamedKnown(d)) return unknownLabel;
    return config.givenFirst ? givenName(d) : d.data.surname;
  };
  const nameSecond = (d: PolarHierarchyNode) => {
    if (isUnnamedKnown(d)) return '';
    return config.givenFirst ? d.data.surname : givenName(d);
  };
  const nameInline = (d: PolarHierarchyNode) => {
    if (isUnnamedKnown(d)) return unknownLabel;
    return `${nameFirst(d)} ${nameSecond(d)}`.trim();
  };

  const textBirth = (d: PolarHierarchyNode) => {
    const dateStr = d.data.birth.date?.display ?? '';
    const placeStr = config.placesMode !== 'none' ? (d.data.birth.place?.display ?? '') : '';
    if (!dateStr && !placeStr) return '';
    return `°${dateStr}${placeStr ? ` ${placeStr}` : ''}`.trim();
  };

  const textDeath = (d: PolarHierarchyNode) => {
    const dateStr = d.data.death.date?.display ?? '';
    const placeStr = config.placesMode !== 'none' ? (d.data.death.place?.display ?? '') : '';
    if (!dateStr && !placeStr) return '';
    return `+${dateStr}${placeStr ? ` ${placeStr}` : ''}`.trim();
  };

  const textRange = (d: PolarHierarchyNode) => {
    const b = d.data.birth.date?.display ?? '';
    const de = d.data.death.date?.display ?? '';
    if (b && de) return `${b} – ${de}`;
    if (b) return b;
    if (de) return `– ${de}`;
    return '';
  };

  const textMarriage = (d: PolarHierarchyNode, withPlace: boolean) => {
    const dateStr = d.data.marriage.date?.display ?? '';
    const placeStr =
      withPlace && config.placesMode !== 'none' ? (d.data.marriage.place?.display ?? '') : '';
    if (!dateStr && !placeStr) return '';
    return `∞ ${dateStr}${placeStr ? ` ${placeStr}` : ''}`.trim();
  };

  const textsGroup = g.append('g').attr('class', 'aom-texts').attr('pointer-events', 'none');

  const generateTexts = (
    filter: (d: PolarHierarchyNode) => boolean,
    lines: TextLineSpec[],
    isMarriage: boolean,
  ) => {
    const nodes = descendants.filter(filter);
    for (const d of nodes) {
      for (let i = 0; i < lines.length; i++) {
        const spec = lines[i]!;
        const content = spec.text(d);
        if (!content) continue;
        const href = `#${pathId(d.data.sosa, isMarriage ? 'm' : i)}`;
        textsGroup
          .append('text')
          .attr('dominant-baseline', 'middle')
          .append('textPath')
          .attr('font-size', `${spec.size}px`)
          .attr('font-weight', spec.bold ? '700' : '400')
          .attr('fill', textFillFor(d.data, isMarriage))
          .attr('text-anchor', 'middle')
          .attr('startOffset', '50%')
          .attr('href', href)
          .attr('xlink:href', href)
          .text(content);
      }
    }
  };

  generateTexts(
    isFirstLayer,
    [
      { text: nameFirst, size: weightFontFirst, bold: true },
      { text: nameSecond, size: weightFontFirst, bold: true },
      { text: textBirth, size: weightFontFirst * 0.85 },
      { text: textDeath, size: weightFontFirst * 0.85 },
    ],
    false,
  );
  generateTexts(
    isSecondLayer,
    [
      { text: nameFirst, size: weightFontOther, bold: true },
      { text: nameSecond, size: weightFontOther, bold: true },
      { text: textBirth, size: weightFontOther * 0.85 },
      { text: textDeath, size: weightFontOther * 0.85 },
    ],
    false,
  );
  generateTexts(
    isThirdLayer,
    [
      { text: nameFirst, size: weightFontOther, bold: true },
      { text: nameSecond, size: weightFontOther, bold: true },
      { text: textBirth, size: weightFontOther * 0.85 },
      { text: textDeath, size: weightFontOther * 0.85 },
    ],
    false,
  );
  generateTexts(
    isFourthLayer,
    [
      { text: nameFirst, size: weightFontOther, bold: true },
      { text: nameSecond, size: weightFontOther, bold: true },
      { text: textRange, size: weightFontOther * 0.85 },
    ],
    false,
  );
  generateTexts(
    isFifthLayer,
    [
      { text: nameInline, size: weightFontOther, bold: true },
      { text: textRange, size: weightFontOther * 0.85 },
    ],
    false,
  );
  generateTexts(isSixthLayer, [{ text: nameInline, size: weightFontOther, bold: true }], false);
  generateTexts(
    isSeventhLayer,
    [
      {
        text: nameInline,
        size: angleInterpolate * weightFontOther + (1 - angleInterpolate) * weightFontFar,
        bold: true,
      },
    ],
    false,
  );
  generateTexts(
    isEighthLayer,
    [
      {
        text: nameInline,
        size: angleInterpolate * weightFontFar + (1 - angleInterpolate) * weightFontFurthest,
        bold: true,
      },
    ],
    false,
  );

  if (showMarriages) {
    generateTexts(
      isMarriageFirst,
      [{ text: (d) => textMarriage(d, true), size: weightFontMarriage }],
      true,
    );
    generateTexts(
      isMarriageSecond,
      [{ text: (d) => textMarriage(d, false), size: weightFontMarriage }],
      true,
    );
  }

  g.append('g').attr('class', 'aom-selection-overlay').attr('pointer-events', 'none');
  g.append('g').attr('class', 'aom-focus-overlay').attr('pointer-events', 'none');
  updateFanSelection(svgElement, config.selectedPersonId);

  autoFitTextPaths(svgElement);

  return { width, height };
}
