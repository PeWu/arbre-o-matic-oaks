/**
 * DOM shell, D3 pan/zoom viewport, resize handling, notice banner, and selection pill
 * for the Arbre-o-matic fan chart.
 */

import {
  createCanvasToolbar,
  createEmptyState,
  createNoticeBanner,
  createSelectionPill,
  type CanvasToolbarHandle,
  type EmptyStateHandle,
  type NoticeBannerHandle,
  type SelectionPillHandle,
} from '@oaksjs/plugin/helpers';
import { select } from 'd3-selection';
import { zoom as d3Zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { findArbreNodeById, formatArbrePersonName, type ArbreNode } from './adapter.js';
import type { ArbreMessages } from './i18n.js';

/** Manages the fan chart canvas container, pan/zoom controls, empty state, notice banner, and selection pill. */
export class ArbreViewport {
  readonly svgEl: SVGSVGElement;

  private readonly rootEl: HTMLElement;
  private readonly viewportEl: HTMLDivElement;
  private readonly stageEl: HTMLDivElement;
  private readonly emptyState: EmptyStateHandle;
  private readonly selectionPill: SelectionPillHandle;
  private readonly noticeBanner: NoticeBannerHandle;
  private readonly toolbar: CanvasToolbarHandle;

  private readonly zoomBehavior: ZoomBehavior<HTMLDivElement, unknown>;
  private readonly resizeObserver: ResizeObserver | null;

  private messages: ArbreMessages;
  private svgSize = { width: 1000, height: 600 };
  private hasChart = false;
  private hasUserZoomed = false;
  private isApplyingProgrammaticZoom = false;

  constructor(messages: ArbreMessages) {
    this.messages = messages;

    this.rootEl = document.createElement('section');
    this.rootEl.className = 'aom-root';
    this.rootEl.setAttribute('aria-label', messages.title);

    this.viewportEl = document.createElement('div');
    this.viewportEl.className = 'aom-viewport';

    this.stageEl = document.createElement('div');
    this.stageEl.className = 'aom-stage';

    this.svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svgEl.classList.add('aom-svg');
    this.stageEl.append(this.svgEl);
    this.viewportEl.append(this.stageEl);

    this.emptyState = createEmptyState();
    this.selectionPill = createSelectionPill();
    this.noticeBanner = createNoticeBanner();
    this.toolbar = createCanvasToolbar({
      labels: {
        zoomOut: messages.zoomOut,
        zoomFit: messages.zoomFit,
        zoomIn: messages.zoomIn,
      },
      onZoomOut: () => this.stepZoom(0.82),
      onFit: () => {
        this.hasUserZoomed = false;
        this.fitToViewport();
      },
      onZoomIn: () => this.stepZoom(1.22),
    });

    this.rootEl.append(
      this.viewportEl,
      this.emptyState.element,
      this.noticeBanner.element,
      this.selectionPill.element,
      this.toolbar.element,
    );

    const mountEl = document.getElementById('app');
    if (mountEl) {
      mountEl.replaceChildren(this.rootEl);
    } else {
      document.body.append(this.rootEl);
    }

    this.zoomBehavior = d3Zoom<HTMLDivElement, unknown>()
      .scaleExtent([0.05, 8])
      .on('zoom', (event: { transform: ZoomTransform }) => {
        const { x, y, k } = event.transform;
        this.stageEl.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
        if (!this.isApplyingProgrammaticZoom) {
          this.hasUserZoomed = true;
        }
      });

    select(this.viewportEl).call(this.zoomBehavior).on('dblclick.zoom', null);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (!this.hasUserZoomed && this.hasChart) {
          this.fitToViewport();
        }
      });
      this.resizeObserver.observe(this.viewportEl);
    } else {
      this.resizeObserver = null;
    }
  }

  /** Updates localized labels on the root landmark and zoom toolbar buttons. */
  setMessages(messages: ArbreMessages): void {
    this.messages = messages;
    this.rootEl.setAttribute('aria-label', messages.title);
    this.toolbar.setLabels({
      zoomOut: messages.zoomOut,
      zoomFit: messages.zoomFit,
      zoomIn: messages.zoomIn,
    });
  }

  /** Resets the user-zoomed flag so the next chart render auto-fits the viewport. */
  resetZoomFlag(): void {
    this.hasUserZoomed = false;
  }

  /** Records the rendered SVG dimensions and optionally fits the chart inside the viewport. */
  setChartSize(size: { width: number; height: number }, shouldFit: boolean): void {
    this.svgSize = size;
    this.hasChart = true;
    this.emptyState.hide();
    if (shouldFit || !this.hasUserZoomed) {
      this.fitToViewport();
    }
  }

  /** Clears the SVG and displays a centered status/empty message. */
  showEmpty(msg: string): void {
    this.hasChart = false;
    this.svgEl.replaceChildren();
    this.selectionPill.update(null);
    this.emptyState.show(msg);
  }

  /** Displays the dismissible top-left partial/lazy dataset notice banner. */
  showNotice(msg: string): void {
    this.noticeBanner.show(msg, this.messages.dismissNotice);
  }

  /** Hides the top-left notice banner. */
  hideNotice(): void {
    this.noticeBanner.hide();
  }

  /** Returns true if the user has dismissed the notice banner. */
  isNoticeDismissed(): boolean {
    return this.noticeBanner.isDismissed();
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
      this.selectionPill.update(null);
      return;
    }

    const node = findArbreNodeById(hierarchy, selectedPersonId);
    if (node && node.id) {
      const personId = node.id;
      this.selectionPill.update({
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
      this.selectionPill.update({
        label: outOfTreeLabel || this.messages.selectedPersonFallback,
        actionLabel: this.messages.setAsRoot,
        onAction: () => onSetRoot(selectedPersonId),
      });
      return;
    }

    this.selectionPill.update(null);
  }

  /** Disconnects observers, detaches D3 zoom listeners, and removes DOM nodes on teardown. */
  destroy(): void {
    this.resizeObserver?.disconnect();
    select(this.viewportEl).on('.zoom', null);
    this.rootEl.remove();
  }

  /** Multiplies the current zoom scale by `factor`. */
  private stepZoom(factor: number): void {
    this.hasUserZoomed = true;
    select(this.viewportEl).call(this.zoomBehavior.scaleBy, factor);
  }

  /** Centers and scales the SVG canvas to fit cleanly within the viewport with padding. */
  private fitToViewport(): void {
    const vw = this.viewportEl.clientWidth;
    const vh = this.viewportEl.clientHeight;
    if (vw <= 32 || vh <= 32 || !(this.svgSize.width > 0) || !(this.svgSize.height > 0)) {
      return;
    }
    const pad = 16;
    const k = Math.min((vw - pad * 2) / this.svgSize.width, (vh - pad * 2) / this.svgSize.height);
    const tx = (vw - this.svgSize.width * k) / 2;
    const ty = (vh - this.svgSize.height * k) / 2;
    this.isApplyingProgrammaticZoom = true;
    select(this.viewportEl).call(
      this.zoomBehavior.transform,
      zoomIdentity.translate(tx, ty).scale(k),
    );
    this.isApplyingProgrammaticZoom = false;
  }
}
