/*!
 * Arbre-o-matic Fan Chart — OAKS v1 Visualization Plugin
 * Ported from FlorianCassayre/Arbre-o-matic (https://github.com/FlorianCassayre/Arbre-o-matic)
 * Original work: Copyright (c) 2019 Florian Cassayre
 * OAKS port: Copyright (c) 2026 Przemek Wiech
 * Licensed under the MIT License.
 */
/// <reference types="@oaksjs/plugin/assets" />

import {
  createPlugin,
  type ExportFormat,
  type ExportOptions,
  type ExportResult,
  type InitPayload,
  type OaksPluginContext,
  type SettingsValues,
  type SimpleData,
  type ThemeMode,
} from '@oaksjs/plugin';
import { createRenderController, injectStyle, isCancelledError } from '@oaksjs/plugin/helpers';
import { buildArbreHierarchy, type ArbreNode } from './adapter.js';
import { exportFanChart } from './export.js';
import { renderArbreFan } from './fan-renderer.js';
import { getMessages, type ArbreMessages } from './i18n.js';
import { buildSettingsSchema, parseSettings, type PluginSettings } from './settings.js';
import stylesCss from './styles.css';
import { ArbreViewport } from './viewport.js';

/** Coordinates OAKS lifecycle events, ancestor queries, rendering, and exports for the fan chart. */
class ArbreFanController {
  private readonly ctx: OaksPluginContext<'simple'>;
  private readonly renderCtrl = createRenderController();

  private viewport!: ArbreViewport;
  private settings: PluginSettings;
  private theme: ThemeMode;
  private locale: string;
  private messages: ArbreMessages;
  private currentRootId: string | null;
  private selectedPersonId: string | null;
  private lastData: SimpleData | null = null;
  private lastHierarchy: ArbreNode | null = null;
  private destroyed = false;

  constructor(init: InitPayload, ctx: OaksPluginContext<'simple'>) {
    this.ctx = ctx;
    this.settings = parseSettings(init.settings);
    this.theme = init.theme === 'dark' ? 'dark' : 'light';
    this.locale = init.locale ?? 'en';
    this.messages = getMessages(this.locale);
    this.currentRootId = init.rootPersonId ?? null;
    this.selectedPersonId = init.selectedPersonId ?? null;
  }

  /** Injects styles, builds the viewport shell, and loads the initial ancestor chart. */
  async mount(): Promise<void> {
    injectStyle(stylesCss, 'arbre-o-matic-styles');
    document.documentElement.dataset.theme = this.theme;
    document.documentElement.style.colorScheme = this.theme;
    this.viewport = new ArbreViewport(this.messages);
    await this.loadData();
  }

  /** Changes the root ancestor and reloads ancestor data. */
  async setRoot(personId: string | null): Promise<void> {
    this.currentRootId = personId;
    this.viewport.resetZoomFlag();
    await this.loadData();
  }

  /** Updates the highlighted selection and selection pill without reloading data. */
  setSelected(personId: string | null): void {
    this.selectedPersonId = personId;
    if (this.lastHierarchy) {
      this.redrawSvg(false);
    }
  }

  /** Applies updated plugin settings, re-fetching only when generation depth changes. */
  async updateSettings(raw: SettingsValues): Promise<void> {
    const prevGen = this.settings.maxGenerations;
    this.settings = parseSettings(raw);
    this.viewport.resetZoomFlag();
    if (this.settings.maxGenerations !== prevGen) {
      await this.loadData();
    } else if (this.lastData && this.currentRootId) {
      this.rebuildFromData(true);
    }
  }

  /** Switches light/dark theme styling and redraws the current chart. */
  setTheme(theme: ThemeMode): void {
    this.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = this.theme;
    document.documentElement.style.colorScheme = this.theme;
    if (this.lastHierarchy) {
      this.redrawSvg(false);
    }
  }

  /** Updates UI strings and re-emits the localized settings schema. */
  setLocale(locale: string): void {
    this.locale = locale;
    this.messages = getMessages(locale);
    this.viewport.setMessages(this.messages);
    this.ctx.setSettingsSchema(buildSettingsSchema(locale));
    if (!this.currentRootId) {
      this.viewport.showEmpty(this.messages.emptyNoRoot);
    } else if (this.lastHierarchy) {
      this.refreshSelectionPill();
    }
  }

  /** Exports the active fan chart in SVG, PNG, or printable HTML format. */
  async handleExport(format: ExportFormat, options?: ExportOptions): Promise<ExportResult> {
    if (!this.lastHierarchy) {
      throw new Error('No fan chart available to export.');
    }
    return exportFanChart({
      hierarchy: this.lastHierarchy,
      rootPersonId: this.currentRootId,
      settings: this.settings,
      theme: this.theme,
      locale: this.locale,
      messages: this.messages,
      format,
      options,
    });
  }

  /** Cancels in-flight queries and releases DOM observers. */
  destroy(): void {
    this.destroyed = true;
    this.renderCtrl.cancel();
    this.viewport?.destroy();
  }

  /** Queries ancestor data for `currentRootId` with stale-render cancellation. */
  private async loadData(): Promise<void> {
    const { isCurrent, signal } = this.renderCtrl.begin();
    if (!this.currentRootId) {
      this.lastData = null;
      this.lastHierarchy = null;
      this.viewport.showEmpty(this.messages.emptyNoRoot);
      return;
    }

    if (!this.lastHierarchy) {
      this.viewport.showEmpty(this.messages.loading);
    }

    try {
      const res = await this.ctx.getAncestors(
        {
          personId: this.currentRootId,
          generations: Math.max(1, this.settings.maxGenerations - 1),
        },
        { signal },
      );
      if (!isCurrent() || this.destroyed) return;
      this.lastData = res.data;
      this.rebuildFromData(true);
    } catch (err) {
      if (isCancelledError(err) || !isCurrent() || this.destroyed) return;
      this.lastData = null;
      this.lastHierarchy = null;
      this.viewport.showEmpty(this.messages.emptyNoRoot);
    }
  }

  /** Rebuilds the Sosa hierarchy from cached `SimpleData` and redraws the SVG. */
  private rebuildFromData(shouldFit: boolean): void {
    if (!this.lastData || !this.currentRootId) return;
    const tree = buildArbreHierarchy(this.lastData, this.currentRootId, {
      maxGenerations: this.settings.maxGenerations,
      showMissing: this.settings.showMissing,
      yearsOnly: this.settings.yearsOnly,
      placesMode: this.settings.placesMode,
    });
    if (!tree) {
      this.lastHierarchy = null;
      this.viewport.showEmpty(this.messages.emptyNoRoot);
      return;
    }
    this.lastHierarchy = tree;
    this.redrawSvg(shouldFit);
  }

  /** Renders the active Sosa hierarchy into the viewport SVG and refreshes UI overlays. */
  private redrawSvg(shouldFit: boolean): void {
    if (!this.lastHierarchy) return;
    const size = renderArbreFan(
      this.viewport.svgEl,
      this.lastHierarchy,
      {
        ...this.settings,
        theme: this.theme,
        selectedPersonId: this.selectedPersonId,
        dimensions: 1000,
      },
      {
        onSelectPerson: (node) => {
          if (!node.id) return;
          this.selectedPersonId = node.id;
          this.ctx.selectPerson(node.id);
          this.redrawSvg(false);
        },
        onFocusPerson: (node) => {
          if (!node.id || node.id === this.currentRootId) return;
          this.focusPersonAsRoot(node.id);
        },
      },
    );
    this.viewport.setChartSize(size, shouldFit);
    this.refreshSelectionPill();
  }

  /** Syncs the selection pill with the current hierarchy and selection state. */
  private refreshSelectionPill(): void {
    this.viewport.updateSelectionPill(
      this.lastHierarchy,
      this.selectedPersonId,
      this.currentRootId,
      (personId) => this.focusPersonAsRoot(personId),
    );
  }

  /** Promotes `personId` to the active root ancestor and notifies the host shell. */
  private focusPersonAsRoot(personId: string): void {
    this.currentRootId = personId;
    this.viewport.resetZoomFlag();
    this.ctx.setRootPerson(personId);
    void this.loadData();
  }
}

let controller: ArbreFanController | null = null;

createPlugin<'simple'>({
  async onInit(init, ctx) {
    controller = new ArbreFanController(init, ctx);
    await controller.mount();
    return {
      settingsSchema: buildSettingsSchema(init.locale),
      supportedExports: ['svg', 'png', 'print-html'],
    };
  },
  async onRootPersonChange(personId) {
    await controller?.setRoot(personId);
  },
  onSelectedPersonChange(personId) {
    controller?.setSelected(personId);
  },
  async onSettingsChange(settings) {
    await controller?.updateSettings(settings);
  },
  onThemeChange(theme) {
    controller?.setTheme(theme);
  },
  onLocaleChange(locale) {
    controller?.setLocale(locale);
  },
  async onExport(format, options) {
    if (!controller) throw new Error('Plugin not initialized');
    return controller.handleExport(format, options);
  },
  onDestroy() {
    controller?.destroy();
    controller = null;
  },
});
