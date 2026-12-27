// @vitest-environment jsdom
/**
 * DOM, SVG renderer, export pipeline, and OAKS protocol controller tests.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OaksProtocolError,
  type InitPayload,
  type OaksPluginContext,
  type SimpleData,
} from '@oaksjs/plugin';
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
      complete: false,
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

  it('distinguishes missing spouse families from known zero and deduplicates child IDs', () => {
    const data = createFixtureData();
    const root = data.individuals[0]!;
    const count = () =>
      buildArbreHierarchy(data, root.id, {
        maxGenerations: 2,
        showMissing: false,
        yearsOnly: true,
        placesMode: 'none',
      })!.childrenCount;
    expect(count()).toBe(0);
    root.fams.push('F2', 'F3');
    expect(count()).toBeNull();
    data.families.push({ id: 'F2', husb: root.id, children: ['C1', 'C2'] });
    expect(count()).toBeNull();
    data.families.push({ id: 'F3', husb: root.id, children: ['C2', 'C3'] });
    expect(count()).toBe(3);
  });

  it.each([180, 210, 360])('fits the normalized chronological root at %i degrees', (angleDeg) => {
    for (const showMarriages of [false, true]) {
      const data = createFixtureData();
      data.individuals[1]!.birth = { date: { year: 1996 } };
      delete data.families[0]!.wife;
      const tree = buildArbreHierarchy(data, 'I1', {
        maxGenerations: 2,
        showMissing: false,
        yearsOnly: true,
        placesMode: 'none',
      })!;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const { height } = renderArbreFan(svg, tree, {
        ...parseSettings(undefined),
        angleDeg,
        showMarriages,
        chronologyMode: true,
        theme: 'light',
        selectedPersonId: null,
        unknownLabel: 'N.N.',
        dimensions: 1000,
      });
      const diskRadius =
        (500 * tree.weight) /
        (tree.weight + tree.children![0]!.weight + (showMarriages ? 0.22 : 0));
      expect(0.03 * height + 0.94 * (500 + diskRadius)).toBeLessThanOrEqual(height);
    }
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

    // Initial selection ring is in top-layer .aom-selection-overlay and aria-pressed reflects selection
    expect(svg.querySelectorAll('.aom-selection-overlay .aom-selection-ring')).toHaveLength(1);
    expect(svg.querySelector('#selection-overlay')).toBeNull();
    expect(svg.querySelector('#individual-boxes')).toBeNull();
    expect(rootWedge.classList.contains('is-selected')).toBe(true);
    expect(rootWedge.getAttribute('aria-pressed')).toBe('true');
    expect(fatherWedge.getAttribute('aria-pressed')).toBe('false');
    expect(emptyWedge.getAttribute('aria-pressed')).toBeNull();

    // Prevented click (e.g. after pan-drag release) must not trigger selection
    const preventedClick = new MouseEvent('click', { bubbles: true, cancelable: true });
    preventedClick.preventDefault();
    fatherWedge.dispatchEvent(preventedClick);
    expect(onSelectPerson).toHaveBeenCalledTimes(1);

    // Updating selection in place preserves the exact same SVG wedge nodes
    updateFanSelection(svg, 'I2');
    expect(svg.querySelector('.aom-wedge[data-person-id="I2"]')).toBe(fatherWedge);
    expect(rootWedge.classList.contains('is-selected')).toBe(false);
    expect(rootWedge.getAttribute('aria-pressed')).toBe('false');
    expect(fatherWedge.classList.contains('is-selected')).toBe(true);
    expect(fatherWedge.getAttribute('aria-pressed')).toBe('true');
    expect(svg.querySelectorAll('.aom-selection-overlay .aom-selection-ring')).toHaveLength(1);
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
    for (const serialized of [svgText, html]) {
      expect(serialized).toContain('aria-label=');
      expect(serialized).not.toMatch(/role="button"|aria-pressed=|tabindex=/);
    }
    expect(svgText).toContain('class="aom-bg-rect"');
    expect(svgText).toContain('fill="#0f172a"');

    // Explicit light backgroundColor from dark mode switches title/chart to light contrast
    const lightBgSvgRes = await exportFanChart({
      hierarchy: tree,
      rootPersonId: 'I1',
      settings: parseSettings(undefined),
      theme: 'dark',
      locale: 'en',
      messages: getMessages('en'),
      format: 'svg',
      options: { backgroundColor: '#ffffff' },
    });
    const lightBgSvgText = String(lightBgSvgRes.data);
    expect(lightBgSvgText).toContain('fill="#ffffff"');
    expect(lightBgSvgText).toContain('fill="#0f172a"');
    expect(lightBgSvgText).not.toContain('fill="#f1f5f9"');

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

    // Print HTML resolves primary subtag across all supported locales
    const dePrint = await exportFanChart({
      hierarchy: tree,
      rootPersonId: 'I1',
      settings: parseSettings(undefined),
      theme: 'light',
      locale: 'de-DE',
      messages: getMessages('de-DE'),
      format: 'print-html',
    });
    expect(String(dePrint.data)).toContain('<html lang="de">');

    const ukPrint = await exportFanChart({
      hierarchy: tree,
      rootPersonId: 'I1',
      settings: parseSettings(undefined),
      theme: 'light',
      locale: 'uk_UA.UTF-8',
      messages: getMessages('uk_UA.UTF-8'),
      format: 'print-html',
    });
    expect(String(ukPrint.data)).toContain('<html lang="uk">');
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
    expect(document.querySelectorAll('.aom-selection-overlay .aom-selection-ring')).toHaveLength(1);

    // Export uses unique per-render <textPath> IDs that never collide with the live viewport SVG
    const livePathIds = new Set(
      Array.from(document.querySelectorAll('#aom-svg defs path[id]')).map((el) => el.id),
    );
    const exportedSvg = await ctrl.handleExport('svg');
    const exportPathIds = Array.from(String(exportedSvg.data).matchAll(/id="(aom_[^"]+)"/g)).map(
      (m) => m[1]!,
    );
    expect(exportPathIds.length).toBeGreaterThan(0);
    for (const id of exportPathIds) {
      expect(livePathIds.has(id)).toBe(false);
    }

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

    // Clean teardown removes plugin viewport & injected styles without touching unrelated body siblings
    ctrl.destroy();
    expect(document.querySelector('.aom-viewport')).toBeNull();
    expect(document.getElementById('aom-svg')).toBeNull();
    expect(document.getElementById('arbre-o-matic-styles')).toBeNull();
    expect(document.getElementById('sibling-sentinel')).not.toBeNull();
  });

  it('hides partial notice on eager non-truncated sources and shows it on lazy sources', async () => {
    // Eager source with complete: false (standard for scoped getAncestors) must NOT show partial notice
    const eagerInit = createInitPayload();
    const eagerCtx = createMockContext(eagerInit);
    const eagerCtrl = new ArbreFanController(eagerInit, eagerCtx);
    await eagerCtrl.mount();

    const eagerNotice = document.querySelector<HTMLElement>('.oaks-notice')!;
    expect(eagerNotice.hidden).toBe(true);
    eagerCtrl.destroy();

    // Lazy (isEager: false) source with complete: false MUST show partial notice
    const lazyInit = createInitPayload({
      sourceInfo: {
        id: 'remote-src',
        label: 'Remote Source',
        nativeFormat: 'simple',
        isEager: false,
      },
    });
    const lazyCtx = createMockContext(lazyInit);
    const lazyCtrl = new ArbreFanController(lazyInit, lazyCtx);
    await lazyCtrl.mount();

    const lazyNotice = document.querySelector<HTMLElement>('.oaks-notice')!;
    expect(lazyNotice.hidden).toBe(false);
    lazyCtrl.destroy();
  });

  it('refreshes wedge aria-labels on setLocale, handles CANCELLED, no-root, not-found retry, settings, theme, and pointer interactions', async () => {
    const init = createInitPayload({ rootPersonId: null });
    const ctx = createMockContext(init);
    const ctrl = new ArbreFanController(init, ctx);
    await ctrl.mount();

    // no-root state
    const emptyEl = document.querySelector<HTMLElement>('.oaks-empty')!;
    expect(emptyEl.hidden).toBe(false);
    expect(emptyEl.textContent).toBe(getMessages('en').emptyNoRoot);
    expect(ctx.getAncestors).not.toHaveBeenCalled();

    // not-found state when root is missing from returned data
    (ctx.getAncestors as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      format: 'simple',
      data: { individuals: [], families: [] },
      complete: false,
    });
    await ctrl.setRoot('I1');
    expect(emptyEl.hidden).toBe(false);
    expect(emptyEl.textContent).toBe(getMessages('en').emptyNotFound);

    // Retrying setRoot with the same personId after not-found MUST re-fetch and render
    await ctrl.setRoot('I1');
    expect(ctx.getAncestors).toHaveBeenCalledTimes(2);
    expect(emptyEl.hidden).toBe(true);

    // Wedge aria-label starts in English and refreshes on setLocale
    expect(
      document.querySelector('.aom-wedge[data-person-id="I1"]')?.getAttribute('aria-label'),
    ).toContain('Sosa #1');
    ctrl.setLocale('pl');
    expect(
      document.querySelector('.aom-wedge[data-person-id="I1"]')?.getAttribute('aria-label'),
    ).toContain('Sosa nr 1');
    ctrl.setLocale('fr');
    expect(
      document.querySelector('.aom-wedge[data-person-id="I1"]')?.getAttribute('aria-label'),
    ).toContain('Sosa n°1');

    // Wedge click selects person, dblclick & pill button click re-root
    const fatherWedge = document.querySelector<SVGPathElement>('.aom-wedge[data-person-id="I2"]')!;
    fatherWedge.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(ctx.selectPerson).toHaveBeenCalledWith('I2');
    const pillBtn = document.querySelector<HTMLButtonElement>('.oaks-pill-btn')!;
    expect(pillBtn).not.toBeNull();
    pillBtn.click();
    expect(ctx.setRootPerson).toHaveBeenCalledWith('I2');
    await Promise.resolve();

    // Re-root back to I1, then trigger dblclick on father wedge to re-root again
    await ctrl.setRoot('I1');
    const fatherWedge2 = document.querySelector<SVGPathElement>('.aom-wedge[data-person-id="I2"]')!;
    fatherWedge2.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(ctx.setRootPerson).toHaveBeenLastCalledWith('I2');
    await Promise.resolve();
    await ctrl.setRoot('I1');

    // Cosmetic settings change preserves user zoom; geometry change re-fits; generations change re-fetches
    const svgEl = document.getElementById('aom-svg') as unknown as SVGSVGElement;
    const zoomInBtn = document.querySelector<HTMLButtonElement>('.oaks-toolbar button:last-child')!;
    zoomInBtn.click();
    const zoomedTransform = svgEl.style.transform;
    const callsBeforeSettings = (ctx.getAncestors as ReturnType<typeof vi.fn>).mock.calls.length;
    await ctrl.updateSettings({ colorScheme: 'generation' });
    expect(ctx.getAncestors).toHaveBeenCalledTimes(callsBeforeSettings);
    expect(svgEl.style.transform).toBe(zoomedTransform);

    // Geometry-affecting setting change re-fits viewport without re-fetching
    await ctrl.updateSettings({ colorScheme: 'generation', angle: '270' });
    expect(ctx.getAncestors).toHaveBeenCalledTimes(callsBeforeSettings);
    expect(svgEl.style.transform).not.toBe(zoomedTransform);

    // Generations change re-fetches; resetting to `{}` restores default generations (6)
    await ctrl.updateSettings({ generations: 4 });
    expect(ctx.getAncestors).toHaveBeenCalledTimes(callsBeforeSettings + 1);
    await ctrl.updateSettings({});
    expect(ctx.getAncestors).toHaveBeenCalledTimes(callsBeforeSettings + 2);
    expect(ctx.getAncestors).toHaveBeenLastCalledWith(
      expect.objectContaining({ generations: 5 }),
      expect.anything(),
    );

    // setTheme('dark') updates document theme attribute and redraws
    ctrl.setTheme('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.querySelector('.aom-wedge')?.getAttribute('stroke')).toBe('#64748b');

    // A current cancellation must not leave a stale chart or a permanent loading state.
    (ctx.getAncestors as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new OaksProtocolError({ code: 'CANCELLED', message: 'cancelled', retryable: true }),
    );
    await ctrl.setRoot('I2');
    expect(emptyEl.textContent).toBe(getMessages('fr').loadError);
    await expect(ctrl.handleExport('svg')).rejects.toThrow();
    await ctrl.setRoot('I2');
    expect(emptyEl.hidden).toBe(true);

    ctrl.destroy();
  });

  it('validates unsupported export format up front, clears partial notice on not-found, and deduplicates/cancels concurrent loads', async () => {
    const tree = buildArbreHierarchy(createFixtureData(), 'I1', {
      maxGenerations: 3,
      showMissing: false,
      yearsOnly: true,
      placesMode: 'none',
    })!;

    // Unsupported export format throws before creating any off-screen host wrapper
    const childrenBefore = document.body.children.length;
    await expect(
      exportFanChart({
        hierarchy: tree,
        rootPersonId: 'I1',
        settings: parseSettings(undefined),
        theme: 'light',
        messages: getMessages('en'),
        format: 'pdf' as never,
      }),
    ).rejects.toThrow('Unsupported export format');
    expect(document.body.children.length).toBe(childrenBefore);

    // Partial notice is cleared when a subsequent load lands on not-found
    const init = createInitPayload({ rootPersonId: 'I1' });
    let resolveFirst!: (val: unknown) => void;
    const firstPromise = new Promise((r) => {
      resolveFirst = r;
    });
    const getAncestors = vi
      .fn()
      .mockReturnValueOnce(firstPromise)
      .mockResolvedValueOnce({
        format: 'simple',
        data: createFixtureData(),
        complete: false,
        scope: { truncated: true },
      })
      .mockResolvedValueOnce({
        format: 'simple',
        data: { individuals: [], families: [] },
        complete: false,
        scope: { truncated: true },
      });

    const ctx = createMockContext(init, { getAncestors });
    const ctrl = new ArbreFanController(init, ctx);

    // Start mount (in-flight for I1)
    const mountPromise = ctrl.mount();
    // Duplicate setRoot('I1') while still loading must NOT trigger a second fetch
    await ctrl.setRoot('I1');
    expect(getAncestors).toHaveBeenCalledTimes(1);

    // Switching root to I2 while I1 is still in-flight cancels I1 and renders I2
    await ctrl.setRoot('I2');
    expect(getAncestors).toHaveBeenCalledTimes(2);
    expect(
      document.querySelector('.aom-wedge[data-person-id="I2"]')?.getAttribute('data-sosa'),
    ).toBe('1');
    expect(document.querySelector<HTMLElement>('.oaks-notice')?.hidden).toBe(false);

    // Resolving the stale I1 request must NOT overwrite I2
    resolveFirst({
      format: 'simple',
      data: createFixtureData(),
      complete: true,
    });
    await mountPromise;
    expect(
      document.querySelector('.aom-wedge[data-person-id="I2"]')?.getAttribute('data-sosa'),
    ).toBe('1');

    // Transitioning to not-found clears the partial-dataset notice
    await ctrl.setRoot('MISSING');
    expect(document.querySelector<HTMLElement>('.oaks-empty')?.hidden).toBe(false);
    expect(document.querySelector<HTMLElement>('.oaks-notice')?.hidden).toBe(true);

    ctrl.destroy();
  });

  it('sanitizes export backgroundColor, flips light->dark export ink, and honors custom print-html title', async () => {
    const tree = buildArbreHierarchy(createFixtureData(), 'I1', {
      maxGenerations: 2,
      showMissing: false,
      yearsOnly: true,
      placesMode: 'none',
    })!;

    // Light theme + dark backgroundColor flips chart/title ink to light (#f1f5f9)
    const darkBgFromLight = await exportFanChart({
      hierarchy: tree,
      rootPersonId: 'I1',
      settings: parseSettings(undefined),
      theme: 'light',
      locale: 'en',
      messages: getMessages('en'),
      format: 'svg',
      options: { backgroundColor: '#0f172a' },
    });
    const darkSvg = String(darkBgFromLight.data);
    expect(darkSvg).toContain('fill="#0f172a"');
    expect(darkSvg).toContain('fill="#f1f5f9"');

    // Unsafe backgroundColor is sanitized back to default background
    const unsafeBg = await exportFanChart({
      hierarchy: tree,
      rootPersonId: 'I1',
      settings: parseSettings(undefined),
      theme: 'light',
      locale: 'en',
      messages: getMessages('en'),
      format: 'svg',
      options: { backgroundColor: 'url(javascript:alert(1))' },
    });
    const unsafeSvg = String(unsafeBg.data);
    expect(unsafeSvg).not.toContain('javascript:');
    expect(unsafeSvg).toContain('fill="#ffffff"');

    // Custom options.title is honored in print-html <title>
    const customPrint = await exportFanChart({
      hierarchy: tree,
      rootPersonId: 'I1',
      settings: parseSettings(undefined),
      theme: 'light',
      locale: 'en',
      messages: getMessages('en'),
      format: 'print-html',
      options: { title: 'Custom <Fan> Title' },
    });
    expect(String(customPrint.data)).toContain('<title>Custom &lt;Fan&gt; Title</title>');
  });

  it('hides pill when selected === root, resolves off-graph selections via getPeople, and clears pill during re-root', async () => {
    let resolveExternal!: (val: unknown) => void;
    const externalPromise = new Promise((r) => {
      resolveExternal = r;
    });
    let resolveReroot!: (val: unknown) => void;
    const rerootPromise = new Promise((r) => {
      resolveReroot = r;
    });

    const getAncestors = vi
      .fn()
      .mockResolvedValueOnce({
        format: 'simple',
        data: createFixtureData(),
        complete: true,
      })
      .mockReturnValueOnce(rerootPromise);

    const getPeople = vi.fn().mockReturnValueOnce(externalPromise);
    const init = createInitPayload({ rootPersonId: 'I1', selectedPersonId: 'I1', locale: 'pl' });
    const ctx = createMockContext(init, { getAncestors, getPeople });
    const ctrl = new ArbreFanController(init, ctx);
    await ctrl.mount();

    const pill = document.querySelector<HTMLElement>('.oaks-selection-pill')!;
    // Pill is hidden when selectedPersonId === currentRootId
    expect(pill.hidden).toBe(true);

    // Toolbar Fit button uses standardized label ("Dopasuj" in PL, "Fit" in EN)
    const fitBtn = document.querySelector<HTMLButtonElement>('.oaks-toolbar button:nth-child(2)')!;
    expect(fitBtn.getAttribute('aria-label')).toBe('Dopasuj');
    ctrl.setLocale('en');
    expect(fitBtn.getAttribute('aria-label')).toBe('Fit');
    ctrl.setLocale('pl');

    // Off-graph selection shows localized fallback while getPeople resolves, never raw ID
    ctrl.setSelected('I_EXTERNAL');
    expect(pill.hidden).toBe(false);
    expect(pill.textContent).toContain('Wybrana osoba');
    expect(pill.textContent).not.toContain('I_EXTERNAL');
    expect(getPeople).toHaveBeenCalledWith({ ids: ['I_EXTERNAL'], depth: 0 });

    resolveExternal({
      format: 'simple',
      data: {
        individuals: [
          {
            id: 'I_EXTERNAL',
            name: { given: 'Anna', surname: 'Nowak', full: 'Anna Nowak' },
            sex: 'F',
            famc: [],
            fams: [],
            mediaIds: [],
          },
        ],
        families: [],
      },
      complete: false,
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(pill.textContent).toContain('Anna Nowak');

    // Triggering keyboard Enter re-root on I2 immediately hides the pill and syncs selection while loadData is in flight
    const fatherWedge = document.querySelector<SVGPathElement>('.aom-wedge[data-person-id="I2"]')!;
    fatherWedge.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(ctx.setRootPerson).toHaveBeenCalledWith('I2');
    expect(pill.hidden).toBe(true);
    expect(fatherWedge.getAttribute('aria-pressed')).toBe('true');

    resolveReroot({
      format: 'simple',
      data: createFixtureData(),
      complete: true,
    });
    await Promise.resolve();
    ctrl.destroy();
  });
});
