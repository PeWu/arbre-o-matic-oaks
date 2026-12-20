/**
 * DOM shell, pan/zoom viewport (`createSvgViewport`), notice banner, and selection pill
 * for the Arbre-o-matic fan chart.
 */

import type { ThemeMode } from '@oaksjs/plugin';
import { createSvgViewport, type SvgViewportHandle } from '@oaksjs/plugin/helpers';
import { findArbreNodeById, formatArbrePersonName, type ArbreNode } from './adapter.js';
import type { ArbreMessages } from './i18n.js';

/** Manages the fan chart canvas container, pan/zoom controls, empty state, notice banner, and selection pill. */
export class ArbreViewport {
  readonly svgEl: SVGSVGElement;

  private readonly vp: SvgViewportHandle;
  private readonly fallbackContainer: HTMLDivElement | null;
  private messages: ArbreMessages;

  constructor(messages: ArbreMessages, theme: ThemeMode = 'light') {
    this.messages = messages;

    const mountTarget = document.getElementById('app');
    if (!mountTarget) {
      this.fallbackContainer = document.createElement('div');
      this.fallbackContainer.className = 'aom-root';
      document.body.append(this.fallbackContainer);
    } else {
      this.fallbackContainer = null;
    }

    this.vp = createSvgViewport({
      svgId: 'aom-svg',
      svgRole: 'region',
      ariaLabel: messages.title,
      viewportClass: 'aom-viewport',
      defaultToolbarLabels: {
        zoomOut: messages.zoomOut,
        zoomFit: messages.zoomFit,
        zoomIn: messages.zoomIn,
      },
      withNoticeBanner: true,
      minZoom: 0.05,
      maxZoom: 8,
      padding: 16,
      fitMode: 'contain',
      container: mountTarget ?? this.fallbackContainer,
    });
    this.vp.setTheme(theme);
    this.vp.ensureMounted();

    const svg = this.vp.getSvg();
    if (!svg) {
      throw new Error('Failed to mount Arbre-o-matic SVG viewport.');
    }
    svg.classList.add('aom-svg');
    this.svgEl = svg;
  }

  /** Applies light/dark theme tokens to the viewport document. */
  setTheme(theme: ThemeMode): void {
    this.vp.setTheme(theme);
  }

  /** Updates localized labels on the SVG landmark and zoom toolbar buttons. */
  setMessages(messages: ArbreMessages): void {
    this.messages = messages;
    this.vp.setAriaLabel(messages.title);
    this.vp.setToolbarLabels({
      zoomOut: messages.zoomOut,
      zoomFit: messages.zoomFit,
      zoomIn: messages.zoomIn,
    });
  }

  /** Resets the user-zoomed flag so the next chart render or resize auto-fits the viewport. */
  resetZoomFlag(): void {
    this.vp.resetZoomFlag();
  }

  /** Records the rendered SVG dimensions and optionally fits the chart inside the viewport. */
  setChartSize(size: { width: number; height: number }, shouldFit: boolean): void {
    this.vp.setChartSize([size.width, size.height]);
    this.vp.hideEmpty();
    if (shouldFit) {
      this.vp.fitToViewport({ animate: false });
    }
  }

  /** Clears the SVG and displays a centered status/empty message. */
  showEmpty(msg: string): void {
    this.vp.setSelectionPill(null);
    this.vp.showEmpty(msg);
  }

  /** Displays the dismissible top-left partial/lazy dataset notice banner. */
  showNotice(msg: string): void {
    this.vp.setNotice(msg, this.messages.dismissNotice);
  }

  /** Hides the top-left notice banner. */
  hideNotice(): void {
    this.vp.setNotice(null);
  }

  /** Updates the bottom-left selection pill with the selected person's name, Sosa #, and re-root action. */
  updateSelectionPill(
    hierarchy: ArbreNode | null,
    selectedPersonId: string | null,
    currentRootId: string | null,
    onSetRoot: (personId: string) => void,
    outOfTreeLabel?: string,
  ): void {
    if (!selectedPersonId || !hierarchy) {
      this.vp.setSelectionPill(null);
      return;
    }

    const node = findArbreNodeById(hierarchy, selectedPersonId);
    if (node && node.id) {
      const personId = node.id;
      this.vp.setSelectionPill({
        label: formatArbrePersonName(node, this.messages.unnamed),
        meta: this.messages.sosaLabel(node.sosa),
        ...(personId !== currentRootId
          ? {
              actionLabel: this.messages.setAsRoot,
              onAction: () => onSetRoot(personId),
            }
          : {}),
      });
      return;
    }

    if (selectedPersonId !== currentRootId) {
      this.vp.setSelectionPill({
        label: outOfTreeLabel || this.messages.selectedPersonFallback,
        actionLabel: this.messages.setAsRoot,
        onAction: () => onSetRoot(selectedPersonId),
      });
      return;
    }

    this.vp.setSelectionPill(null);
  }

  /** Disconnects observers, detaches viewport listeners, and removes DOM nodes on teardown. */
  destroy(): void {
    this.vp.destroy();
    this.fallbackContainer?.remove();
  }
}
