import { escapeHtml, formatRupiah } from './formatters';
import { translate } from '../scripts/i18n';

export interface DailyChartBar {
  label: string;
  primary: number;
  secondary?: number;
  count?: number;
}

export interface DailyChartOptions {
  primaryLabel: string;
  secondaryLabel?: string;
  emptyText?: string;
  valueFormat?: 'currency' | 'count';
}

function formatCompactAxis(val: number, mode: 'currency' | 'count' = 'currency'): string {
  const num = Math.max(0, Number(val || 0));
  if (mode === 'count') {
    return num >= 1000 ? `${(num / 1000).toFixed(1)}k` : String(Math.round(num));
  }
  if (num === 0) return 'Rp 0';
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace('.', ',')}M`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(num >= 10_000_000 ? 0 : 1).replace('.', ',')}jt`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}rb`;
  return `Rp ${Math.round(num)}`;
}

/**
 * Render a lightweight, theme-aware bar sparkchart as inline SVG (zero external deps).
 * Supports Y-axis ticks, currency or count mode, and interactive pointer/tap tooltip host.
 */
export function renderDailyRevenueChartSvg(
  bars: DailyChartBar[],
  options: DailyChartOptions
): string {
  if (!Array.isArray(bars) || bars.length === 0) {
    return `<p class="text-xs font-medium text-neutral-500 dark:text-muted-gray py-8 text-center">${escapeHtml(
      options.emptyText || translate('common.chartEmpty')
    )}</p>`;
  }

  const mode = options.valueFormat || 'currency';
  const maxVal = Math.max(
    1,
    ...bars.map((b) => Math.max(Number(b.primary || 0), Number(b.secondary || 0)))
  );
  const allZero = bars.every((b) => Number(b.primary || 0) <= 0 && Number(b.secondary || 0) <= 0);

  const width = 760;
  const height = 220;
  const padTop = 18;
  const padBottom = 34;
  const padLeft = 52;
  const padRight = 12;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / bars.length;
  const hasSecondary = Boolean(options.secondaryLabel);
  const primaryBarW = hasSecondary ? Math.max(10, Math.min(24, slotW * 0.42)) : Math.max(12, Math.min(34, slotW * 0.56));
  const secondaryBarW = hasSecondary ? Math.max(6, Math.min(12, slotW * 0.22)) : 0;

  const gridLines = [0, 0.5, 1]
    .map((ratio) => {
      const y = (padTop + plotH * (1 - ratio)).toFixed(1);
      const tickLabel = allZero ? (ratio === 0 ? '0' : '') : formatCompactAxis(maxVal * ratio, mode);
      return `
        <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="currentColor" class="text-neutral-200 dark:text-white/10" stroke-dasharray="${ratio === 0 ? '0' : '3 4'}" stroke-width="1" />
        ${tickLabel ? `<text x="${padLeft - 8}" y="${(Number(y) + 4).toFixed(1)}" text-anchor="end" font-size="10.5" font-family="'JetBrains Mono', monospace" fill="currentColor" class="text-neutral-500 dark:text-muted-gray">${escapeHtml(tickLabel)}</text>` : ''}
      `;
    })
    .join('');

  const interval = bars.length <= 10 ? 1 : Math.ceil(bars.length / 8);
  const barEls = bars
    .map((b, idx) => {
      const primaryVal = Math.max(0, Number(b.primary || 0));
      const secondaryVal = Math.max(0, Number(b.secondary || 0));
      const count = Number(b.count || 0);
      const centerX = padLeft + slotW * idx + slotW / 2;

      const pHeight = allZero ? 2 : Math.max(primaryVal > 0 ? 4 : 2, (primaryVal / maxVal) * plotH);
      const pY = padTop + plotH - pHeight;
      const pX = hasSecondary ? centerX - (primaryBarW + secondaryBarW + 3) / 2 : centerX - primaryBarW / 2;

      const formattedPrimary = mode === 'count' ? `${primaryVal} ${translate('common.chartOrdersUnit')}` : formatRupiah(primaryVal);
      const tooltip = `${b.label} • ${options.primaryLabel}: ${formattedPrimary}${
        hasSecondary ? ` • ${options.secondaryLabel}: ${formatRupiah(secondaryVal)}` : ''
      }${mode === 'currency' ? ` • ${count} ${translate('common.chartOrdersUnit')}` : ''}`;

      const primaryColor = mode === 'count' ? '#06b6d4' : '#D14D91';
      const primaryOpacity = primaryVal > 0 ? '1' : '0.2';
      const primaryRect = `<rect x="${pX.toFixed(1)}" y="${pY.toFixed(1)}" width="${primaryBarW.toFixed(1)}" height="${pHeight.toFixed(1)}" rx="4" fill="${primaryColor}" fill-opacity="${primaryOpacity}"><title>${escapeHtml(tooltip)}</title></rect>`;

      let secondaryRect = '';
      if (hasSecondary) {
        const sHeight = allZero ? 2 : Math.max(secondaryVal > 0 ? 4 : 2, (secondaryVal / maxVal) * plotH);
        const sY = padTop + plotH - sHeight;
        const sX = pX + primaryBarW + 3;
        const secOpacity = secondaryVal > 0 ? '1' : '0.2';
        secondaryRect = `<rect x="${sX.toFixed(1)}" y="${sY.toFixed(1)}" width="${secondaryBarW.toFixed(1)}" height="${sHeight.toFixed(1)}" rx="3" fill="#10B981" fill-opacity="${secOpacity}"><title>${escapeHtml(tooltip)}</title></rect>`;
      }

      const showLabel = idx % interval === 0 || (idx === bars.length - 1 && idx % interval >= interval / 2);
      const compactLabel = idx % (interval * 2) === 0;
      const labelEl = showLabel
        ? `<text data-compact="${compactLabel}" x="${centerX.toFixed(1)}" y="${(height - 10).toFixed(1)}" text-anchor="middle" font-size="10.5" font-family="'Plus Jakarta Sans', system-ui, sans-serif" fill="currentColor" class="text-neutral-500 dark:text-muted-gray">${escapeHtml(b.label)}</text>`
        : '';

      return `<g data-chart-tip="${escapeHtml(tooltip)}" data-bar-x="${((centerX / width) * 100).toFixed(2)}">${primaryRect}${secondaryRect}${labelEl}
        <rect x="${centerX - slotW / 2}" y="${padTop}" width="${slotW}" height="${plotH}" fill="transparent"></rect>
      </g>`;
    })
    .join('');

  const peakStr = allZero ? (mode === 'count' ? '0' : 'Rp 0') : (mode === 'count' ? `${maxVal}` : formatRupiah(maxVal));
  const legend = `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs font-medium text-neutral-600 dark:text-muted-gray">
      <div class="flex flex-wrap items-center gap-4">
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-sm inline-block" style="background:${mode === 'count' ? '#06b6d4' : '#D14D91'}"></span>
          ${escapeHtml(options.primaryLabel)}
        </span>
        ${
          hasSecondary
            ? `<span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block"></span>${escapeHtml(options.secondaryLabel || '')}</span>`
            : ''
        }
      </div>
      <span>${escapeHtml(translate('common.chartPeak', { value: peakStr }))}</span>
    </div>
  `;

  const emptyOverlay = allZero
    ? `<p class="text-xs text-neutral-500 dark:text-muted-gray text-center mt-2">${escapeHtml(options.emptyText || translate('common.chartEmpty'))}</p>`
    : '';

  return `
    ${legend}
    <div class="studio-chart-host">
      <div class="studio-chart-tooltip" data-floating-tip hidden></div>
      <svg viewBox="0 0 ${width} ${height}" class="w-full min-w-[460px] h-52 overflow-visible" role="img" aria-label="${escapeHtml(options.primaryLabel)}">
        ${gridLines}
        ${barEls}
      </svg>
    </div>
    ${emptyOverlay}
  `;
}

/**
 * Bind lightweight pointer/tap tooltip updates on any container populated by renderDailyRevenueChartSvg.
 */
export function bindInteractiveChartTooltips(container: HTMLElement | null): void {
  if (!container) return;
  const host = container.querySelector<HTMLElement>('.studio-chart-host');
  const tip = container.querySelector<HTMLElement>('[data-floating-tip]');
  if (!host || !tip) return;

  const hide = () => {
    tip.hidden = true;
  };

  host.querySelectorAll<SVGGElement>('g[data-chart-tip]').forEach((g) => {
    const show = () => {
      const text = g.dataset.chartTip || '';
      const pctX = Math.min(82, Math.max(18, Number(g.dataset.barX || 50)));
      tip.textContent = text;
      tip.style.left = `${pctX}%`;
      tip.hidden = false;
    };
    g.addEventListener('pointerenter', show);
    g.addEventListener('click', show);
  });
  host.addEventListener('pointerleave', hide);
}

export interface HorizontalBarItem {
  label: string;
  value: number;
  sublabel?: string;
  color?: string;
}

/**
 * Render clean horizontal ranked breakdown bars (payment channel mix, checkout funnel, per-event comparison).
 */
export function renderHorizontalBreakdown(
  items: HorizontalBarItem[],
  options: { emptyText?: string; valueFormat?: 'currency' | 'count'; showPct?: boolean } = {}
): string {
  if (!Array.isArray(items) || items.length === 0) {
    return `<p class="text-xs text-neutral-500 dark:text-muted-gray py-4">${escapeHtml(options.emptyText || translate('common.chartEmpty'))}</p>`;
  }

  const total = Math.max(1, items.reduce((s, x) => s + Math.max(0, Number(x.value || 0)), 0));
  const maxVal = Math.max(1, ...items.map((x) => Math.max(0, Number(x.value || 0))));
  const fmt = (v: number) => (options.valueFormat === 'count' ? String(v) : formatRupiah(v));

  return `
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${items
        .map((item) => {
          const val = Math.max(0, Number(item.value || 0));
          const barW = Math.min(100, Math.round((val / maxVal) * 100));
          const pct = Math.round((val / total) * 100);
          const color = item.color || '#d14d91';
          return `
            <div>
              <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:12px;margin-bottom:4px;">
                <span style="font-weight:650;color:var(--ink);overflow-wrap:anywhere;">${escapeHtml(item.label)}</span>
                <span style="white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--subtle);">
                  <strong style="color:var(--ink);">${escapeHtml(fmt(val))}</strong>${options.showPct ? ` · ${pct}%` : ''}
                </span>
              </div>
              <div class="studio-progress" style="height:7px;">
                <i style="width:${barW}%;background:${color};"></i>
              </div>
              ${item.sublabel ? `<div style="font-size:11px;color:var(--subtle);margin-top:3px;">${escapeHtml(item.sublabel)}</div>` : ''}
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

export interface EventCompareBarItem {
  name: string;
  net: number;
  fee: number;
  discount: number;
}

/**
 * Stacked horizontal comparison chart: Net Promotor vs Platform Fee vs Voucher Discount per concert.
 */
export function renderEventRevenueComparison(
  items: EventCompareBarItem[],
  emptyText = 'Belum ada data omzet konser.'
): string {
  const active = items.filter((x) => x.net > 0 || x.fee > 0 || x.discount > 0);
  if (active.length === 0) {
    return `<p class="text-xs text-neutral-500 dark:text-muted-gray py-6 text-center">${escapeHtml(emptyText)}</p>`;
  }
  const maxGross = Math.max(1, ...active.map((x) => x.net + x.fee + x.discount));

  return `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div style="display:flex;flex-wrap:wrap;gap:12px;font-size:11.5px;color:var(--subtle);">
        <span style="display:inline-flex;align-items:center;gap:5px;"><i style="width:9px;height:9px;border-radius:2px;background:#d14d91;display:inline-block;"></i>Net Promotor</span>
        <span style="display:inline-flex;align-items:center;gap:5px;"><i style="width:9px;height:9px;border-radius:2px;background:#f59e0b;display:inline-block;"></i>Fee Platform</span>
        <span style="display:inline-flex;align-items:center;gap:5px;"><i style="width:9px;height:9px;border-radius:2px;background:#06b6d4;display:inline-block;"></i>Diskon Voucher</span>
      </div>
      ${active
        .slice(0, 8)
        .map((ev) => {
          const netW = ((ev.net / maxGross) * 100).toFixed(1);
          const feeW = ((ev.fee / maxGross) * 100).toFixed(1);
          const discW = ((ev.discount / maxGross) * 100).toFixed(1);
          return `
            <div>
              <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:12px;margin-bottom:4px;">
                <strong style="color:var(--ink);overflow-wrap:anywhere;">${escapeHtml(ev.name)}</strong>
                <span style="white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--subtle);">${escapeHtml(formatRupiah(ev.net))}</span>
              </div>
              <div class="studio-stacked-bar" style="height:10px;" title="${escapeHtml(`${ev.name} • Net: ${formatRupiah(ev.net)} • Fee: ${formatRupiah(ev.fee)} • Diskon: ${formatRupiah(ev.discount)}`)}">
                ${ev.net > 0 ? `<i style="width:${netW}%;background:#d14d91;"></i>` : ''}
                ${ev.fee > 0 ? `<i style="width:${feeW}%;background:#f59e0b;"></i>` : ''}
                ${ev.discount > 0 ? `<i style="width:${discW}%;background:#06b6d4;"></i>` : ''}
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}
