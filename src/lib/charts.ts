import { escapeHtml, formatRupiah } from './formatters';
import { renderEmptyIcon, renderEmptyState } from './ui';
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
  heightClass?: string;
  svgHeight?: number;
  compactLegend?: boolean;
  showTrendLine?: boolean;
}

export interface DonutItem {
  label: string;
  value: number;
  count?: number;
  sublabel?: string;
  color: string;
}

export interface SegmentedStatusItem {
  label: string;
  value: number;
  color: string;
}

function formatCompactAxis(val: number, mode: 'currency' | 'count' = 'currency'): string {
  const num = Math.max(0, Number(val || 0));
  if (mode === 'count') {
    return num >= 1000 ? `${(num / 1000).toFixed(1).replace('.', ',')}k` : String(Math.round(num));
  }
  if (num === 0) return 'Rp 0';
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}M`;
  if (num >= 1_000_000) {
    const m = num / 1_000_000;
    return `${(m >= 10 || Number.isInteger(m) ? m.toFixed(0) : m.toFixed(1)).replace('.', ',')}jt`;
  }
  if (num >= 1_000) return `${Math.round(num / 1_000)}rb`;
  return `Rp ${Math.round(num)}`;
}

/**
 * Compute clean human-readable axis ceiling & tick steps (e.g. 7.4M -> 8M with 0/2/4/6/8).
 */
function computeNiceScale(rawMax: number, mode: 'currency' | 'count', intervals = 4): { max: number; ticks: number[] } {
  const safeMax = Math.max(rawMax, mode === 'count' ? intervals : 100_000);
  const roughStep = safeMax / intervals;
  let step: number;
  if (mode === 'count') {
    step = Math.max(1, Math.ceil(roughStep));
  } else {
    const pow = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const fraction = roughStep / pow;
    const candidates = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    const niceFraction = candidates.find((c) => fraction <= c) ?? 10;
    step = niceFraction * pow;
  }
  const niceMax = step * intervals;
  const ticks: number[] = [];
  for (let i = 0; i <= intervals; i++) {
    ticks.push(Math.round(step * i));
  }
  return { max: Math.max(step, niceMax), ticks };
}

function buildTopRoundedBarPath(x: number, y: number, w: number, h: number, r: number): string {
  const rad = Math.min(r, w / 2, h);
  if (h <= 0) return '';
  return [
    `M ${x.toFixed(1)} ${(y + h).toFixed(1)}`,
    `L ${x.toFixed(1)} ${(y + rad).toFixed(1)}`,
    `Q ${x.toFixed(1)} ${y.toFixed(1)} ${(x + rad).toFixed(1)} ${y.toFixed(1)}`,
    `L ${(x + w - rad).toFixed(1)} ${y.toFixed(1)}`,
    `Q ${(x + w).toFixed(1)} ${y.toFixed(1)} ${(x + w).toFixed(1)} ${(y + rad).toFixed(1)}`,
    `L ${(x + w).toFixed(1)} ${(y + h).toFixed(1)}`,
    'Z',
  ].join(' ');
}

function buildSmoothLinePath(
  points: Array<{ x: number; y: number }>,
  bounds?: { minY: number; maxY: number }
): string {
  if (points.length < 2) return '';
  const clampY = (y: number) =>
    bounds ? Math.max(bounds.minY, Math.min(bounds.maxY, y)) : y;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

let chartGradientCounter = 0;

/**
 * Format raw payment gateway identifiers (e.g. MANDIRI_VA -> Mandiri VA, GOPAY -> GoPay).
 */
export function formatPaymentChannelLabel(raw: string): string {
  const key = String(raw || '').trim().toUpperCase();
  const map: Record<string, string> = {
    QRIS: 'QRIS',
    OVO: 'OVO',
    DANA: 'DANA',
    GOPAY: 'GoPay',
    SHOPEEPAY: 'ShopeePay',
    LINKAJA: 'LinkAja',
    BCA_VA: 'BCA VA',
    BNI_VA: 'BNI VA',
    BRI_VA: 'BRI VA',
    MANDIRI_VA: 'Mandiri VA',
    PERMATA_VA: 'Permata VA',
    CIMB_VA: 'CIMB VA',
    BSI_VA: 'BSI VA',
    ALFAMART: 'Alfamart',
    INDOMARET: 'Indomaret',
    CREDIT_CARD: 'Kartu Kredit',
    CARD: 'Kartu',
    ONLINE: 'Online',
  };
  if (map[key]) return map[key];
  return key
    .split('_')
    .filter(Boolean)
    .map((part) => (part === 'VA' || part === 'QRIS' ? part : part[0] + part.slice(1).toLowerCase()))
    .join(' ');
}

/**
 * Render a polished, theme-aware bar + smooth trendline chart as inline SVG (zero external deps).
 */
export function renderDailyRevenueChartSvg(
  bars: DailyChartBar[],
  options: DailyChartOptions
): string {
  if (!Array.isArray(bars) || bars.length === 0) {
    return renderEmptyState({
      icon: 'barChartOff',
      title: translate('common.chartEmptyTitle'),
      description: options.emptyText || translate('common.chartEmpty'),
      density: 'compact',
    });
  }

  const mode = options.valueFormat || 'currency';
  const rawMax = Math.max(0, ...bars.map((b) => Math.max(Number(b.primary || 0), Number(b.secondary || 0))));
  const allZero = bars.every((b) => Number(b.primary || 0) <= 0 && Number(b.secondary || 0) <= 0);
  const { max: axisMax, ticks } = allZero
    ? { max: 1, ticks: [0] }
    : computeNiceScale(rawMax, mode, 4);

  const peakIdx = bars.reduce((best, b, i) => (Number(b.primary || 0) > Number(bars[best]?.primary || 0) ? i : best), 0);
  const avgVal = bars.reduce((s, b) => s + Math.max(0, Number(b.primary || 0)), 0) / bars.length;

  const gradId = `ag-bar-grad-${++chartGradientCounter}`;
  const peakGradId = `ag-bar-peak-${chartGradientCounter}`;
  const areaGradId = `ag-area-grad-${chartGradientCounter}`;
  const width = 880;
  const height = Math.max(220, Math.round(options.svgHeight || 276));
  const padTop = 26;
  const padBottom = 26;
  const padLeft = 50;
  const padRight = 8;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / bars.length;
  const hasSecondary = Boolean(options.secondaryLabel);
  const showPrimaryAnnotations =
    !allZero && (options.showTrendLine === true || (!hasSecondary && options.showTrendLine !== false));
  const pairGap = hasSecondary ? Math.max(3, Math.min(6, slotW * 0.05)) : 0;
  const primaryBarW = hasSecondary
    ? Math.max(10, Math.min(54, slotW * 0.52))
    : Math.max(12, Math.min(64, slotW * 0.6));
  const secondaryBarW = hasSecondary ? Math.max(6, Math.min(22, slotW * 0.2)) : 0;

  const primaryHex = mode === 'count' ? '#06b6d4' : '#d14d91';
  const primaryDeepHex = mode === 'count' ? '#0891b2' : '#9d174d';
  const primaryLightHex = mode === 'count' ? '#22d3ee' : '#ec4899';

  const gridLines = ticks
    .map((val, i) => {
      const ratio = allZero ? 0 : val / axisMax;
      const y = (padTop + plotH * (1 - ratio)).toFixed(1);
      const isBase = i === 0;
      const tickLabel = formatCompactAxis(val, mode);
      return `
        <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="currentColor" class="${isBase ? 'text-neutral-300 dark:text-white/15' : 'text-neutral-200/90 dark:text-white/10'}" stroke-dasharray="${isBase ? '0' : '3 5'}" stroke-width="1" />
        <text x="${padLeft - 10}" y="${(Number(y) + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" font-family="'JetBrains Mono', ui-monospace, monospace" fill="currentColor" class="text-neutral-500 dark:text-dark-muted">${escapeHtml(tickLabel)}</text>
      `;
    })
    .join('');

  // Average reference line
  let avgLine = '';
  if (!allZero && avgVal > 0 && showPrimaryAnnotations) {
    const avgY = (padTop + plotH * (1 - Math.min(1, avgVal / axisMax))).toFixed(1);
    avgLine = `
      <line x1="${padLeft}" y1="${avgY}" x2="${width - padRight}" y2="${avgY}" stroke="${primaryHex}" stroke-opacity="0.42" stroke-dasharray="5 5" stroke-width="1.25" />
      <rect x="${width - padRight - 46}" y="${(Number(avgY) - 16).toFixed(1)}" width="46" height="14" rx="4" fill="var(--surface)" stroke="${primaryHex}" stroke-opacity="0.28" stroke-width="0.75" />
      <text x="${width - padRight - 23}" y="${(Number(avgY) - 6).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" font-family="'JetBrains Mono', ui-monospace, monospace" fill="${primaryHex}">AVG</text>
    `;
  }

  const trendPoints: Array<{ x: number; y: number }> = [];
  const interval = bars.length <= 10 ? 1 : Math.ceil(bars.length / 8);
  const barEls = bars
    .map((b, idx) => {
      const primaryVal = Math.max(0, Number(b.primary || 0));
      const secondaryVal = Math.max(0, Number(b.secondary || 0));
      const count = Number(b.count || 0);
      const centerX = padLeft + slotW * idx + slotW / 2;

      const pHeight = allZero ? 3 : Math.max(primaryVal > 0 ? 6 : 2, (primaryVal / axisMax) * plotH);
      const pY = padTop + plotH - pHeight;
      const pX = hasSecondary ? centerX - (primaryBarW + secondaryBarW + pairGap) / 2 : centerX - primaryBarW / 2;
      const primaryCenterX = pX + primaryBarW / 2;
      const isPeak = !allZero && primaryVal > 0 && idx === peakIdx;

      trendPoints.push({ x: primaryCenterX, y: pY });

      const formattedPrimary = mode === 'count' ? `${primaryVal} ${translate('common.chartOrdersUnit')}` : formatRupiah(primaryVal);
      const tooltip = `${b.label} • ${options.primaryLabel}: ${formattedPrimary}${
        hasSecondary ? ` • ${options.secondaryLabel}: ${formatRupiah(secondaryVal)}` : ''
      }${mode === 'currency' ? ` • ${count} ${translate('common.chartOrdersUnit')}` : ''}`;

      const fillRef = primaryVal > 0 ? `url(#${isPeak ? peakGradId : gradId})` : 'currentColor';
      const fillClass = primaryVal > 0 ? '' : 'text-neutral-200 dark:text-white/10';
      const barPath = buildTopRoundedBarPath(pX, pY, primaryBarW, pHeight, 6);
      const primaryEl = `<path class="studio-chart-bar ${fillClass}" d="${barPath}" fill="${fillRef}"><title>${escapeHtml(tooltip)}</title></path>`;

      let peakCallout = '';
      if (isPeak && showPrimaryAnnotations) {
        const label = formatCompactAxis(primaryVal, mode);
        peakCallout = `
          <text x="${primaryCenterX.toFixed(1)}" y="${Math.max(12, pY - 9).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="'JetBrains Mono', ui-monospace, monospace" fill="${primaryHex}">${escapeHtml(label)}</text>
        `;
      }

      let secondaryEl = '';
      if (hasSecondary) {
        const sHeight = allZero ? 3 : Math.max(secondaryVal > 0 ? 6 : 2, (secondaryVal / axisMax) * plotH);
        const sY = padTop + plotH - sHeight;
        const sX = pX + primaryBarW + pairGap;
        const secPath = buildTopRoundedBarPath(sX, sY, secondaryBarW, sHeight, 4);
        secondaryEl = `<path d="${secPath}" fill="#10B981" fill-opacity="${secondaryVal > 0 ? '0.92' : '0.2'}"><title>${escapeHtml(tooltip)}</title></path>`;
      }

      const showLabel = idx % interval === 0 || (idx === bars.length - 1 && idx % interval >= interval / 2);
      const labelEl = showLabel
        ? `<text x="${centerX.toFixed(1)}" y="${(height - 7).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="${isPeak ? '700' : '500'}" font-family="'Plus Jakarta Sans', system-ui, sans-serif" fill="currentColor" class="${isPeak ? 'text-neutral-900 dark:text-soft-white' : 'text-neutral-500 dark:text-dark-muted'}">${escapeHtml(b.label)}</text>`
        : '';

      return `<g class="studio-chart-col" data-chart-tip="${escapeHtml(tooltip)}" data-bar-x="${((centerX / width) * 100).toFixed(2)}">
        <rect class="studio-chart-hoverband" x="${(centerX - slotW / 2 + 2).toFixed(1)}" y="${padTop}" width="${Math.max(4, slotW - 4).toFixed(1)}" height="${plotH}" rx="8"></rect>
        ${primaryEl}${secondaryEl}${peakCallout}${labelEl}
      </g>`;
    })
    .join('');

  // Optional subtle smooth curve + soft area wash for visual density without clutter
  const showTrend = showPrimaryAnnotations && options.showTrendLine !== false && trendPoints.length >= 3;
  const baselineY = padTop + plotH;
  const smoothPath = showTrend ? buildSmoothLinePath(trendPoints, { minY: padTop, maxY: baselineY }) : '';
  const trendAreaEl = showTrend
    ? `<path d="${smoothPath} L ${trendPoints[trendPoints.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${trendPoints[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z" fill="url(#${areaGradId})" pointer-events="none" />`
    : '';
  const trendEl = showTrend
    ? `<path d="${smoothPath}" fill="none" stroke="${primaryLightHex}" stroke-width="2" stroke-opacity="0.55" stroke-linecap="round" pointer-events="none" />
       ${trendPoints
         .map((pt, i) => {
           const active = Number(bars[i]?.primary || 0) > 0;
           if (!active) return '';
           const isPeak = i === peakIdx;
           return isPeak
             ? `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="4.5" fill="#fff" stroke="${primaryHex}" stroke-width="2.5" pointer-events="none" />`
             : `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="2.4" fill="${primaryLightHex}" fill-opacity="0.88" pointer-events="none" />`;
         })
         .join('')}`
    : '';

  const legend = options.compactLegend
    ? ''
    : `
    <div class="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11.5px] font-medium" style="color:var(--subtle);">
      <div class="flex flex-wrap items-center gap-4">
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-sm inline-block" style="background:${primaryHex}"></span>
          ${escapeHtml(options.primaryLabel)}
        </span>
        ${
          hasSecondary
            ? `<span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block"></span>${escapeHtml(options.secondaryLabel || '')}</span>`
            : ''
        }
        ${
          showPrimaryAnnotations
            ? `<span class="inline-flex items-center gap-1.5"><span class="inline-block w-3.5 border-t border-dashed" style="border-color:${primaryHex};"></span>Rata-rata (${escapeHtml(formatCompactAxis(avgVal, mode))})</span>`
            : ''
        }
      </div>
      ${
        !allZero
          ? `<span class="studio-mono text-[11px]">${escapeHtml(translate('common.chartPeak', { value: mode === 'count' ? `${rawMax}` : formatRupiah(rawMax) }))}</span>`
          : ''
      }
    </div>
  `;

  const emptyOverlay = allZero
    ? `<p class="flex items-center justify-center gap-1.5 text-xs text-center mt-2" style="color:var(--subtle);">${renderEmptyIcon('activityPulse', 14)}<span>${escapeHtml(options.emptyText || translate('common.chartEmpty'))}</span></p>`
    : '';

  return `
    ${legend}
    <div class="studio-chart-host">
      <div class="studio-chart-tooltip" data-floating-tip hidden></div>
      <div class="studio-chart-scroll">
        <svg viewBox="0 0 ${width} ${height}" class="w-full min-w-[460px] ${options.heightClass || 'h-auto'}" role="img" aria-label="${escapeHtml(options.primaryLabel)}">
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${primaryHex}" stop-opacity="0.95" />
              <stop offset="100%" stop-color="${primaryHex}" stop-opacity="0.32" />
            </linearGradient>
            <linearGradient id="${peakGradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${primaryLightHex}" stop-opacity="1" />
              <stop offset="100%" stop-color="${primaryDeepHex}" stop-opacity="0.78" />
            </linearGradient>
            <linearGradient id="${areaGradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${primaryLightHex}" stop-opacity="0.14" />
              <stop offset="100%" stop-color="${primaryLightHex}" stop-opacity="0" />
            </linearGradient>
          </defs>
          ${gridLines}
          ${trendAreaEl}
          ${avgLine}
          ${barEls}
          ${trendEl}
        </svg>
      </div>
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
      tip.textContent = text;
      tip.hidden = false;

      // Pixel-clamp inside host so the tooltip never triggers horizontal overflow/scrollbars
      const hostRect = host.getBoundingClientRect();
      const gRect = g.getBoundingClientRect();
      const desiredX = gRect.left - hostRect.left + gRect.width / 2;
      const halfW = tip.offsetWidth / 2;
      const pad = 6;
      const clampedX = Math.max(halfW + pad, Math.min(Math.max(halfW + pad, hostRect.width - halfW - pad), desiredX));
      tip.style.left = `${clampedX.toFixed(1)}px`;
    };
    g.addEventListener('pointerenter', show);
    g.addEventListener('click', show);
  });
  host.addEventListener('pointerleave', hide);
}

function formatDonutCenter(val: number, mode: 'currency' | 'count' = 'currency'): string {
  const num = Math.max(0, Number(val || 0));
  if (mode === 'count') {
    return num >= 1000 ? `${(num / 1000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}k` : String(Math.round(num));
  }
  if (num === 0) return 'Rp 0';
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}M`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}jt`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}rb`;
  return `Rp ${Math.round(num)}`;
}

/**
 * Render a sleek, precision SVG Donut chart with live spotlight readout and flat hairline rows (zero external deps).
 */
export function renderDonutBreakdown(
  items: DonutItem[],
  options: { emptyText?: string; valueFormat?: 'currency' | 'count'; centerLabel?: string; centerKicker?: string } = {}
): string {
  const valid = Array.isArray(items) ? items.filter((x) => Math.max(0, Number(x.value || 0)) > 0) : [];
  if (valid.length === 0) {
    return renderEmptyState({
      icon: 'donutEmpty',
      title: translate('common.chartDonutEmptyTitle'),
      description: options.emptyText || translate('common.chartDonutEmptyDesc'),
      density: 'compact',
    });
  }

  const mode = options.valueFormat || 'currency';
  const total = valid.reduce((s, x) => s + Math.max(0, Number(x.value || 0)), 0);
  const maxVal = Math.max(1, ...valid.map((x) => Math.max(0, Number(x.value || 0))));
  const fmtCompact = (v: number) => formatDonutCenter(v, mode);
  const fmtFull = (v: number) => (mode === 'count' ? `${v}` : formatRupiah(v));

  const topItem = valid.reduce((best, cur) => (Number(cur.value || 0) > Number(best.value || 0) ? cur : best), valid[0]);
  const topVal = Math.max(0, Number(topItem.value || 0));
  const topPct = Math.round((topVal / total) * 100);
  const topSub = topItem.sublabel || (topItem.count ? `${topItem.count} order` : `${topPct}%`);

  const size = 108;
  const stroke = 12;
  const r = (size - 15) / 2;
  const c = 2 * Math.PI * r;
  const gap = valid.length > 1 ? 2.4 : 0;

  let offset = 0;
  const slices = valid
    .map((item, idx) => {
      const val = Math.max(0, Number(item.value || 0));
      const frac = val / total;
      const segLen = Math.max(2, frac * c - gap);
      const startOffset = offset + gap / 2;
      const pct = Math.round(frac * 100);
      const el = `<circle
        class="studio-donut__slice"
        data-donut-idx="${idx}"
        cx="${size / 2}"
        cy="${size / 2}"
        r="${r}"
        fill="none"
        stroke="${item.color}"
        stroke-width="${stroke}"
        stroke-dasharray="${segLen.toFixed(2)} ${(c - segLen).toFixed(2)}"
        stroke-dashoffset="${(-startOffset).toFixed(2)}"
        stroke-linecap="butt"
        transform="rotate(-90 ${size / 2} ${size / 2})"
      ><title>${escapeHtml(`${item.label}: ${fmtFull(val)} (${pct}%)`)}</title></circle>`;
      offset += frac * c;
      return el;
    })
    .join('');

  const defaultCenterKicker = options.centerKicker || (mode === 'count' ? 'TOTAL' : 'TOTAL NET');
  const defaultCenterMain = fmtCompact(total);
  const defaultCenterSub = options.centerLabel || `${valid.length} kanal`;

  const legendRows = valid
    .map((item, idx) => {
      const val = Math.max(0, Number(item.value || 0));
      const pct = Math.round((val / total) * 100);
      const relW = Math.max(6, Math.round((val / maxVal) * 100));
      const detailText = item.sublabel || (item.count ? `${item.count} order` : '');
      const countText = item.count ? `${item.count} order` : '';
      return `
        <button
          type="button"
          class="studio-donut__row"
          data-donut-idx="${idx}"
          data-donut-label="${escapeHtml(item.label)}"
          data-donut-color="${escapeHtml(item.color)}"
          data-donut-full="${escapeHtml(fmtFull(val))}"
          data-donut-pct="${pct}%"
          data-donut-sub="${escapeHtml(detailText || `${pct}% dari total`)}"
          style="--ch-color:${item.color};"
        >
          <span class="studio-donut__dot" style="background:${item.color};"></span>
          <strong class="studio-donut__label">${escapeHtml(item.label)}</strong>
          <span class="studio-donut__count">${escapeHtml(countText)}</span>
          <strong class="studio-donut__amount">${escapeHtml(fmtFull(val))}</strong>
          <span class="studio-donut__pct">${pct}%</span>
          <span class="studio-donut__meter" aria-hidden="true"><i style="width:${relW}%;background:${item.color};"></i></span>
        </button>
      `;
    })
    .join('');

  return `
    <div
      class="studio-donut"
      data-default-spot-kicker="DOMINAN"
      data-default-spot-label="${escapeHtml(topItem.label)}"
      data-default-spot-color="${escapeHtml(topItem.color)}"
      data-default-spot-val="${escapeHtml(fmtFull(topVal))}"
      data-default-spot-pct="${topPct}%"
      data-default-spot-sub="${escapeHtml(topSub)}"
    >
      <div class="studio-donut__hero">
        <div class="studio-donut__ring">
          <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${escapeHtml(defaultCenterSub)}">
            <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--surface-alt)" stroke-width="${stroke}" />
            ${slices}
          </svg>
          <div class="studio-donut__center">
            <em>${escapeHtml(defaultCenterKicker)}</em>
            <strong>${escapeHtml(defaultCenterMain)}</strong>
            <span>${escapeHtml(defaultCenterSub)}</span>
          </div>
        </div>

        <div class="studio-donut__spot" style="--spot-color:${escapeHtml(topItem.color)};">
          <span class="studio-donut__spot-kicker"><i data-spot-dot style="background:${escapeHtml(topItem.color)};"></i><em data-spot-kicker>DOMINAN</em></span>
          <strong class="studio-donut__spot-label" data-spot-label>${escapeHtml(topItem.label)}</strong>
          <div class="studio-donut__spot-num">
            <strong data-spot-val>${escapeHtml(fmtFull(topVal))}</strong>
            <span data-spot-pct>${topPct}%</span>
          </div>
          <small class="studio-donut__spot-sub" data-spot-sub>${escapeHtml(topSub)}</small>
        </div>
      </div>

      <div class="studio-donut__legend">${legendRows}</div>
    </div>
  `;
}

/**
 * Bind interactive highlight + live spotlight readout on any container rendered by renderDonutBreakdown.
 */
export function bindInteractiveDonut(container: HTMLElement | null): void {
  if (!container) return;
  const root = container.querySelector<HTMLElement>('.studio-donut');
  if (!root) return;
  const spotKicker = root.querySelector<HTMLElement>('[data-spot-kicker]');
  const spotDot = root.querySelector<HTMLElement>('[data-spot-dot]');
  const spotLabel = root.querySelector<HTMLElement>('[data-spot-label]');
  const spotVal = root.querySelector<HTMLElement>('[data-spot-val]');
  const spotPct = root.querySelector<HTMLElement>('[data-spot-pct]');
  const spotSub = root.querySelector<HTMLElement>('[data-spot-sub]');
  const rows = root.querySelectorAll<HTMLElement>('.studio-donut__row');
  const slices = root.querySelectorAll<SVGElement>('.studio-donut__slice');

  const reset = () => {
    root.classList.remove('has-active');
    rows.forEach((r) => r.classList.remove('is-active'));
    slices.forEach((s) => s.classList.remove('is-active'));
    if (spotKicker) spotKicker.textContent = root.dataset.defaultSpotKicker || 'DOMINAN';
    if (spotDot) spotDot.style.background = root.dataset.defaultSpotColor || 'var(--accent)';
    if (spotLabel) spotLabel.textContent = root.dataset.defaultSpotLabel || '';
    if (spotVal) spotVal.textContent = root.dataset.defaultSpotVal || '';
    if (spotPct) spotPct.textContent = root.dataset.defaultSpotPct || '';
    if (spotSub) spotSub.textContent = root.dataset.defaultSpotSub || '';
  };

  const activate = (idx: string) => {
    const row = Array.from(rows).find((r) => r.dataset.donutIdx === idx);
    if (!row) return;
    root.classList.add('has-active');
    rows.forEach((r) => r.classList.toggle('is-active', r.dataset.donutIdx === idx));
    slices.forEach((s) => s.classList.toggle('is-active', s.dataset.donutIdx === idx));
    if (spotKicker) spotKicker.textContent = 'KANAL DIPILIH';
    if (spotDot) spotDot.style.background = row.dataset.donutColor || 'var(--accent)';
    if (spotLabel) spotLabel.textContent = row.dataset.donutLabel || '';
    if (spotVal) spotVal.textContent = row.dataset.donutFull || '';
    if (spotPct) spotPct.textContent = row.dataset.donutPct || '';
    if (spotSub) spotSub.textContent = row.dataset.donutSub || '';
  };

  rows.forEach((r) => {
    r.addEventListener('pointerenter', () => activate(r.dataset.donutIdx || ''));
    r.addEventListener('focus', () => activate(r.dataset.donutIdx || ''));
    r.addEventListener('click', () => activate(r.dataset.donutIdx || ''));
  });
  slices.forEach((s) => {
    s.addEventListener('pointerenter', () => activate(s.dataset.donutIdx || ''));
    s.addEventListener('click', () => activate(s.dataset.donutIdx || ''));
  });
  root.addEventListener('pointerleave', reset);
  root.addEventListener('focusout', (e) => {
    if (!root.contains(e.relatedTarget as Node | null)) reset();
  });
}

/**
 * Render a single crisp segmented bar + flat hairline-divided summary strip for Checkout Status.
 */
export function renderSegmentedStatusBar(
  items: SegmentedStatusItem[],
  options: { emptyText?: string } = {}
): string {
  const valid = Array.isArray(items) ? items.filter((x) => Math.max(0, Number(x.value || 0)) > 0) : [];
  const total = valid.reduce((s, x) => s + Math.max(0, Number(x.value || 0)), 0);
  if (valid.length === 0 || total === 0) {
    return renderEmptyState({
      icon: 'barsEmpty',
      title: translate('common.chartStatusEmptyTitle'),
      description: options.emptyText || translate('common.chartStatusEmptyDesc'),
      density: 'compact',
    });
  }

  const barSegments = valid
    .map((x) => {
      const pct = ((x.value / total) * 100).toFixed(2);
      return `<i style="width:${pct}%;background:${x.color};" title="${escapeHtml(`${x.label}: ${x.value} (${Math.round((x.value / total) * 100)}%)`)}"></i>`;
    })
    .join('');

  const legendGrid = valid
    .map((x) => {
      const pct = Math.round((x.value / total) * 100);
      return `
        <div class="studio-seg-stat">
          <span class="studio-seg-stat__label">
            <i style="background:${x.color};"></i>
            ${escapeHtml(x.label)}
          </span>
          <div class="studio-seg-stat__meta">
            <strong>${x.value}</strong>
            <span>${pct}%</span>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="space-y-3.5">
      <div class="studio-stacked-bar studio-stacked-bar--seg">${barSegments}</div>
      <div class="studio-seg-grid" data-count="${valid.length}">${legendGrid}</div>
    </div>
  `;
}

export interface HorizontalBarItem {
  label: string;
  value: number;
  sublabel?: string;
  color?: string;
}

/**
 * Render clean horizontal ranked breakdown bars.
 */
export function renderHorizontalBreakdown(
  items: HorizontalBarItem[],
  options: { emptyText?: string; valueFormat?: 'currency' | 'count'; showPct?: boolean } = {}
): string {
  if (!Array.isArray(items) || items.length === 0) {
    return renderEmptyState({
      icon: 'barChartOff',
      title: translate('common.chartRankEmptyTitle'),
      description: options.emptyText || translate('common.chartRankEmptyDesc'),
      density: 'compact',
    });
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
  eventId?: number;
  name: string;
  status?: string;
  posterUrl?: string;
  net: number;
  fee: number;
  discount: number;
  sold?: number;
  capacity?: number;
  isSelected?: boolean;
}

const SHARE_PALETTE = ['#d14d91', '#7c3aed', '#0891b2', '#059669', '#d97706', '#ec4899', '#6366f1', '#14b8a6'];

/**
 * Clean, hairline concert revenue leaderboard featuring:
 * - Single-line aggregate financial summary (no duplicate Total Net box)
 * - 100% proportional portfolio share ribbon color-matched 1:1 with each row bar
 * - Flat hairline-divided rows (no nested box clutter, no broken stacked pill gaps)
 * - Keyboard/pointer synced hover highlight & anchored breakdown popover
 */
export function renderEventRevenueComparison(
  items: EventCompareBarItem[],
  emptyText?: string
): string {
  const active = [...items]
    .filter((x) => x.net > 0 || x.fee > 0 || x.discount > 0)
    .sort((a, b) => b.net - a.net || (b.fee + b.discount) - (a.fee + a.discount));
  const inactiveCount = Math.max(0, items.length - active.length);

  if (active.length === 0) {
    return renderEmptyState({
      icon: 'trophyStage',
      title: translate('common.chartCompareEmptyTitle'),
      description: emptyText || translate('common.chartCompareEmptyDesc'),
      density: 'compact',
    });
  }

  const rawTotalNet = active.reduce((s, x) => s + Math.max(0, x.net), 0);
  const totalNet = Math.max(1, rawTotalNet);
  const totalDisc = active.reduce((s, x) => s + Math.max(0, x.discount), 0);
  const totalFee = active.reduce((s, x) => s + Math.max(0, x.fee), 0);
  const totalGross = rawTotalNet + totalDisc;
  const maxNet = Math.max(1, ...active.map((x) => Math.max(0, x.net)));

  const topActive = active.slice(0, 8);
  const extraActiveCount = Math.max(0, active.length - topActive.length);
  const ribbonTotal = Math.max(1, topActive.reduce((s, x) => s + Math.max(0, x.net), 0));
  const ribbonSegs = topActive
    .map((ev, idx) => {
      const pct = (Math.max(0, ev.net) / ribbonTotal) * 100;
      const shareStr = pct.toFixed(1).replace('.', ',');
      const color = SHARE_PALETTE[idx % SHARE_PALETTE.length];
      return `<button
        type="button"
        class="ev-cmp-ribbon__seg"
        data-ribbon-idx="${idx}"
        ${ev.eventId ? `data-cmp-ev="${ev.eventId}"` : ''}
        style="width:${pct.toFixed(2)}%;background:${color};"
        aria-label="${escapeHtml(`${ev.name} — ${shareStr}%`)}"
        title="${escapeHtml(`#${idx + 1} ${ev.name}: ${formatRupiah(ev.net)} (${shareStr}%)`)}"
      ></button>`;
    })
    .join('');

  const footerParts: string[] = [];
  if (extraActiveCount > 0) footerParts.push(`+${extraActiveCount} konser aktif lainnya`);
  if (inactiveCount > 0) {
    footerParts.push(`+${inactiveCount} konser belum mencatat transaksi lunas (Draft, Menunggu Review, Ditolak, atau Dibatalkan)`);
  }

  return `
    <div class="ev-cmp-wrap" data-ev-cmp-root>
      <div class="ev-cmp-meta-strip">
        <div class="ev-cmp-meta-item">
          <span>Gross Tiket</span>
          <strong>${escapeHtml(formatRupiah(totalGross))}</strong>
        </div>
        <div class="ev-cmp-meta-item">
          <span>Diskon Voucher</span>
          <strong class="${totalDisc > 0 ? 'is-disc' : 'is-zero'}">${totalDisc > 0 ? `−${escapeHtml(formatRupiah(totalDisc))}` : 'Rp 0'}</strong>
        </div>
        <div class="ev-cmp-meta-item">
          <span>Fee (Pembeli)</span>
          <strong class="${totalFee > 0 ? 'is-fee' : 'is-zero'}">${totalFee > 0 ? `+${escapeHtml(formatRupiah(totalFee))}` : 'Rp 0'}</strong>
        </div>
      </div>

      <div class="ev-cmp-ribbon-box">
        <div class="ev-cmp-ribbon-head">
          <span>Distribusi porsi net · ${active.length} konser</span>
          <span class="ev-cmp-ribbon-hint" data-ribbon-readout>Hover segmen atau baris untuk rincian</span>
        </div>
        <div class="ev-cmp-ribbon" role="group" aria-label="Distribusi porsi omzet bersih per konser">${ribbonSegs}</div>
      </div>

      <div class="ev-cmp-stage">
        <div class="ev-cmp-popover" data-ev-cmp-tip hidden></div>
        <div class="ev-cmp-cols-head" aria-hidden="true">
          <span>Konser</span>
          <span>Kontribusi Net</span>
          <span class="is-right">Net Promotor</span>
          <span class="is-right">Porsi</span>
        </div>
        <div class="ev-cmp-list">
          ${topActive
            .map((ev, idx) => {
              const netVal = Math.max(0, ev.net);
              const discVal = Math.max(0, ev.discount);
              const feeVal = Math.max(0, ev.fee);
              const grossVal = netVal + discVal;
              const sold = Math.max(0, Number(ev.sold || 0));
              const cap = Math.max(0, Number(ev.capacity || 0));
              const occPct = cap > 0 ? Math.min(100, Math.round((sold / cap) * 100)) : 0;
              const avgPerTicket = sold > 0 ? Math.round(netVal / sold) : 0;

              const barW = netVal > 0 ? Math.max(1.5, (netVal / maxNet) * 100) : 0;
              const shareNum = (netVal / totalNet) * 100;
              const sharePct = shareNum.toFixed(1).replace('.', ',');
              const seriesColor = SHARE_PALETTE[idx % SHARE_PALETTE.length];

              const initials = String(ev.name || 'EV')
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0] || '')
                .join('')
                .toUpperCase();
              const posterHtml = ev.posterUrl
                ? `<img src="${escapeHtml(ev.posterUrl)}" alt="${escapeHtml(ev.name)}" loading="lazy" onerror="this.remove()" />`
                : '';

              const isTop = idx === 0;
              const clickableAttr = ev.eventId
                ? `data-cmp-ev="${ev.eventId}" role="button" tabindex="0" aria-pressed="${ev.isSelected ? 'true' : 'false'}"`
                : '';
              const cls = `ev-cmp-row${ev.eventId ? ' is-clickable' : ''}${ev.isSelected ? ' is-selected' : ''}`;
              const quotaText = cap > 0 ? `${sold}/${cap} terjual (${occPct}%)` : sold > 0 ? `${sold} terjual` : '';
              const subMetaParts = [
                grossVal > 0 ? `Gross ${formatRupiah(grossVal)}` : '',
                discVal > 0 ? `Disk −${formatRupiah(discVal)}` : '',
                feeVal > 0 ? `Fee +${formatRupiah(feeVal)}` : '',
              ].filter(Boolean);

              return `
                <div
                  class="${cls}"
                  data-row-idx="${idx}"
                  style="--series-color:${seriesColor};"
                  data-tip-name="${escapeHtml(ev.name)}"
                  data-tip-rank="#${idx + 1}"
                  data-tip-color="${seriesColor}"
                  data-tip-gross="${escapeHtml(formatRupiah(grossVal))}"
                  data-tip-disc="${escapeHtml(discVal > 0 ? `−${formatRupiah(discVal)}` : 'Rp 0')}"
                  data-tip-net="${escapeHtml(formatRupiah(netVal))}"
                  data-tip-fee="${escapeHtml(feeVal > 0 ? `+${formatRupiah(feeVal)}` : 'Rp 0')}"
                  data-tip-avg="${escapeHtml(avgPerTicket > 0 ? formatRupiah(avgPerTicket) : '—')}"
                  data-tip-quota="${escapeHtml(quotaText || '—')}"
                  data-tip-share="${sharePct}%"
                  ${clickableAttr}
                >
                  <div class="ev-cmp-label">
                    <span class="ev-cmp-rank${isTop ? ' is-top' : ''}">${idx + 1}</span>
                    <div class="ev-cmp-poster">
                      <span>${escapeHtml(initials)}</span>
                      ${posterHtml}
                    </div>
                    <div class="ev-cmp-name-box">
                      <strong title="${escapeHtml(ev.name)}">${escapeHtml(ev.name)}</strong>
                      <small>${escapeHtml([ev.status || '', quotaText].filter(Boolean).join(' · '))}</small>
                    </div>
                  </div>

                  <div class="ev-cmp-bar-col">
                    <div class="ev-cmp-track" style="--bar-delay:${idx * 45}ms;">
                      ${barW > 0 ? `<i class="ev-cmp-seg" style="width:${barW.toFixed(2)}%;background:${seriesColor};"></i>` : ''}
                    </div>
                    ${subMetaParts.length > 0 ? `<div class="ev-cmp-bar-meta">${escapeHtml(subMetaParts.join(' · '))}</div>` : ''}
                  </div>

                  <div class="ev-cmp-val">
                    <strong>${escapeHtml(formatRupiah(netVal))}</strong>
                  </div>

                  <div class="ev-cmp-share">
                    <i style="background:${seriesColor};" aria-hidden="true"></i>
                    <span>${sharePct}%</span>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      ${
        footerParts.length > 0
          ? `<div class="ev-cmp-foot">
              <span>${escapeHtml(footerParts.join(' · '))}.</span>
              <button type="button" class="ev-cmp-foot-btn" data-show-all-recon>Lihat semua di rekonsiliasi ↓</button>
            </div>`
          : ''
      }
    </div>
  `;
}

/**
 * Bind synced hover/focus highlight between portfolio share ribbon and leaderboard rows,
 * plus crisp floating financial breakdown popover (zero dependencies).
 */
export function bindInteractiveEventComparison(container: HTMLElement | null): void {
  if (!container) return;
  const root = container.querySelector<HTMLElement>('[data-ev-cmp-root]');
  if (!root) return;

  const readout = root.querySelector<HTMLElement>('[data-ribbon-readout]');
  const defaultReadout = readout?.textContent || '';
  const popover = root.querySelector<HTMLElement>('[data-ev-cmp-tip]');
  const rows = Array.from(root.querySelectorAll<HTMLElement>('[data-row-idx]'));
  const segs = Array.from(root.querySelectorAll<HTMLElement>('[data-ribbon-idx]'));

  const reset = () => {
    root.classList.remove('has-focus');
    rows.forEach((r) => r.classList.remove('is-hovered'));
    segs.forEach((s) => s.classList.remove('is-hovered'));
    if (readout) {
      readout.textContent = defaultReadout;
      readout.classList.remove('is-active');
    }
    if (popover) popover.hidden = true;
  };

  const activate = (idx: string, showPopover: boolean) => {
    const row = rows.find((r) => r.dataset.rowIdx === idx);
    if (!row) return;
    root.classList.add('has-focus');
    rows.forEach((r) => r.classList.toggle('is-hovered', r.dataset.rowIdx === idx));
    segs.forEach((s) => s.classList.toggle('is-hovered', s.dataset.ribbonIdx === idx));
    if (readout) {
      readout.textContent = `${row.dataset.tipRank || ''} ${row.dataset.tipName || ''} · ${row.dataset.tipShare || ''} (${row.dataset.tipNet || ''})`;
      readout.classList.add('is-active');
    }
    if (popover && showPopover) {
      const swatch = row.dataset.tipColor || '#d14d91';
      popover.innerHTML = `
        <div class="ev-cmp-pop__head">
          <strong><i style="background:${escapeHtml(swatch)};"></i>${escapeHtml(row.dataset.tipRank || '')} ${escapeHtml(row.dataset.tipName || '')}</strong>
          <span>${escapeHtml(row.dataset.tipShare || '')} porsi</span>
        </div>
        <div class="ev-cmp-pop__grid">
          <div><span>Gross Tiket</span><strong>${escapeHtml(row.dataset.tipGross || '—')}</strong></div>
          <div><span>Diskon Voucher</span><strong class="is-disc">${escapeHtml(row.dataset.tipDisc || 'Rp 0')}</strong></div>
          <div><span>Net Promotor</span><strong class="is-net">${escapeHtml(row.dataset.tipNet || '—')}</strong></div>
          <div><span>Fee (Pembeli)</span><strong class="is-fee">${escapeHtml(row.dataset.tipFee || 'Rp 0')}</strong></div>
          <div><span>Tiket Terjual</span><strong>${escapeHtml(row.dataset.tipQuota || '—')}</strong></div>
          <div><span>Rata-rata / Tiket</span><strong>${escapeHtml(row.dataset.tipAvg || '—')}</strong></div>
        </div>
      `;
      popover.hidden = false;
      const stageRect = popover.parentElement?.getBoundingClientRect();
      const rowRect = row.getBoundingClientRect();
      if (stageRect) {
        const popH = popover.offsetHeight || 116;
        const relTop = rowRect.top - stageRect.top;
        const preferAbove = relTop > popH + 10;
        popover.style.top = preferAbove ? `${relTop - popH - 6}px` : `${relTop + rowRect.height + 6}px`;
      }
    } else if (popover) {
      popover.hidden = true;
    }
  };

  rows.forEach((r) => {
    const idx = r.dataset.rowIdx || '';
    r.addEventListener('pointerenter', () => activate(idx, true));
    r.addEventListener('focus', () => activate(idx, true));
  });
  segs.forEach((s) => {
    const idx = s.dataset.ribbonIdx || '';
    s.addEventListener('pointerenter', () => activate(idx, false));
    s.addEventListener('focus', () => activate(idx, false));
  });
  root.addEventListener('pointerleave', reset);
  root.addEventListener('focusout', (e) => {
    if (!root.contains(e.relatedTarget as Node | null)) reset();
  });
}
