// @vitest-environment jsdom
/**
 * DOM, SVG renderer, export pipeline, and OAKS protocol controller tests.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InitPayload, OaksPluginContext, SimpleData } from '@oaksjs/plugin';
import { buildArbreHierarchy } from './adapter.js';
import { exportFanChart } from './export.js';
import { renderArbreFan, updateFanSelection } from './fan-renderer.js';
import { getMessages } from './i18n.js';
import { ArbreFanController } from './index.js';
import { parseSettings } from './settings.js';

function createFixtureData(): SimpleData {
  return {
    individuals: [
      {
        id: 'I1',
        name: { given: 'Marek', surname: 'Kowalski', full: 'Marek Kowalski' },
        sex: 'M',
        birth: { date: { year: 2012 } },
        famc: ['F1'],
        fams: [],
        mediaIds: [],
      },
      {
        id: 'I2',
        name: { given: 'Łukasz', surname: 'Kowalski', full: 'Łukasz Kowalski' },
        sex: 'M',
        birth: { date: { year: 1982 } },
        famc: [],
        fams: ['F1'],
        mediaIds: [],
      },
      {
        id: 'I3',
        name: { full: '' },
        sex: 'F',
        famc: [],
        fams: ['F1'],
        mediaIds: [],
      },
      {
        id: 'I_SIBLING',
        name: { given: 'Zofia', surname: 'Kowalska', full: 'Zofia Kowalska' },
        sex: 'F',
        famc: ['F1'],
        fams: [],
        mediaIds: [],
      },
    ],
    families: [
      {
        id: 'F1',
        husb: 'I2',
        wife: 'I3',
        children: ['I1', 'I_SIBLING'],
        marriage: { date: { year: 2009 } },
      },
    ],
  };
}

function createInitPayload(overrides: Partial<InitPayload> = {}): InitPayload {
  return {
    protocolVersion: '1',
    paneId: 'pane-1',
    activeFormat: 'simple',
    locale: 'en',
    theme: 'light',
    rootPersonId: 'I1',
    selectedPersonId: null,
    settings: {},
    pluginState: null,
    sourceInfo: {
      id: 'test-src',
      label: 'Test Source',
      nativeFormat: 'simple',
      isEager: true,
    },
    ...overrides,
  };
}

function createMockContext(
  init: InitPayload,
  overrides: Partial<OaksPluginContext<'simple'>> = {},
) {
  const ctx: OaksPluginContext<'simple'> = {
    init,
    selectPerson: vi.fn(),
    setRootPerson: vi.fn(),
    setPluginState: vi.fn(),
    setSettingsSchema: vi.fn(),
    reportFatalError: vi.fn(),
    getPeople: vi.fn(),
    getAncestors: vi.fn().mockResolvedValue({
      format: 'simple',
      data: createFixtureData(),
      complete: true,
    }),
    getDescendants: vi.fn(),
    getAll: vi.fn(),
    getMedia: vi.fn(),
    getMediaObjectUrl: vi.fn(),
    revokeMediaObjectUrl: vi.fn(),
    openPersonLink: vi.fn(),
    ...overrides,
  };
  return ctx;
}

describe('Arbre-o-matic DOM, keyboard, export & protocol behavior', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '<div id="app"></div><div id="sibling-sentinel">keep</div>';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('adds keyboard navigation, aria-label, N.N. fallback, and in-place selection ring on SVG wedges', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    document.body.append(svg);

    const tree = buildArbreHierarchy(createFixtureData(), 'I1', {
      maxGenerations: 3,
      showMissing: true,
      yearsOnly: true,
      placesMode: 'reduced',
    })!;

    const onSelectPerson = vi.fn();
    const onFocusPerson = vi.fn();

    renderArbreFan(
      svg,
      tree,
      {
        ...parseSettings(undefined),
        theme: 'light',
        selectedPersonId: 'I1',
        unknownLabel: 'N.N.',
      },
      { onSelectPerson, onFocusPerson },
    );

    const rootWedge = svg.querySelector<SVGPathElement>('.aom-wedge[data-person-id="I1"]')!;
    const fatherWedge = svg.querySelector<SVGPathElement>('.aom-wedge[data-person-id="I2"]')!;
    const unnamedWedge = svg.querySelector<SVGPathElement>('.aom-wedge[data-person-id="I3"]')!;
    const emptyWedge = svg.querySelector<SVGPathElement>('.aom-wedge.is-empty')!;

    expect(rootWedge.getAttribute('tabindex')).toBe('0');
    expect(rootWedge.getAttribute('role')).toBe('button');
    expect(rootWedge.getAttribute('aria-label')).toContain('Marek Kowalski');
    expect(rootWedge.getAttribute('aria-label')).toContain('Sosa #1');

    expect(unnamedWedge.getAttribute('aria-label')).toContain('N.N.');
    expect(svg.textContent).toContain('N.N.');

    expect(emptyWedge.getAttribute('tabindex')).toBeNull();
    expect(emptyWedge.getAttribute('role')).toBeNull();

    // Space selects, Enter re-roots
    fatherWedge.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(onSelectPerson).toHaveBeenCalledWith(expect.objectContaining({ id: 'I2' }));

    fatherWedge.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onFocusPerson).toHaveBeenCalledWith(expect.objectContaining({ id: 'I2' }));

    // Initial selection ring is in top-layer #selection-overlay
    expect(svg.querySelectorAll('#selection-overlay .aom-selection-ring')).toHaveLength(1);
    expect(rootWedge.classList.contains('is-selected')).toBe(true);

    // Updating selection in place preserves the exact same SVG wedge nodes
    updateFanSelection(svg, 'I2');
    expect(svg.querySelector('.aom-wedge[data-person-id="I2"]')).toBe(fatherWedge);
    expect(rootWedge.classList.contains('is-selected')).toBe(false);
    expect(fatherWedge.classList.contains('is-selected')).toBe(true);
    expect(svg.querySelectorAll('#selection-overlay .aom-selection-ring')).toHaveLength(1);
  });

  it('forces light-paper theme for print-html from dark mode, escapes HTML, and sets explicit SVG bg', async () => {
    const data: SimpleData = {
      individuals: [
        {
          id: 'I1',
          name: { given: '<Ada>', surname: 'O’Connor & Co', full: '<Ada> O’Connor & Co' },
          sex: 'F',
          famc: [],
          fams: [],
          mediaIds: [],
        },
      ],
      families: [],
    };
    const tree = buildArbreHierarchy(data, 'I1', {
      maxGenerations: 2,
      showMissing: false,
      yearsOnly: true,
      placesMode: 'none',
    })!;

    const printRes = await exportFanChart({
      hierarchy: tree,
      rootPersonId: 'I1',
      settings: parseSettings(undefined),
      theme: 'dark',
      locale: 'en',
      messages: getMessages('en'),
      format: 'print-html',
    });

    const html = String(printRes.data);
    expect(html).toContain('background: #fff');
    expect(html).toContain('&lt;Ada&gt; O’Connor &amp; Co');
    expect(html).not.toContain('<Ada>');
    // Title text inside print-html SVG must be dark (#0f172a), never light (#f1f5f9)
    expect(html).toContain('fill="#0f172a"');
    expect(html).not.toContain('fill="#f1f5f9"');

    // Standalone dark SVG export includes explicit dark canvas background <rect>
    const svgRes = await exportFanChart({
      hierarchy: tree,
      rootPersonId: 'I1',
      settings: parseSettings(undefined),
      theme: 'dark',
      locale: 'en',
      messages: getMessages('en'),
      format: 'svg',
    });
    const svgText = String(svgRes.data);
    expect(svgText).toContain('class="aom-bg-rect"');
    expect(svgText).toContain('fill="#0f172a"');

    // Unnamed root uses N.N. fallback with no trailing " — "
    const unnamedTree = buildArbreHierarchy(
      {
        individuals: [{ id: 'U1', name: { full: '' }, sex: 'U', famc: [], fams: [], mediaIds: [] }],
        families: [],
      },
      'U1',
      { maxGenerations: 2, showMissing: false, yearsOnly: true, placesMode: 'none' },
    )!;
    const unnamedPrint = await exportFanChart({
      hierarchy: unnamedTree,
      rootPersonId: 'U1',
      settings: parseSettings(undefined),
      theme: 'light',
      locale: 'en',
      messages: getMessages('en'),
      format: 'print-html',
    });
    expect(String(unnamedPrint.data)).toContain('— N.N.</title>');
  });

  it('handles partial dataset notice, in-place selection, out-of-tree pill, deduplicated setRoot, error states & destroy', async () => {
    const init = createInitPayload();
    const ctx = createMockContext(init, {
      getAncestors: vi.fn().mockResolvedValue({
        format: 'simple',
        data: createFixtureData(),
        complete: false,
        scope: { truncated: true },
      }),
    });

    const ctrl = new ArbreFanController(init, ctx);
    await ctrl.mount();

    // Partial dataset notice banner is visible
    const notice = document.querySelector<HTMLElement>('.oaks-notice')!;
    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toContain('partial');

    // Locale switch updates notice text and emits new settings schema
    ctrl.setLocale('pl');
    expect(notice.textContent).toContain('częściowy');
    expect(ctx.setSettingsSchema).toHaveBeenCalled();

    // Clicking a wedge selects without rebuilding SVG DOM
    const wedgeBefore = document.querySelector('.aom-wedge[data-person-id="I2"]')!;
    ctrl.setSelected('I2');
    expect(document.querySelector('.aom-wedge[data-person-id="I2"]')).toBe(wedgeBefore);
    expect(document.querySelectorAll('#selection-overlay .aom-selection-ring')).toHaveLength(1);

    // Out-of-tree sibling selection still shows re-root pill
    ctrl.setSelected('I_SIBLING');
    const pill = document.querySelector<HTMLElement>('.oaks-selection-pill')!;
    expect(pill.hidden).toBe(false);
    expect(pill.textContent).toContain('Zofia Kowalska');
    expect(pill.querySelector('.oaks-pill-btn')).not.toBeNull();

    // Duplicate setRoot for same person does not re-fetch
    expect(ctx.getAncestors).toHaveBeenCalledTimes(1);
    await ctrl.setRoot('I1');
    expect(ctx.getAncestors).toHaveBeenCalledTimes(1);

    // Query failure shows distinct loadError state and re-localizes on setLocale
    (ctx.getAncestors as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('network boom'));
    await ctrl.setRoot('I2');
    const emptyEl = document.querySelector<HTMLElement>('.oaks-empty')!;
    expect(emptyEl.hidden).toBe(false);
    expect(emptyEl.textContent).toBe(getMessages('pl').loadError);
    ctrl.setLocale('fr');
    expect(emptyEl.textContent).toBe(getMessages('fr').loadError);

    // Clean teardown removes plugin root & injected styles without touching unrelated body siblings
    ctrl.destroy();
    expect(document.querySelector('.aom-root')).toBeNull();
    expect(document.getElementById('arbre-o-matic-styles')).toBeNull();
    expect(document.getElementById('sibling-sentinel')).not.toBeNull();
  });
});
