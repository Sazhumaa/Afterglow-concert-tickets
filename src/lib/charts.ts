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
  heightClass?: string;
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
  const safeMax = Math.max(rawMax, mode === 'count' ? 4 : 100_000);
  const roughStep = safeMax / intervals;
  const pow = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const fraction = roughStep / pow;
  let niceFraction = 1;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 2.5) niceFraction = 2.5;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;
  let step = niceFraction * pow;
  if (mode === 'count') step = Math.max(1, Math.ceil(step));
  const niceMax = Math.ceil(safeMax / step) * step;
  const ticks: number[] = [];
  for (let i = 0; i <= intervals; i++) {
    ticks.push(Math.round((niceMax / intervals) * i));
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

function buildSmoothLinePath(points: Array<{ x: number; y: number }>): string {
  if (points.length < 2) return '';
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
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
    return `<p class="text-xs font-medium text-neutral-500 dark:text-muted-gray py-8 text-center">${escapeHtml(
      options.emptyText || translate('common.chartEmpty')
    )}</p>`;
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
  const width = 760;
  const height = 264;
  const padTop = 30;
  const padBottom = 34;
  const padLeft = 56;
  const padRight = 24;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / bars.length;
  const hasSecondary = Boolean(options.secondaryLabel);
  const primaryBarW = hasSecondary
    ? Math.max(10, Math.min(26, slotW * 0.44))
    : Math.max(12, Math.min(38, slotW * 0.54));
  const secondaryBarW = hasSecondary ? Math.max(6, Math.min(13, slotW * 0.22)) : 0;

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
        <text x="${padLeft - 10}" y="${(Number(y) + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" font-family="'JetBrains Mono', ui-monospace, monospace" fill="currentColor" class="text-neutral-500 dark:text-muted-gray">${escapeHtml(tickLabel)}</text>
      `;
    })
    .join('');

  // Average reference line
  let avgLine = '';
  if (!allZero && avgVal > 0 && !hasSecondary) {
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
      const pX = hasSecondary ? centerX - (primaryBarW + secondaryBarW + 3) / 2 : centerX - primaryBarW / 2;
      const isPeak = !allZero && primaryVal > 0 && idx === peakIdx;

      trendPoints.push({ x: centerX, y: pY });

      const formattedPrimary = mode === 'count' ? `${primaryVal} ${translate('common.chartOrdersUnit')}` : formatRupiah(primaryVal);
      const tooltip = `${b.label} • ${options.primaryLabel}: ${formattedPrimary}${
        hasSecondary ? ` • ${options.secondaryLabel}: ${formatRupiah(secondaryVal)}` : ''
      }${mode === 'currency' ? ` • ${count} ${translate('common.chartOrdersUnit')}` : ''}`;

      const fillRef = primaryVal > 0 ? `url(#${isPeak ? peakGradId : gradId})` : 'currentColor';
      const fillClass = primaryVal > 0 ? '' : 'text-neutral-200 dark:text-white/10';
      const barPath = buildTopRoundedBarPath(pX, pY, primaryBarW, pHeight, 6);
      const primaryEl = `<path class="studio-chart-bar ${fillClass}" d="${barPath}" fill="${fillRef}"><title>${escapeHtml(tooltip)}</title></path>`;

      let peakCallout = '';
      if (isPeak && !hasSecondary) {
        const label = formatCompactAxis(primaryVal, mode);
        peakCallout = `
          <text x="${centerX.toFixed(1)}" y="${Math.max(12, pY - 8).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="'JetBrains Mono', ui-monospace, monospace" fill="${primaryHex}">${escapeHtml(label)}</text>
        `;
      }

      let secondaryEl = '';
      if (hasSecondary) {
        const sHeight = allZero ? 3 : Math.max(secondaryVal > 0 ? 6 : 2, (secondaryVal / axisMax) * plotH);
        const sY = padTop + plotH - sHeight;
        const sX = pX + primaryBarW + 3;
        const secPath = buildTopRoundedBarPath(sX, sY, secondaryBarW, sHeight, 4);
        secondaryEl = `<path d="${secPath}" fill="#10B981" fill-opacity="${secondaryVal > 0 ? '0.92' : '0.2'}"><title>${escapeHtml(tooltip)}</title></path>`;
      }

      const showLabel = idx % interval === 0 || (idx === bars.length - 1 && idx % interval >= interval / 2);
      const labelEl = showLabel
        ? `<text x="${centerX.toFixed(1)}" y="${(height - 10).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="${isPeak ? '700' : '500'}" font-family="'Plus Jakarta Sans', system-ui, sans-serif" fill="currentColor" class="${isPeak ? 'text-neutral-900 dark:text-soft-white' : 'text-neutral-500 dark:text-muted-gray'}">${escapeHtml(b.label)}</text>`
        : '';

      return `<g class="studio-chart-col" data-chart-tip="${escapeHtml(tooltip)}" data-bar-x="${((centerX / width) * 100).toFixed(2)}">
        <rect class="studio-chart-hoverband" x="${(centerX - slotW / 2 + 2).toFixed(1)}" y="${padTop}" width="${Math.max(4, slotW - 4).toFixed(1)}" height="${plotH}" rx="8"></rect>
        ${primaryEl}${secondaryEl}${peakCallout}${labelEl}
      </g>`;
    })
    .join('');

  // Optional subtle smooth curve over single-series bars for visual rhythm
  const showTrend = !allZero && !hasSecondary && options.showTrendLine !== false && trendPoints.length >= 3;
  const trendEl = showTrend
    ? `<path d="${buildSmoothLinePath(trendPoints)}" fill="none" stroke="${primaryLightHex}" stroke-width="2" stroke-opacity="0.48" stroke-linecap="round" pointer-events="none" />
       ${trendPoints
         .map((pt, i) => {
           const active = Number(bars[i]?.primary || 0) > 0;
           if (!active) return '';
           const isPeak = i === peakIdx;
           return isPeak
             ? `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="4.5" fill="#fff" stroke="${primaryHex}" stroke-width="2.5" pointer-events="none" />`
             : `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="2.2" fill="${primaryLightHex}" fill-opacity="0.8" pointer-events="none" />`;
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
            : !allZero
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
    ? `<p class="text-xs text-neutral-500 dark:text-muted-gray text-center mt-2">${escapeHtml(options.emptyText || translate('common.chartEmpty'))}</p>`
    : '';

  return `
    ${legend}
    <div class="studio-chart-host">
      <div class="studio-chart-tooltip" data-floating-tip hidden></div>
      <svg viewBox="0 0 ${width} ${height}" class="w-full min-w-[460px] ${options.heightClass || 'h-[248px]'} overflow-visible" role="img" aria-label="${escapeHtml(options.primaryLabel)}">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${primaryHex}" stop-opacity="0.92" />
            <stop offset="100%" stop-color="${primaryHex}" stop-opacity="0.34" />
          </linearGradient>
          <linearGradient id="${peakGradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${primaryLightHex}" stop-opacity="1" />
            <stop offset="100%" stop-color="${primaryDeepHex}" stop-opacity="0.72" />
          </linearGradient>
        </defs>
        ${gridLines}
        ${avgLine}
        ${barEls}
        ${trendEl}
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

/**
 * Render an interactive SVG Donut chart paired with a clean ranked legend (zero external deps).
 */
export function renderDonutBreakdown(
  items: DonutItem[],
  options: { emptyText?: string; valueFormat?: 'currency' | 'count'; centerLabel?: string } = {}
): string {
  const valid = Array.isArray(items) ? items.filter((x) => Math.max(0, Number(x.value || 0)) > 0) : [];
  if (valid.length === 0) {
    return `<p class="text-xs py-6 text-center" style="color:var(--subtle);">${escapeHtml(options.emptyText || translate('common.chartEmpty'))}</p>`;
  }

  const mode = options.valueFormat || 'currency';
  const total = valid.reduce((s, x) => s + Math.max(0, Number(x.value || 0)), 0);
  const fmtCompact = (v: number) => (mode === 'count' ? String(Math.round(v)) : formatCompactAxis(v, 'currency'));
  const fmtFull = (v: number) => (mode === 'count' ? `${v}` : formatRupiah(v));

  const size = 156;
  const stroke = 20;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gap = valid.length > 1 ? 3 : 0;

  let offset = 0;
  const slices = valid
    .map((item, idx) => {
      const val = Math.max(0, Number(item.value || 0));
      const frac = val / total;
      const segLen = Math.max(2, frac * c - gap);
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
        stroke-dashoffset="${(-offset).toFixed(2)}"
        stroke-linecap="butt"
        transform="rotate(-90 ${size / 2} ${size / 2})"
      ><title>${escapeHtml(`${item.label}: ${fmtFull(val)} (${pct}%)`)}</title></circle>`;
      offset += frac * c;
      return el;
    })
    .join('');

  const defaultCenterMain = fmtCompact(total);
  const defaultCenterSub = options.centerLabel || `${valid.length} kanal`;

  const legendRows = valid
    .map((item, idx) => {
      const val = Math.max(0, Number(item.value || 0));
      const pct = Math.round((val / total) * 100);
      return `
        <button
          type="button"
          class="studio-donut__row"
          data-donut-idx="${idx}"
          data-donut-label="${escapeHtml(item.label)}"
          data-donut-value="${escapeHtml(fmtCompact(val))}"
          data-donut-meta="${escapeHtml(`${pct}%`)}"
        >
          <span class="studio-donut__dot" style="background:${item.color};"></span>
          <span class="studio-donut__name">
            <strong>${escapeHtml(item.label)}</strong>
            ${item.sublabel ? `<small>${escapeHtml(item.sublabel)}</small>` : ''}
          </span>
          <span class="studio-donut__val">
            <strong>${escapeHtml(fmtFull(val))}</strong>
            <small>${pct}%</small>
          </span>
        </button>
      `;
    })
    .join('');

  return `
    <div class="studio-donut" data-default-main="${escapeHtml(defaultCenterMain)}" data-default-sub="${escapeHtml(defaultCenterSub)}">
      <div class="studio-donut__ring">
        <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${escapeHtml(defaultCenterSub)}">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--rule)" stroke-width="${stroke}" stroke-opacity="0.5" />
          ${slices}
        </svg>
        <div class="studio-donut__center">
          <strong data-donut-main>${escapeHtml(defaultCenterMain)}</strong>
          <span data-donut-sub>${escapeHtml(defaultCenterSub)}</span>
        </div>
      </div>
      <div class="studio-donut__legend">${legendRows}</div>
    </div>
  `;
}

/**
 * Bind interactive highlight + center readout updates on any container rendered by renderDonutBreakdown.
 */
export function bindInteractiveDonut(container: HTMLElement | null): void {
  if (!container) return;
  const root = container.querySelector<HTMLElement>('.studio-donut');
  if (!root) return;
  const mainEl = root.querySelector<HTMLElement>('[data-donut-main]');
  const subEl = root.querySelector<HTMLElement>('[data-donut-sub]');
  const rows = root.querySelectorAll<HTMLElement>('.studio-donut__row');
  const slices = root.querySelectorAll<SVGElement>('.studio-donut__slice');
  const defMain = root.dataset.defaultMain || '';
  const defSub = root.dataset.defaultSub || '';

  const reset = () => {
    root.classList.remove('has-active');
    rows.forEach((r) => r.classList.remove('is-active'));
    slices.forEach((s) => s.classList.remove('is-active'));
    if (mainEl) mainEl.textContent = defMain;
    if (subEl) subEl.textContent = defSub;
  };

  const activate = (idx: string) => {
    const row = Array.from(rows).find((r) => r.dataset.donutIdx === idx);
    if (!row) return;
    root.classList.add('has-active');
    rows.forEach((r) => r.classList.toggle('is-active', r.dataset.donutIdx === idx));
    slices.forEach((s) => s.classList.toggle('is-active', s.dataset.donutIdx === idx));
    if (mainEl) mainEl.textContent = row.dataset.donutValue || defMain;
    if (subEl) subEl.textContent = `${row.dataset.donutLabel || ''} · ${row.dataset.donutMeta || ''}`.trim();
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
}

/**
 * Render a single proportional stacked distribution bar + compact 2x2 legend grid for Checkout Status.
 */
export function renderSegmentedStatusBar(
  items: SegmentedStatusItem[],
  options: { emptyText?: string } = {}
): string {
  const valid = Array.isArray(items) ? items.filter((x) => Math.max(0, Number(x.value || 0)) > 0) : [];
  const total = valid.reduce((s, x) => s + Math.max(0, Number(x.value || 0)), 0);
  if (valid.length === 0 || total === 0) {
    return `<p class="text-xs py-4" style="color:var(--subtle);">${escapeHtml(options.emptyText || translate('common.chartEmpty'))}</p>`;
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
          <span class="studio-seg-stat__val"><strong>${x.value}</strong> · ${pct}%</span>
        </div>
      `;
    })
    .join('');

  return `
    <div class="space-y-3">
      <div class="studio-stacked-bar studio-stacked-bar--seg" style="height:12px;">${barSegments}</div>
      <div class="studio-seg-grid">${legendGrid}</div>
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
