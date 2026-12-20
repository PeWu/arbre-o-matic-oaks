/**
 * DOM shell, D3 pan/zoom viewport, resize handling, and selection pill for the fan chart.
 */

import { select } from 'd3-selection';
import { zoom as d3Zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { findArbreNodeById, type ArbreNode } from './adapter.js';
import type { ArbreMessages } from './i18n.js';

/** Manages the fan chart canvas container, pan/zoom controls, empty state, and selection pill. */
export class ArbreViewport {
  readonly svgEl: SVGSVGElement;

  private readonly rootEl: HTMLElement;
  private readonly viewportEl: HTMLDivElement;
  private readonly stageEl: HTMLDivElement;
  private readonly emptyEl: HTMLDivElement;
  private readonly pillEl: HTMLDivElement;
  private readonly outBtn: HTMLButtonElement;
  private readonly fitBtn: HTMLButtonElement;
  private readonly inBtn: HTMLButtonElement;

  private readonly zoomBehavior: ZoomBehavior<HTMLDivElement, unknown>;
  private readonly resizeObserver: ResizeObserver;

  private messages: ArbreMessages;
  private svgSize = { width: 1000, height: 600 };
  private hasChart = false;
  private hasUserZoomed = false;
  private isApplyingProgrammaticZoom = false;

  constructor(messages: ArbreMessages) {
    this.messages = messages;

    const mountEl = document.getElementById('app') ?? document.body;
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

    this.emptyEl = document.createElement('div');
    this.emptyEl.className = 'aom-empty';
    this.emptyEl.hidden = true;

    this.pillEl = document.createElement('div');
    this.pillEl.className = 'aom-selection-pill';
    this.pillEl.hidden = true;

    const toolbar = document.createElement('div');
    toolbar.className = 'aom-toolbar';

    this.outBtn = document.createElement('button');
    this.outBtn.type = 'button';
    this.outBtn.className = 'aom-toolbar-btn';
    this.outBtn.textContent = '−';
    this.outBtn.addEventListener('click', () => this.stepZoom(0.82));

    this.fitBtn = document.createElement('button');
    this.fitBtn.type = 'button';
    this.fitBtn.className = 'aom-toolbar-btn';
    this.fitBtn.textContent = '⤢';
    this.fitBtn.addEventListener('click', () => {
      this.hasUserZoomed = false;
      this.fitToViewport();
    });

    this.inBtn = document.createElement('button');
    this.inBtn.type = 'button';
    this.inBtn.className = 'aom-toolbar-btn';
    this.inBtn.textContent = '+';
    this.inBtn.addEventListener('click', () => this.stepZoom(1.22));

    this.applyControlLabels();
    toolbar.append(this.outBtn, this.fitBtn, this.inBtn);
    this.rootEl.append(this.viewportEl, this.emptyEl, this.pillEl, toolbar);
    mountEl.replaceChildren(this.rootEl);

    this.zoomBehavior = d3Zoom<HTMLDivElement, unknown>()
      .scaleExtent([0.2, 6])
      .on('zoom', (event: { transform: ZoomTransform }) => {
        const { x, y, k } = event.transform;
        this.stageEl.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
        if (!this.isApplyingProgrammaticZoom) {
          this.hasUserZoomed = true;
        }
      });

    select(this.viewportEl).call(this.zoomBehavior).on('dblclick.zoom', null);

    this.resizeObserver = new ResizeObserver(() => {
      if (!this.hasUserZoomed && this.hasChart) {
        this.fitToViewport();
      }
    });
    this.resizeObserver.observe(this.viewportEl);
  }

  /** Updates localized labels on the root landmark and zoom toolbar buttons. */
  setMessages(messages: ArbreMessages): void {
    this.messages = messages;
    this.applyControlLabels();
  }

  /** Resets the user-zoomed flag so the next chart render auto-fits the viewport. */
  resetZoomFlag(): void {
    this.hasUserZoomed = false;
  }

  /** Records the rendered SVG dimensions and optionally fits the chart inside the viewport. */
  setChartSize(size: { width: number; height: number }, shouldFit: boolean): void {
    this.svgSize = size;
    this.hasChart = true;
    this.emptyEl.hidden = true;
    if (shouldFit || !this.hasUserZoomed) {
      this.fitToViewport();
    }
  }

  /** Clears the SVG and displays a centered status/empty message. */
  showEmpty(msg: string): void {
    this.hasChart = false;
    this.svgEl.replaceChildren();
    this.pillEl.hidden = true;
    this.emptyEl.textContent = msg;
    this.emptyEl.hidden = false;
  }

  /** Updates the bottom-left selection pill with the selected ancestor's name, Sosa #, and re-root action. */
  updateSelectionPill(
    hierarchy: ArbreNode | null,
    selectedPersonId: string | null,
    currentRootId: string | null,
    onSetRoot: (personId: string) => void,
  ): void {
    if (!selectedPersonId || !hierarchy) {
      this.pillEl.hidden = true;
      return;
    }
    const node = findArbreNodeById(hierarchy, selectedPersonId);
    if (!node || !node.id) {
      this.pillEl.hidden = true;
      return;
    }

    const personId = node.id;
    this.pillEl.replaceChildren();

    const text = document.createElement('span');
    text.className = 'aom-pill-text';
    text.textContent = `${node.name} ${node.surname}`.trim() || personId;

    const sosa = document.createElement('span');
    sosa.className = 'aom-pill-sosa';
    sosa.textContent = this.messages.sosaLabel(node.sosa);

    this.pillEl.append(text, sosa);

    if (personId !== currentRootId) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'aom-pill-btn';
      btn.textContent = this.messages.setAsRoot;
      btn.addEventListener('click', () => onSetRoot(personId));
      this.pillEl.append(btn);
    }

    this.pillEl.hidden = false;
  }

  /** Disconnects observers when the plugin instance is torn down. */
  destroy(): void {
    this.resizeObserver.disconnect();
  }

  /** Applies current localized labels/tooltips to static viewport chrome. */
  private applyControlLabels(): void {
    this.rootEl.setAttribute('aria-label', this.messages.title);
    this.outBtn.title = this.messages.zoomOut;
    this.outBtn.setAttribute('aria-label', this.messages.zoomOut);
    this.fitBtn.title = this.messages.zoomFit;
    this.fitBtn.setAttribute('aria-label', this.messages.zoomFit);
    this.inBtn.title = this.messages.zoomIn;
    this.inBtn.setAttribute('aria-label', this.messages.zoomIn);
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
    if (!(vw > 0) || !(vh > 0) || !(this.svgSize.width > 0) || !(this.svgSize.height > 0)) {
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
