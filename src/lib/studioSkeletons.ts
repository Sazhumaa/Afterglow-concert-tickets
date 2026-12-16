/**
 * Shape-matched shimmer skeleton HTML builders for all AFTERGLOW Promotor Studio pages.
 * Used in both SSR Astro templates (frame-0 zero-CLS) and client refresh/filter loads.
 */

export function buildKpiSkeletons(count = 4, options: { highlightIndex?: number; compact?: boolean } = {}): string {
  const { highlightIndex = -1, compact = false } = options;
  return Array.from({ length: count })
    .map((_, idx) => {
      const isHero = idx === highlightIndex;
      return `
        <div class="studio-stat-de${compact ? ' is-compact' : ''}${isHero ? ' is-hero' : ''}" aria-hidden="true">
          <div class="studio-stat-de__top">
            <span class="studio-skeleton" style="width:${compact ? '38px' : '44px'};height:17px;border-radius:5px;flex-shrink:0;"></span>
            <span class="studio-skeleton sk-line" style="width:${compact ? '52%' : '48%'};height:10px;"></span>
          </div>
          <span class="studio-skeleton sk-line" style="width:${compact ? '80%' : '72%'};height:${compact ? '19px' : '24px'};"></span>
          <div class="studio-stat-de__foot">
            <span class="studio-skeleton sk-line" style="width:58%;height:9px;"></span>
            <span class="studio-skeleton sk-line" style="width:30px;height:10px;"></span>
          </div>
        </div>
      `;
    })
    .join('');
}

export function buildInlineTextSkeleton(width = '140px', height = '22px'): string {
  return `<span class="studio-skeleton inline-block align-middle" style="width:${width};height:${height};border-radius:6px;" aria-hidden="true"></span>`;
}

export function buildTrendSummarySkeleton(): string {
  return `
    <div class="flex flex-wrap items-baseline gap-2.5" aria-hidden="true">
      <span class="studio-skeleton sk-line" style="width:152px;height:26px;"></span>
      <span class="studio-skeleton sk-line" style="width:128px;height:12px;"></span>
    </div>
  `;
}

export function buildBarChartSkeleton(barsCount = 12, heightPx = 220): string {
  const heights = [34, 62, 42, 86, 54, 70, 30, 96, 60, 48, 76, 58, 40, 82];
  const bars = Array.from({ length: barsCount })
    .map((_, i) => `<div class="sk-chart-bar studio-skeleton" style="height:${heights[i % heights.length]}%;"></div>`)
    .join('');
  return `
    <div class="sk-chart-wrap" aria-hidden="true">
      <div class="flex items-center justify-between gap-2 mb-3">
        <div class="flex items-center gap-3">
          <span class="studio-skeleton sk-line" style="width:92px;height:11px;"></span>
          <span class="studio-skeleton sk-line" style="width:110px;height:11px;"></span>
        </div>
        <span class="studio-skeleton sk-line" style="width:76px;height:11px;"></span>
      </div>
      <div class="sk-chart-body" style="height:${heightPx}px;">
        <div class="sk-chart-yaxis">
          <span class="studio-skeleton sk-line" style="width:36px;height:9px;"></span>
          <span class="studio-skeleton sk-line" style="width:30px;height:9px;"></span>
          <span class="studio-skeleton sk-line" style="width:34px;height:9px;"></span>
          <span class="studio-skeleton sk-line" style="width:24px;height:9px;"></span>
        </div>
        <div class="sk-chart-plot">${bars}</div>
      </div>
      <div class="flex justify-between gap-2 pl-12 mt-2.5">
        <span class="studio-skeleton sk-line" style="width:38px;height:9px;"></span>
        <span class="studio-skeleton sk-line" style="width:38px;height:9px;"></span>
        <span class="studio-skeleton sk-line" style="width:38px;height:9px;"></span>
        <span class="studio-skeleton sk-line" style="width:38px;height:9px;"></span>
      </div>
    </div>
  `;
}

export function buildInsightsStripSkeleton(): string {
  return Array.from({ length: 4 })
    .map(
      () => `
      <div class="sales-insight-item" aria-hidden="true">
        <span class="studio-skeleton sk-line" style="width:62%;height:10px;"></span>
        <span class="studio-skeleton sk-line" style="width:82%;height:15px;margin-top:4px;"></span>
        <span class="studio-skeleton sk-line" style="width:52%;height:9px;margin-top:3px;"></span>
      </div>
    `
    )
    .join('');
}

export function buildDonutSkeleton(rows = 5): string {
  const legendRows = Array.from({ length: rows })
    .map(
      () => `
      <div class="sk-donut-row" aria-hidden="true">
        <span class="studio-skeleton" style="width:8px;height:8px;border-radius:999px;"></span>
        <span class="studio-skeleton sk-line" style="width:58%;height:11px;"></span>
        <span class="studio-skeleton sk-line" style="width:38px;height:10px;"></span>
        <span class="studio-skeleton sk-line" style="width:74px;height:11px;"></span>
        <span class="studio-skeleton sk-line ml-auto" style="width:24px;height:10px;"></span>
      </div>
    `
    )
    .join('');
  return `
    <div class="studio-donut" aria-hidden="true">
      <div class="studio-donut__hero">
        <div class="studio-donut__ring flex items-center justify-center">
          <div class="sk-donut-ring studio-skeleton"></div>
        </div>
        <div class="studio-donut__spot gap-1.5">
          <span class="studio-skeleton sk-line" style="width:64px;height:9px;"></span>
          <span class="studio-skeleton sk-line" style="width:54%;height:15px;"></span>
          <span class="studio-skeleton sk-line" style="width:76%;height:11px;"></span>
          <span class="studio-skeleton sk-line mt-1" style="width:86%;height:9px;"></span>
        </div>
      </div>
      <div class="studio-donut__legend">${legendRows}</div>
    </div>
  `;
}

export function buildFunnelSkeleton(): string {
  const stats = Array.from({ length: 3 })
    .map(
      () => `
      <div class="studio-seg-stat" aria-hidden="true">
        <span class="flex items-center gap-1.5">
          <span class="studio-skeleton" style="width:6px;height:6px;border-radius:999px;"></span>
          <span class="studio-skeleton sk-line" style="width:48px;height:10px;"></span>
        </span>
        <div class="flex items-baseline gap-2 mt-1">
          <span class="studio-skeleton sk-line" style="width:26px;height:16px;"></span>
          <span class="studio-skeleton sk-line" style="width:26px;height:10px;"></span>
        </div>
      </div>
    `
    )
    .join('');
  return `
    <div class="space-y-3.5" aria-hidden="true">
      <span class="studio-skeleton block" style="width:100%;height:8px;border-radius:999px;"></span>
      <div class="studio-seg-grid" data-count="3">${stats}</div>
    </div>
  `;
}

export function buildEventCompareSkeleton(rows = 4): string {
  const barWidths = ['86%', '52%', '34%', '26%', '14%'];
  return `
    <div class="ev-cmp-wrap" aria-hidden="true">
      <div class="ev-cmp-meta-strip">
        ${Array.from({ length: 3 })
          .map(
            () => `
          <div class="ev-cmp-meta-item">
            <span class="studio-skeleton sk-line" style="width:74px;height:10px;"></span>
            <span class="studio-skeleton sk-line" style="width:88px;height:12px;"></span>
          </div>
        `
          )
          .join('')}
      </div>
      <div class="ev-cmp-ribbon-box">
        <div class="flex justify-between gap-2">
          <span class="studio-skeleton sk-line" style="width:168px;height:10px;"></span>
          <span class="studio-skeleton sk-line" style="width:154px;height:10px;"></span>
        </div>
        <span class="studio-skeleton block" style="width:100%;height:8px;border-radius:999px;"></span>
      </div>
      <div class="ev-cmp-stage">
        <div class="ev-cmp-cols-head">
          <span class="studio-skeleton sk-line" style="width:52px;height:9px;"></span>
          <span class="studio-skeleton sk-line" style="width:88px;height:9px;"></span>
          <span class="studio-skeleton sk-line ml-auto" style="width:74px;height:9px;"></span>
          <span class="studio-skeleton sk-line ml-auto" style="width:36px;height:9px;"></span>
        </div>
        <div class="ev-cmp-list">
          ${Array.from({ length: rows })
            .map(
              (_, idx) => `
            <div class="ev-cmp-row">
              <div class="ev-cmp-label">
                <span class="studio-skeleton" style="width:16px;height:12px;border-radius:4px;flex-shrink:0;"></span>
                <span class="studio-skeleton" style="width:48px;height:32px;border-radius:6px;flex-shrink:0;"></span>
                <div class="ev-cmp-name-box flex-1 gap-1.5">
                  <span class="studio-skeleton sk-line" style="width:${idx === 0 ? '74%' : '64%'};height:12px;"></span>
                  <span class="studio-skeleton sk-line" style="width:50%;height:10px;"></span>
                </div>
              </div>
              <div class="ev-cmp-bar-col">
                <div class="ev-cmp-track">
                  <span class="studio-skeleton block" style="width:${barWidths[idx % barWidths.length]};height:100%;border-radius:999px;"></span>
                </div>
                <span class="studio-skeleton sk-line" style="width:180px;height:9px;"></span>
              </div>
              <div class="ev-cmp-val">
                <span class="studio-skeleton sk-line ml-auto" style="width:94px;height:13px;"></span>
              </div>
              <div class="ev-cmp-share">
                <span class="studio-skeleton" style="width:7px;height:7px;border-radius:999px;"></span>
                <span class="studio-skeleton sk-line" style="width:34px;height:11px;"></span>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;
}

function buildRowNumSkeletonCell(): string {
  return `<td class="studio-num-col"><span class="studio-skeleton mx-auto block" style="width:28px;height:22px;border-radius:6px;"></span></td>`;
}

export function buildReconTableRowsSkeleton(rows = 5): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <tr aria-hidden="true">
        ${buildRowNumSkeletonCell()}
        <td>
          <div class="flex items-center gap-2">
            <span class="studio-skeleton sk-line" style="width:155px;height:12px;"></span>
            <span class="studio-skeleton" style="width:52px;height:18px;border-radius:999px;"></span>
          </div>
        </td>
        <td class="studio-num">
          <span class="studio-skeleton sk-line ml-auto" style="width:54px;height:11px;"></span>
          <span class="studio-skeleton block ml-auto mt-1.5" style="width:76px;height:4px;border-radius:999px;"></span>
        </td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:76px;height:11px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:62px;height:11px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:68px;height:11px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:82px;height:12px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:74px;height:12px;"></span></td>
      </tr>
    `
    )
    .join('');
}

export function buildOrderRowsSkeleton(rows = 6): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <tr aria-hidden="true">
        ${buildRowNumSkeletonCell()}
        <td>
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:128px;height:12px;"></span>
            <span class="studio-skeleton sk-line" style="width:94px;height:10px;"></span>
          </div>
        </td>
        <td><span class="studio-skeleton sk-line" style="width:130px;height:11px;"></span></td>
        <td>
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:105px;height:11px;"></span>
            <span class="studio-skeleton sk-line" style="width:132px;height:10px;"></span>
          </div>
        </td>
        <td>
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:64px;height:11px;"></span>
            <span class="studio-skeleton sk-line" style="width:88px;height:10px;"></span>
          </div>
        </td>
        <td class="studio-num">
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line ml-auto" style="width:76px;height:11px;"></span>
            <span class="studio-skeleton sk-line ml-auto" style="width:106px;height:9px;"></span>
          </div>
        </td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:80px;height:12px;"></span></td>
        <td class="studio-num">
          <span class="studio-skeleton ml-auto block" style="width:54px;height:20px;border-radius:999px;"></span>
        </td>
      </tr>
    `
    )
    .join('');
}

export function buildActionListSkeleton(rows = 3): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <div class="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl" style="background:var(--studio-bg);border:1px solid var(--rule);" aria-hidden="true">
        <div class="space-y-1.5 flex-1 min-w-0">
          <span class="studio-skeleton sk-line" style="width:68%;height:12px;"></span>
          <span class="studio-skeleton sk-line" style="width:46%;height:10px;"></span>
        </div>
        <span class="studio-skeleton" style="width:64px;height:28px;border-radius:8px;flex-shrink:0;"></span>
      </div>
    `
    )
    .join('');
}

export function buildPassStubSkeleton(rows = 4): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <div class="flex items-stretch rounded-[10px] overflow-hidden" style="min-height:68px;flex:1;max-height:92px;background:var(--studio-bg);border:1px solid var(--rule);" aria-hidden="true">
        <div class="flex items-center justify-center shrink-0" style="width:56px;border-right:1.5px dashed var(--rule);">
          <span class="studio-skeleton" style="width:26px;height:20px;border-radius:5px;"></span>
        </div>
        <div class="flex-1 min-w-0 px-3 flex flex-col justify-center gap-1.5">
          <span class="studio-skeleton sk-line" style="width:66%;height:12px;"></span>
          <span class="studio-skeleton sk-line" style="width:48%;height:10px;"></span>
        </div>
        <div class="flex items-center justify-center shrink-0 px-3" style="width:86px;border-left:1.5px dashed var(--rule);">
          <span class="studio-skeleton" style="width:52px;height:12px;border-radius:4px;"></span>
        </div>
      </div>
    `
    )
    .join('');
}

export function buildRecentEventsSkeleton(rows = 5): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <li class="ov-row" aria-hidden="true">
        <span class="studio-skeleton" style="width:44px;height:44px;border-radius:9px;flex-shrink:0;"></span>
        <div class="ov-main">
          <div class="ov-line-top">
            <span class="studio-skeleton sk-line" style="width:58%;height:12px;"></span>
            <span class="studio-skeleton" style="width:58px;height:18px;border-radius:6px;flex-shrink:0;"></span>
          </div>
          <div class="ov-line-sub">
            <span class="studio-skeleton sk-line" style="width:36%;height:10px;"></span>
            <div class="ov-quota">
              <span class="studio-skeleton ov-mini-bar" style="border-radius:999px;"></span>
              <span class="studio-skeleton sk-line" style="width:62px;height:10px;"></span>
            </div>
          </div>
        </div>
      </li>
    `
    )
    .join('');
}

export function buildFeedSkeleton(rows = 5): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <div class="ov-row" aria-hidden="true">
        <span class="studio-skeleton" style="width:32px;height:32px;border-radius:8px;flex-shrink:0;"></span>
        <div class="ov-main">
          <div class="ov-line-top">
            <span class="studio-skeleton sk-line" style="width:60%;height:12px;"></span>
            <span class="studio-skeleton sk-line" style="width:74px;height:12px;flex-shrink:0;"></span>
          </div>
          <div class="ov-line-sub">
            <span class="studio-skeleton sk-line" style="width:48%;height:10px;"></span>
            <span class="studio-skeleton" style="width:68px;height:18px;border-radius:6px;flex-shrink:0;"></span>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

export function buildEventFinRowsSkeleton(rows = 5): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <tr aria-hidden="true">
        ${buildRowNumSkeletonCell()}
        <td><span class="studio-skeleton sk-line" style="width:168px;height:12px;"></span><span class="studio-skeleton sk-line mt-1.5" style="width:110px;height:10px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:52px;height:11px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:84px;height:12px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:74px;height:11px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:76px;height:12px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:70px;height:11px;"></span></td>
        <td class="studio-actions-col"><span class="studio-skeleton ml-auto block" style="width:128px;height:26px;border-radius:7px;"></span></td>
      </tr>
    `
    )
    .join('');
}

export function buildEventsSkeleton(mode: 'list' | 'grid' = 'list', count?: number): string {
  const n = count ?? (mode === 'grid' ? 6 : 4);
  return Array.from({ length: n })
    .map(
      () => `
      <article class="ev-clean-card" aria-hidden="true">
        <div class="ev-clean-row">
          <div class="ev-poster-frame">
            <span class="studio-skeleton block w-full h-full" style="border-radius:0;"></span>
          </div>
          <div class="ev-body-col min-w-0 gap-2">
            ${
              mode === 'list'
                ? `<div class="ev-meta-line"><span class="studio-skeleton sk-line" style="width:155px;height:11px;"></span></div>`
                : ''
            }
            <span class="studio-skeleton sk-line" style="width:${mode === 'grid' ? '82%' : '58%'};height:15px;"></span>
            <span class="studio-skeleton sk-line" style="width:${mode === 'grid' ? '64%' : '42%'};height:11px;"></span>
          </div>
          <div class="ev-quota-col">
            <div class="ev-quota-top">
              <span class="studio-skeleton sk-line" style="width:74px;height:11px;"></span>
              <span class="studio-skeleton sk-line" style="width:68px;height:11px;"></span>
            </div>
            <span class="studio-skeleton block" style="width:100%;height:4px;border-radius:999px;"></span>
          </div>
          <div class="ev-actions-col">
            <span class="studio-skeleton" style="width:64px;height:30px;border-radius:8px;"></span>
            <span class="studio-skeleton" style="width:58px;height:30px;border-radius:8px;"></span>
            <span class="studio-skeleton ev-menu-end" style="width:34px;height:30px;border-radius:8px;"></span>
          </div>
        </div>
      </article>
    `
    )
    .join('');
}

export function buildPromosRowsSkeleton(rows = 5): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <tr aria-hidden="true">
        ${buildRowNumSkeletonCell()}
        <td>
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:110px;height:12px;"></span>
            <span class="studio-skeleton sk-line" style="width:150px;height:10px;"></span>
          </div>
        </td>
        <td><span class="studio-skeleton sk-line" style="width:74px;height:12px;"></span></td>
        <td>
          <span class="studio-skeleton sk-line" style="width:64px;height:10px;"></span>
          <span class="studio-skeleton block mt-1.5" style="width:104px;height:5px;border-radius:999px;"></span>
        </td>
        <td><span class="studio-skeleton sk-line" style="width:88px;height:11px;"></span></td>
        <td><span class="studio-skeleton" style="width:56px;height:20px;border-radius:999px;display:block;"></span></td>
        <td class="studio-actions-col">
          <div class="flex justify-end gap-1.5">
            <span class="studio-skeleton" style="width:62px;height:26px;border-radius:7px;"></span>
            <span class="studio-skeleton" style="width:52px;height:26px;border-radius:7px;"></span>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

export function buildGateAttendanceSkeleton(): string {
  const kpis = Array.from({ length: 3 })
    .map(
      () => `
      <div class="studio-stat-de" aria-hidden="true">
        <div class="studio-stat-de__top">
          <span class="studio-skeleton" style="width:44px;height:17px;border-radius:5px;flex-shrink:0;"></span>
          <span class="studio-skeleton sk-line" style="width:48%;height:10px;"></span>
        </div>
        <span class="studio-skeleton sk-line" style="width:42%;height:26px;"></span>
        <div class="studio-stat-de__foot">
          <span class="studio-skeleton sk-line" style="width:62%;height:9px;"></span>
          <span class="studio-skeleton sk-line" style="width:28px;height:10px;"></span>
        </div>
      </div>
    `
    )
    .join('');
  const gates = Array.from({ length: 4 })
    .map(
      () => `
      <div class="gate-list-row" aria-hidden="true" style="cursor:default;">
        <div class="flex justify-between gap-2">
          <span class="studio-skeleton sk-line" style="width:118px;height:12px;"></span>
          <span class="studio-skeleton sk-line" style="width:68px;height:11px;"></span>
        </div>
        <span class="studio-skeleton block" style="width:100%;height:5px;border-radius:999px;"></span>
      </div>
    `
    )
    .join('');
  const bars = [42, 68, 95, 76, 54, 38]
    .map(
      (h) => `
      <div class="flex flex-col items-center justify-end gap-1.5 flex-1" style="height:100%;" aria-hidden="true">
        <span class="studio-skeleton block" style="width:62%;max-width:34px;height:${h}%;border-radius:6px 6px 2px 2px;"></span>
        <span class="studio-skeleton sk-line" style="width:32px;height:9px;"></span>
      </div>
    `
    )
    .join('');
  const checkins = Array.from({ length: 6 })
    .map(
      () => `
      <tr aria-hidden="true">
        ${buildRowNumSkeletonCell()}
        <td><span class="studio-skeleton sk-line" style="width:78px;height:11px;"></span><span class="studio-skeleton sk-line mt-1" style="width:94px;height:9px;"></span></td>
        <td><span class="studio-skeleton block" style="width:128px;height:22px;border-radius:7px;"></span></td>
        <td><span class="studio-skeleton sk-line" style="width:110px;height:12px;"></span></td>
        <td><span class="studio-skeleton sk-line" style="width:88px;height:11px;"></span></td>
        <td><span class="studio-skeleton block" style="width:94px;height:22px;border-radius:7px;"></span></td>
        <td><div class="flex items-center gap-2"><span class="studio-skeleton" style="width:24px;height:24px;border-radius:999px;flex-shrink:0;"></span><span class="studio-skeleton sk-line" style="width:92px;height:11px;"></span></div></td>
      </tr>
    `
    )
    .join('');
  return `
    <div class="gate-summary-grid" aria-hidden="true">
      <div class="gate-hero-gauge">
        <span class="studio-skeleton shrink-0" style="width:108px;height:108px;border-radius:999px;"></span>
        <div class="space-y-2 flex-1 min-w-0">
          <span class="studio-skeleton sk-line" style="width:45%;height:10px;"></span>
          <span class="studio-skeleton sk-line" style="width:65%;height:20px;"></span>
          <span class="studio-skeleton sk-line" style="width:82%;height:11px;"></span>
        </div>
      </div>
      <div class="gate-kpi-row">${kpis}</div>
    </div>

    <div class="gate-analytics-grid" aria-hidden="true">
      <div class="gate-panel-card">
        <div class="flex justify-between gap-2">
          <span class="studio-skeleton sk-line" style="width:165px;height:14px;"></span>
          <span class="studio-skeleton sk-line" style="width:60px;height:11px;"></span>
        </div>
        <div class="gate-list">${gates}</div>
      </div>
      <div class="gate-panel-card">
        <div class="flex justify-between gap-2">
          <span class="studio-skeleton sk-line" style="width:150px;height:14px;"></span>
          <span class="studio-skeleton sk-line" style="width:84px;height:11px;"></span>
        </div>
        <div class="flex items-end gap-2.5 flex-1 pt-4" style="min-height:148px;">${bars}</div>
      </div>
    </div>

    <div class="gate-insights-grid" aria-hidden="true">
      <div class="gate-panel-card">
        <span class="studio-skeleton sk-line" style="width:140px;height:13px;"></span>
        <span class="studio-skeleton block" style="width:100%;height:10px;border-radius:999px;"></span>
        <div class="flex flex-wrap gap-2">
          <span class="studio-skeleton" style="width:110px;height:28px;border-radius:9px;"></span>
          <span class="studio-skeleton" style="width:98px;height:28px;border-radius:9px;"></span>
          <span class="studio-skeleton" style="width:104px;height:28px;border-radius:9px;"></span>
        </div>
      </div>
      <div class="gate-panel-card">
        <span class="studio-skeleton sk-line" style="width:150px;height:13px;"></span>
        <div class="flex flex-wrap gap-2">
          <span class="studio-skeleton" style="width:47%;height:46px;border-radius:10px;"></span>
          <span class="studio-skeleton" style="width:47%;height:46px;border-radius:10px;"></span>
        </div>
      </div>
    </div>

    <div class="studio-card gate-log-card" aria-hidden="true">
      <div class="gate-log-head">
        <span class="studio-skeleton sk-line" style="width:150px;height:14px;"></span>
        <span class="studio-skeleton" style="width:240px;height:36px;border-radius:8px;"></span>
      </div>
      <div class="studio-table-wrap">
        <table class="studio-table gate-table"><tbody>${checkins}</tbody></table>
      </div>
    </div>
  `;
}

export function buildReadinessListSkeleton(rows = 5): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <div class="fin-ev-row" aria-hidden="true">
        <div class="fin-ev-main">
          <span class="studio-skeleton" style="width:40px;height:40px;border-radius:9px;flex-shrink:0;"></span>
          <div class="space-y-1.5 flex-1 min-w-0">
            <span class="studio-skeleton sk-line" style="width:72%;height:12px;"></span>
            <span class="studio-skeleton sk-line" style="width:46%;height:10px;"></span>
          </div>
        </div>
        <div class="fin-ev-prog-cell">
          <span class="studio-skeleton" style="width:82px;height:18px;border-radius:999px;"></span>
          <span class="studio-skeleton block" style="width:100%;height:5px;border-radius:999px;"></span>
        </div>
        <div class="fin-ev-num-cell"><span class="studio-skeleton sk-line ml-auto" style="width:68px;height:12px;"></span></div>
        <div class="fin-ev-num-cell"><span class="studio-skeleton sk-line ml-auto" style="width:78px;height:12px;"></span></div>
        <div class="fin-ev-num-cell"><span class="studio-skeleton sk-line ml-auto" style="width:76px;height:12px;"></span></div>
        <div class="fin-ev-act-cell"><span class="studio-skeleton" style="width:84px;height:28px;border-radius:8px;"></span></div>
      </div>
    `
    )
    .join('');
}

export function buildPayoutRowsSkeleton(rows = 3): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <tr aria-hidden="true">
        ${buildRowNumSkeletonCell()}
        <td><span class="studio-skeleton sk-line" style="width:64px;height:11px;"></span><span class="studio-skeleton sk-line mt-1" style="width:88px;height:9px;"></span></td>
        <td><span class="studio-skeleton sk-line" style="width:160px;height:12px;"></span><span class="studio-skeleton sk-line mt-1" style="width:72px;height:9px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:92px;height:12px;"></span></td>
        <td><span class="studio-skeleton block" style="width:78px;height:22px;border-radius:999px;"></span></td>
        <td><span class="studio-skeleton sk-line" style="width:185px;height:11px;"></span></td>
      </tr>
    `
    )
    .join('');
}

/* ============================================================================
 * Admin Command Center & Studio Sub-Modal Shape-Matched Shimmer Builders
 * ============================================================================ */

export function buildSettleCandidatesSkeleton(count = 2): string {
  const twoCols = count > 1;
  return Array.from({ length: count })
    .map(
      (_, idx) => `
      <div class="${twoCols && count % 2 === 1 && idx === count - 1 ? 'xl:col-span-2 ' : ''}studio-subcard h-full flex flex-col sm:flex-row sm:items-center justify-between gap-3" aria-hidden="true">
        <div class="min-w-0 flex-1 space-y-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="studio-skeleton" style="width:30px;height:22px;border-radius:6px;flex-shrink:0;"></span>
            <span class="studio-skeleton" style="width:64px;height:20px;border-radius:999px;flex-shrink:0;"></span>
            <span class="studio-skeleton sk-line" style="width:118px;height:11px;"></span>
          </div>
          <span class="studio-skeleton sk-line" style="width:${idx % 2 === 0 ? '68%' : '56%'};height:14px;"></span>
          <span class="studio-skeleton sk-line" style="width:82%;height:11px;"></span>
        </div>
        <div class="flex items-center gap-3 shrink-0">
          <div class="flex flex-col items-end gap-1.5">
            <span class="studio-skeleton sk-line" style="width:72px;height:9px;"></span>
            <span class="studio-skeleton sk-line" style="width:118px;height:20px;"></span>
          </div>
          <span class="studio-skeleton" style="width:92px;height:32px;border-radius:8px;"></span>
        </div>
      </div>
    `
    )
    .join('');
}

export function buildAdminPayoutCardsSkeleton(count = 4): string {
  return Array.from({ length: count })
    .map(
      (_, idx) => `
      <article class="studio-card h-full flex flex-col justify-between gap-3.5" aria-hidden="true">
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div class="space-y-2 min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="studio-skeleton" style="width:32px;height:22px;border-radius:6px;flex-shrink:0;"></span>
              <span class="studio-skeleton" style="width:74px;height:20px;border-radius:999px;flex-shrink:0;"></span>
            </div>
            <span class="studio-skeleton sk-line" style="width:${idx % 2 === 0 ? '78%' : '64%'};height:14px;"></span>
            <span class="studio-skeleton sk-line" style="width:62%;height:11px;"></span>
            <span class="studio-skeleton sk-line" style="width:46%;height:10px;"></span>
          </div>
          <div class="flex flex-col sm:items-end gap-2.5 shrink-0">
            <span class="studio-skeleton sk-line" style="width:128px;height:22px;"></span>
            <div class="flex gap-2">
              <span class="studio-skeleton" style="width:72px;height:30px;border-radius:8px;"></span>
              <span class="studio-skeleton" style="width:62px;height:30px;border-radius:8px;"></span>
            </div>
          </div>
        </div>
      </article>
    `
    )
    .join('');
}

export function buildOrganizerCardsSkeleton(count = 4): string {
  return Array.from({ length: count })
    .map(
      (_, idx) => `
      <article class="studio-card h-full flex flex-col justify-between gap-3.5" aria-hidden="true">
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div class="min-w-0 flex-1 space-y-2">
            <div class="flex flex-wrap items-center gap-2">
              <span class="studio-skeleton" style="width:30px;height:22px;border-radius:6px;flex-shrink:0;"></span>
              <span class="studio-skeleton" style="width:82px;height:20px;border-radius:999px;flex-shrink:0;"></span>
              <span class="studio-skeleton sk-line" style="width:52px;height:10px;"></span>
            </div>
            <span class="studio-skeleton sk-line" style="width:${idx % 2 === 0 ? '62%' : '52%'};height:16px;"></span>
            <span class="studio-skeleton sk-line" style="width:44%;height:11px;"></span>
          </div>
          <div class="flex flex-wrap gap-2 shrink-0">
            <span class="studio-skeleton" style="width:82px;height:30px;border-radius:8px;"></span>
            <span class="studio-skeleton" style="width:70px;height:30px;border-radius:8px;"></span>
            <span class="studio-skeleton" style="width:58px;height:30px;border-radius:8px;"></span>
          </div>
        </div>
      </article>
    `
    )
    .join('');
}

export function buildOrgBankDetailSkeleton(): string {
  return `
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3" aria-hidden="true">
      <div class="space-y-1.5">
        <span class="studio-skeleton sk-line" style="width:54px;height:9px;"></span>
        <span class="studio-skeleton sk-line" style="width:86%;height:13px;"></span>
      </div>
      <div class="space-y-1.5">
        <span class="studio-skeleton sk-line" style="width:42px;height:9px;"></span>
        <span class="studio-skeleton sk-line" style="width:72%;height:13px;"></span>
      </div>
      <div class="space-y-1.5">
        <span class="studio-skeleton sk-line" style="width:76px;height:9px;"></span>
        <span class="studio-skeleton sk-line" style="width:80%;height:13px;"></span>
      </div>
    </div>
  `;
}

export function buildRefundCardsSkeleton(count = 4): string {
  return Array.from({ length: count })
    .map(
      (_, idx) => `
      <article class="studio-card h-full flex flex-col justify-between gap-3.5" aria-hidden="true">
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div class="space-y-2 min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="studio-skeleton" style="width:30px;height:22px;border-radius:6px;flex-shrink:0;"></span>
              <span class="studio-skeleton sk-line" style="width:112px;height:12px;"></span>
              <span class="studio-skeleton" style="width:72px;height:20px;border-radius:999px;flex-shrink:0;"></span>
            </div>
            <span class="studio-skeleton sk-line" style="width:${idx % 2 === 0 ? '68%' : '58%'};height:14px;"></span>
            <span class="studio-skeleton sk-line" style="width:52%;height:11px;"></span>
            <span class="studio-skeleton block mt-1" style="width:100%;height:34px;border-radius:10px;"></span>
          </div>
          <div class="flex flex-col sm:items-end gap-2.5 shrink-0">
            <span class="studio-skeleton sk-line" style="width:118px;height:22px;"></span>
            <span class="studio-skeleton" style="width:96px;height:30px;border-radius:8px;"></span>
          </div>
        </div>
      </article>
    `
    )
    .join('');
}

export function buildEventInspectModalSkeleton(): string {
  const catRows = Array.from({ length: 3 })
    .map(
      () => `
      <tr>
        <td><span class="studio-skeleton sk-line" style="width:110px;height:12px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:82px;height:12px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:76px;height:11px;"></span></td>
        <td><span class="studio-skeleton sk-line" style="width:56px;height:11px;"></span></td>
        <td><span class="studio-skeleton block" style="width:68px;height:20px;border-radius:999px;"></span></td>
      </tr>
    `
    )
    .join('');
  return `
    <div class="space-y-5" aria-hidden="true">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <span class="studio-skeleton block w-full aspect-[4/3] rounded-xl"></span>
        <div class="md:col-span-2 space-y-2.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="studio-skeleton" style="width:74px;height:20px;border-radius:999px;"></span>
            <span class="studio-skeleton sk-line" style="width:128px;height:12px;"></span>
          </div>
          <span class="studio-skeleton sk-line" style="width:58%;height:15px;"></span>
          <span class="studio-skeleton sk-line" style="width:100%;height:11px;"></span>
          <span class="studio-skeleton sk-line" style="width:86%;height:11px;"></span>
          <div class="grid grid-cols-2 gap-3 pt-2">
            ${Array.from({ length: 4 })
              .map(
                () => `
              <div class="space-y-1">
                <span class="studio-skeleton sk-line" style="width:68px;height:9px;"></span>
                <span class="studio-skeleton sk-line" style="width:82%;height:12px;"></span>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      </div>

      <div class="space-y-2">
        <span class="studio-skeleton sk-line" style="width:124px;height:10px;"></span>
        <div class="studio-table-wrap rounded-xl" style="border:1px solid var(--rule);">
          <table class="studio-table"><tbody>${catRows}</tbody></table>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        ${Array.from({ length: 4 })
          .map(
            () => `
          <div class="studio-subcard space-y-2">
            <span class="studio-skeleton sk-line" style="width:86px;height:10px;"></span>
            <span class="studio-skeleton sk-line" style="width:76%;height:11px;"></span>
            <span class="studio-skeleton sk-line" style="width:60%;height:11px;"></span>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;
}

/** Admin /admin/orders — exact 6 columns (No, Pesanan & Invoice, Pembeli, Konser, Nominal, Status & Dana). */
export function buildAdminOrderRowsSkeleton(rows = 6): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <tr aria-hidden="true">
        ${buildRowNumSkeletonCell()}
        <td>
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:132px;height:12px;"></span>
            <span class="studio-skeleton sk-line" style="width:108px;height:10px;"></span>
            <span class="studio-skeleton sk-line" style="width:94px;height:10px;"></span>
          </div>
        </td>
        <td>
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:106px;height:12px;"></span>
            <span class="studio-skeleton sk-line" style="width:138px;height:10px;"></span>
          </div>
        </td>
        <td>
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:142px;height:12px;"></span>
            <span class="studio-skeleton sk-line" style="width:98px;height:10px;"></span>
          </div>
        </td>
        <td class="studio-num">
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line ml-auto" style="width:86px;height:12px;"></span>
            <span class="studio-skeleton sk-line ml-auto" style="width:102px;height:10px;"></span>
          </div>
        </td>
        <td class="studio-num">
          <div class="inline-flex flex-col items-end gap-1.5">
            <span class="studio-skeleton block" style="width:64px;height:20px;border-radius:999px;"></span>
            <span class="studio-skeleton sk-line" style="width:78px;height:10px;"></span>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

/** Admin /admin top events table — exact 7 columns (No, Konser & Promotor, Status, Pesanan Lunas, Terjual/Kuota, Total Penjualan, Biaya Layanan). */
export function buildAdminTopEventsRowsSkeleton(rows = 5): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <tr aria-hidden="true">
        ${buildRowNumSkeletonCell()}
        <td>
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:168px;height:12px;"></span>
            <span class="studio-skeleton sk-line" style="width:112px;height:10px;"></span>
          </div>
        </td>
        <td><span class="studio-skeleton block" style="width:62px;height:20px;border-radius:999px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:36px;height:12px;"></span></td>
        <td class="studio-num">
          <div class="inline-flex flex-col items-end gap-1.5 min-w-[78px]">
            <span class="studio-skeleton sk-line" style="width:60px;height:11px;"></span>
            <span class="studio-skeleton block" style="width:78px;height:4px;border-radius:999px;"></span>
          </div>
        </td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:88px;height:12px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:74px;height:12px;"></span></td>
      </tr>
    `
    )
    .join('');
}

/** Admin /admin/users — exact 7 columns. */
export function buildAdminUserRowsSkeleton(rows = 6): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <tr aria-hidden="true">
        ${buildRowNumSkeletonCell()}
        <td>
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:118px;height:12px;"></span>
            <span class="studio-skeleton sk-line" style="width:154px;height:10px;"></span>
          </div>
        </td>
        <td><span class="studio-skeleton block" style="width:68px;height:20px;border-radius:999px;"></span></td>
        <td><span class="studio-skeleton block" style="width:84px;height:20px;border-radius:999px;"></span></td>
        <td>
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:116px;height:11px;"></span>
            <span class="studio-skeleton sk-line" style="width:68px;height:10px;"></span>
          </div>
        </td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:28px;height:12px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton sk-line ml-auto" style="width:78px;height:11px;"></span></td>
      </tr>
    `
    )
    .join('');
}

/** Admin /admin/radar scans table — exact 3 columns. */
export function buildRadarScansRowsSkeleton(rows = 4): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <tr aria-hidden="true">
        <td class="pr-3">
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:118px;height:12px;"></span>
            <span class="studio-skeleton sk-line" style="width:136px;height:10px;"></span>
          </div>
        </td>
        <td class="pr-3"><span class="studio-skeleton block" style="width:88px;height:20px;border-radius:999px;"></span></td>
        <td class="studio-num">
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line ml-auto" style="width:28px;height:11px;"></span>
            <span class="studio-skeleton sk-line ml-auto" style="width:74px;height:10px;"></span>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

/** Admin /admin/radar churn & late-payment tables — exact 2 columns. */
export function buildRadarTwoColRowsSkeleton(rows = 4): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <tr aria-hidden="true">
        <td class="pr-3">
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:132px;height:12px;"></span>
            <span class="studio-skeleton sk-line" style="width:162px;height:10px;"></span>
          </div>
        </td>
        <td class="studio-num">
          <div class="inline-flex flex-col items-end gap-1.5">
            <span class="studio-skeleton block" style="width:82px;height:18px;border-radius:999px;"></span>
            <span class="studio-skeleton sk-line" style="width:94px;height:10px;"></span>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

export function buildOutboxSummarySkeleton(): string {
  return `
    <span class="studio-skeleton" style="width:78px;height:22px;border-radius:999px;" aria-hidden="true"></span>
    <span class="studio-skeleton" style="width:86px;height:22px;border-radius:999px;" aria-hidden="true"></span>
    <span class="studio-skeleton" style="width:68px;height:22px;border-radius:999px;" aria-hidden="true"></span>
  `;
}

/** Admin /admin/audit email outbox table — exact 4 columns. */
export function buildOutboxRowsSkeleton(rows = 5): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <tr aria-hidden="true">
        <td class="pr-3">
          <div class="space-y-1.5">
            <span class="studio-skeleton sk-line" style="width:154px;height:12px;"></span>
            <span class="studio-skeleton sk-line" style="width:188px;height:10px;"></span>
          </div>
        </td>
        <td class="pr-3"><span class="studio-skeleton block" style="width:66px;height:20px;border-radius:999px;"></span></td>
        <td class="pr-3"><span class="studio-skeleton sk-line" style="width:164px;height:11px;"></span></td>
        <td class="studio-num"><span class="studio-skeleton ml-auto block" style="width:62px;height:26px;border-radius:7px;"></span></td>
      </tr>
    `
    )
    .join('');
}

/** Admin /admin/audit logs table — exact 6 columns. */
export function buildAuditLogRowsSkeleton(rows = 6): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <tr aria-hidden="true">
        ${buildRowNumSkeletonCell()}
        <td><span class="studio-skeleton sk-line" style="width:106px;height:11px;"></span></td>
        <td><span class="studio-skeleton block" style="width:94px;height:20px;border-radius:999px;"></span></td>
        <td><span class="studio-skeleton sk-line" style="width:76px;height:11px;"></span></td>
        <td><span class="studio-skeleton sk-line" style="width:112px;height:11px;"></span></td>
        <td><span class="studio-skeleton sk-line" style="width:176px;height:11px;"></span></td>
      </tr>
    `
    )
    .join('');
}

export function buildAllocRibbonLoadingHtml(segments: Array<{ label: string; color: string }>): string {
  return `
    <div class="fin-alloc-head" aria-hidden="true">
      <div class="fin-alloc-legend">
        ${segments
          .map(
            (s) => `
          <span class="fin-alloc-item">
            <i style="background:${s.color};"></i>
            ${s.label} <span class="studio-skeleton inline-block align-middle" style="width:68px;height:11px;border-radius:5px;"></span>
          </span>
        `
          )
          .join('')}
      </div>
      <span class="studio-skeleton inline-block align-middle" style="width:132px;height:13px;border-radius:5px;"></span>
    </div>
    <div class="fin-alloc-bar">
      <span class="studio-skeleton block w-full h-full" style="border-radius:999px;"></span>
    </div>
  `;
}

export function buildModalCategorySkeleton(rows = 3): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <div class="studio-subcard flex items-center justify-between gap-3" aria-hidden="true">
        <div class="space-y-1.5 flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <span class="studio-skeleton sk-line" style="width:118px;height:13px;"></span>
            <span class="studio-skeleton" style="width:54px;height:18px;border-radius:999px;"></span>
          </div>
          <span class="studio-skeleton sk-line" style="width:66%;height:10px;"></span>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <span class="studio-skeleton" style="width:52px;height:28px;border-radius:7px;"></span>
          <span class="studio-skeleton" style="width:52px;height:28px;border-radius:7px;"></span>
        </div>
      </div>
    `
    )
    .join('');
}

export function buildModalVoucherSkeleton(rows = 3): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <div class="studio-subcard flex items-center justify-between gap-3" aria-hidden="true">
        <div class="space-y-1.5 flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <span class="studio-skeleton sk-line" style="width:92px;height:13px;"></span>
            <span class="studio-skeleton" style="width:52px;height:18px;border-radius:999px;"></span>
          </div>
          <span class="studio-skeleton sk-line" style="width:58%;height:10px;"></span>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <span class="studio-skeleton" style="width:56px;height:28px;border-radius:7px;"></span>
          <span class="studio-skeleton" style="width:52px;height:28px;border-radius:7px;"></span>
        </div>
      </div>
    `
    )
    .join('');
}

export function buildSnapshotPanelSkeleton(): string {
  return `
    <div class="ev-snapshot-panel" aria-hidden="true">
      <div style="display:flex;flex-direction:column;gap:12px;">
        <span class="studio-skeleton sk-line" style="width:94px;height:10px;"></span>
        ${Array.from({ length: 3 })
          .map(
            () => `
          <div style="display:flex;flex-direction:column;gap:5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <span class="studio-skeleton sk-line" style="width:132px;height:12px;"></span>
              <span class="studio-skeleton sk-line" style="width:88px;height:11px;"></span>
            </div>
            <span class="studio-skeleton block w-full" style="height:6px;border-radius:999px;"></span>
            <span class="studio-skeleton sk-line" style="width:168px;height:9px;"></span>
          </div>
        `
          )
          .join('')}
      </div>
      <div class="studio-subcard" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:150px;">
        <span class="studio-skeleton sk-line" style="width:92px;height:10px;"></span>
        <span class="studio-skeleton block w-full" style="height:112px;border-radius:10px;"></span>
      </div>
    </div>
  `;
}
