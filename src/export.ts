/**
 * Detached-SVG export pipeline for SVG, PNG, and printable HTML outputs.
 */

import type { ExportFormat, ExportOptions, ExportResult, ThemeMode } from '@oaksjs/plugin';
import { escapeHtml, serializeSvg, svgToPngArrayBuffer } from '@oaksjs/plugin/helpers';
import { formatArbrePersonName, type ArbreNode } from './adapter.js';
import { renderArbreFan } from './fan-renderer.js';
import type { ArbreMessages } from './i18n.js';
import type { PluginSettings } from './settings.js';

export interface FanExportParams {
  hierarchy: ArbreNode;
  rootPersonId: string | null;
  settings: PluginSettings;
  theme: ThemeMode;
  locale?: string;
  messages: ArbreMessages;
  format: ExportFormat;
  options?: ExportOptions;
}

/** Returns true when a CSS background color string represents a light canvas requiring dark ink. */
function isLightBackground(color: string): boolean {
  const trimmed = color.trim().toLowerCase();
  if (!trimmed || trimmed === 'transparent' || trimmed === 'none') return false;
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(trimmed);
  if (hexMatch) {
    const raw = hexMatch[1]!;
    const full =
      raw.length === 3
        ? raw
            .split('')
            .map((c) => c + c)
            .join('')
        : raw;
    const n = Number.parseInt(full, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return r * 0.299 + g * 0.587 + b * 0.114 > 155;
  }
  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(trimmed);
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    return r * 0.299 + g * 0.587 + b * 0.114 > 155;
  }
  return (
    trimmed === 'white' ||
    trimmed === 'ivory' ||
    trimmed === 'snow' ||
    trimmed === 'whitesmoke' ||
    trimmed === 'ghostwhite'
  );
}

/**
 * Renders the fan chart onto a clean detached `<svg>` (with title and without selection outline)
 * and serializes it into the requested OAKS `ExportFormat`.
 */
export async function exportFanChart(params: FanExportParams): Promise<ExportResult> {
  const { hierarchy, rootPersonId, settings, theme, locale, messages, format, options } = params;

  if (format !== 'svg' && format !== 'png' && format !== 'print-html') {
    throw new Error(`Unsupported export format: ${String(format)}`);
  }

  // Mount inside an off-screen wrapper so text auto-fitting can measure glyphs without
  // leaking positioning styles onto the exported <svg> element itself.
  const hostEl = document.createElement('div');
  hostEl.style.position = 'fixed';
  hostEl.style.left = '-99999px';
  hostEl.style.top = '-99999px';
  hostEl.style.pointerEvents = 'none';
  const exportSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  hostEl.append(exportSvg);
  document.body.append(hostEl);

  try {
    const explicitLightBg =
      typeof options?.backgroundColor === 'string' && isLightBackground(options.backgroundColor);
    const renderTheme: ThemeMode =
      format === 'print-html' || (theme === 'dark' && explicitLightBg) ? 'light' : theme;
    const rootLabel = formatArbrePersonName(hierarchy, messages.unnamed);
    const title =
      typeof options?.title === 'string' && options.title.trim() ? options.title.trim() : rootLabel;
    const explicitBg =
      format === 'svg'
        ? typeof options?.backgroundColor === 'string'
          ? options.backgroundColor
          : renderTheme === 'dark'
            ? '#0f172a'
            : '#ffffff'
        : undefined;

    renderArbreFan(exportSvg, hierarchy, {
      ...settings,
      theme: renderTheme,
      selectedPersonId: null,
      dimensions: 1200,
      title,
      backgroundColor: explicitBg,
      unknownLabel: messages.unnamed,
      sosaLabel: messages.sosaLabel,
    });

    const safeBase = (rootPersonId || 'arbre-o-matic').replace(/[^a-zA-Z0-9_-]+/g, '_');

    if (format === 'svg') {
      const data = await serializeSvg(exportSvg, { inlineBlobImages: false });
      return {
        mimeType: 'image/svg+xml',
        data,
        filename: `${safeBase}-arbre-o-matic.svg`,
      };
    }

    if (format === 'png') {
      const scale = typeof options?.scale === 'number' && options.scale > 0 ? options.scale : 2;
      const backgroundColor =
        typeof options?.backgroundColor === 'string'
          ? options.backgroundColor
          : renderTheme === 'dark'
            ? '#0f172a'
            : '#ffffff';
      const data = await svgToPngArrayBuffer(exportSvg, {
        scale,
        backgroundColor,
        inlineBlobImages: false,
      });
      return {
        mimeType: 'image/png',
        data,
        filename: `${safeBase}-arbre-o-matic.png`,
      };
    }

    if (format === 'print-html') {
      const svgText = await serializeSvg(exportSvg, { inlineBlobImages: false });
      const norm = (locale ?? 'en').toLowerCase();
      const lang = norm.startsWith('pl') ? 'pl' : norm.startsWith('fr') ? 'fr' : 'en';
      const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(`${messages.title} — ${rootLabel}`)}</title>
  <style>
    @page { margin: 10mm; size: landscape; }
    html, body { margin: 0; padding: 8px; background: #fff; }
    svg { width: 100%; height: auto; max-height: 100vh; display: block; margin: 0 auto; }
  </style>
</head>
<body>${svgText}</body>
</html>`;
      return {
        mimeType: 'text/html',
        data: html,
        filename: `${safeBase}-arbre-o-matic.html`,
      };
    }

    throw new Error(`Unsupported export format: ${format}`);
  } finally {
    hostEl.remove();
  }
}
