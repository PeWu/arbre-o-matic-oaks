/**
 * Detached-SVG export pipeline for SVG, PNG, and printable HTML outputs.
 */

import type { ExportFormat, ExportOptions, ExportResult, ThemeMode } from '@oaksjs/plugin';
import {
  escapeHtml,
  isColorDark,
  sanitizeCssColor,
  serializeSvg,
  svgToPngArrayBuffer,
} from '@oaksjs/plugin/helpers';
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
    const defaultBg = theme === 'dark' ? '#0f172a' : '#ffffff';
    const sanitizedBg =
      typeof options?.backgroundColor === 'string' && options.backgroundColor.trim()
        ? sanitizeCssColor(options.backgroundColor, defaultBg)
        : undefined;
    const renderTheme: ThemeMode =
      format === 'print-html'
        ? 'light'
        : sanitizedBg !== undefined
          ? isColorDark(sanitizedBg, theme === 'dark')
            ? 'dark'
            : 'light'
          : theme;
    const rootLabel = formatArbrePersonName(hierarchy, messages.unnamed);
    const customTitle =
      typeof options?.title === 'string' && options.title.trim() ? options.title.trim() : null;
    const title = customTitle ?? rootLabel;
    const explicitBg =
      format === 'svg'
        ? (sanitizedBg ?? (renderTheme === 'dark' ? '#0f172a' : '#ffffff'))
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
      const backgroundColor = sanitizedBg ?? (renderTheme === 'dark' ? '#0f172a' : '#ffffff');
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
      const docTitle = customTitle ?? `${messages.title} — ${rootLabel}`;
      const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docTitle)}</title>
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
