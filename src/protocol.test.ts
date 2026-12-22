// @vitest-environment jsdom
/**
 * End-to-end OAKS v1 MessageChannel protocol tests using `createMockPluginHost`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPlugin, type SimpleData } from '@oaksjs/plugin';
import { createMockPluginHost } from '@oaksjs/devtools/test-harness';
import { createArbrePluginCallbacks } from './index.js';

function createSampleData(): SimpleData {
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
        name: { given: 'Ewa', surname: 'Zielińska', full: 'Ewa Zielińska' },
        sex: 'F',
        birth: { date: { year: 1984 } },
        famc: [],
        fams: ['F1'],
        mediaIds: [],
      },
    ],
    families: [
      {
        id: 'F1',
        husb: 'I2',
        wife: 'I3',
        children: ['I1'],
        marriage: { date: { year: 2009 } },
      },
    ],
  };
}

describe('Arbre-o-matic OAKS protocol integration (createMockPluginHost)', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
  });

  it('completes full lifecycle: init, query, selection, re-root, settings, theme, locale, export & destroy', async () => {
    const host = createMockPluginHost<'simple'>({
      defaultData: createSampleData(),
      defaultComplete: false,
      sourceInfo: { isEager: true },
    });
    const handle = createPlugin<'simple'>(createArbrePluginCallbacks(), { port: host.port });

    try {
      await host.waitForBooted();
      const ready = await host.init({ rootPersonId: 'I1', locale: 'en', theme: 'light' });

      await vi.waitFor(() => expect(document.querySelector('.aom-wedge')).not.toBeNull());
      expect(ready.supportedExports).toEqual(['svg', 'png', 'print-html']);
      expect(ready.settingsSchema?.sections).toHaveLength(2);
      expect(host.queries).toHaveLength(1);
      expect(host.queries[0]?.method).toBe('getAncestors');

      // Eager source with complete: false should NOT display partial-dataset banner
      expect(document.querySelector<HTMLElement>('.oaks-notice')?.hidden).toBe(true);

      // Wedge click notifies host via selectPerson
      const fatherWedge = document.querySelector<SVGPathElement>(
        '.aom-wedge[data-person-id="I2"]',
      )!;
      expect(fatherWedge).not.toBeNull();
      fatherWedge.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await vi.waitFor(() => expect(host.selectedPeople).toContain('I2'));
      expect(fatherWedge.getAttribute('aria-pressed')).toBe('true');

      // Wedge dblclick notifies host via requestRootPerson
      fatherWedge.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      await vi.waitFor(() => expect(host.rootRequests).toContain('I2'));

      // Locale switch emits updated schema and updates wedge aria-label
      await host.setLocale('pl');
      await vi.waitFor(() =>
        expect(host.settingsSchemas.at(-1)?.sections[0]?.title).toBe('Geometria wachlarza'),
      );
      expect(
        document.querySelector('.aom-wedge[data-person-id="I2"]')?.getAttribute('aria-label'),
      ).toContain('Sosa nr 1');

      // Theme switch updates document theme and dark stroke
      await host.setTheme('dark');
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

      // Settings change with new generations triggers another getAncestors query
      const prevQueries = host.queries.length;
      await host.setSettings({ generations: 4, colorScheme: 'generation' });
      await vi.waitFor(() => expect(host.queries.length).toBe(prevQueries + 1));

      // SVG export returns standalone XML
      const exported = await host.exportChart('svg', { backgroundColor: '#ffffff' });
      expect(exported.mimeType).toBe('image/svg+xml');
      expect(String(exported.data)).toContain('<svg');
      expect(String(exported.data)).toContain('fill="#0f172a"');
    } finally {
      handle.destroy();
      host.close();
    }
  });
});
