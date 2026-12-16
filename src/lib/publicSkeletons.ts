/**
 * Shape-matched shimmer skeleton builders for RootLayout public/fan pages
 * (/account, /tickets modal, /orders/[order_code], /orders/[order_code]/receipt).
 * Uses global `.ag-skeleton` primitives from `src/styles/skeleton.css`.
 */

export function buildPublicInlineSkeleton(width = '112px', height = '14px', radius = '6px'): string {
  return `<span class="ag-skeleton inline-block align-middle" style="width:${width};height:${height};border-radius:${radius};" aria-hidden="true"></span>`;
}

export function buildAccountNextStageSkeleton(): string {
  return `
    <div class="acc-card rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4" aria-hidden="true">
      <div class="flex items-center gap-4 min-w-0 flex-1">
        <span class="ag-skeleton shrink-0" style="width:64px;height:64px;border-radius:12px;"></span>
        <div class="min-w-0 flex-1 space-y-2">
          <span class="ag-skeleton ag-sk-line" style="width:142px;height:10px;"></span>
          <span class="ag-skeleton ag-sk-line" style="width:66%;height:17px;"></span>
          <span class="ag-skeleton ag-sk-line" style="width:48%;height:11px;"></span>
        </div>
      </div>
      <div class="flex items-center gap-3 shrink-0">
        <span class="ag-skeleton" style="width:116px;height:36px;border-radius:8px;"></span>
      </div>
    </div>
  `;
}

export function buildAccountCompactRowsSkeleton(rows = 3): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <div class="p-3.5 flex items-center justify-between gap-3" aria-hidden="true">
        <div class="min-w-0 flex-1 space-y-1.5">
          <span class="ag-skeleton ag-sk-line" style="width:68%;height:12px;"></span>
          <span class="ag-skeleton ag-sk-line" style="width:48%;height:10px;"></span>
        </div>
        <span class="ag-skeleton ag-sk-line shrink-0" style="width:68px;height:12px;"></span>
      </div>
    `
    )
    .join('');
}

export function buildAccountOrderRowsSkeleton(rows = 4): string {
  return Array.from({ length: rows })
    .map(
      (_, idx) => `
      <div class="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4" aria-hidden="true">
        <div class="flex items-start gap-3.5 min-w-0 flex-1">
          <span class="ag-skeleton shrink-0" style="width:52px;height:52px;border-radius:10px;"></span>
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="ag-skeleton ag-sk-line" style="width:110px;height:11px;"></span>
              <span class="ag-skeleton" style="width:62px;height:18px;border-radius:999px;"></span>
            </div>
            <span class="ag-skeleton ag-sk-line" style="width:${idx % 2 === 0 ? '62%' : '50%'};height:14px;"></span>
            <span class="ag-skeleton ag-sk-line" style="width:48%;height:10px;"></span>
          </div>
        </div>
        <div class="flex items-center justify-between md:flex-col md:items-end gap-2 shrink-0">
          <span class="ag-skeleton ag-sk-line" style="width:92px;height:14px;"></span>
          <div class="flex items-center gap-1.5">
            <span class="ag-skeleton" style="width:82px;height:28px;border-radius:8px;"></span>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

export function buildAccountWishlistSkeleton(count = 6): string {
  return Array.from({ length: count })
    .map(
      () => `
      <article class="acc-card rounded-xl overflow-hidden flex flex-col" aria-hidden="true">
        <div class="aspect-[16/10] w-full ag-skeleton" style="border-radius:0;"></div>
        <div class="p-4 flex-1 flex flex-col justify-between gap-3">
          <div class="space-y-2">
            <span class="ag-skeleton ag-sk-line" style="width:92px;height:10px;"></span>
            <span class="ag-skeleton ag-sk-line" style="width:84%;height:15px;"></span>
            <span class="ag-skeleton ag-sk-line" style="width:64%;height:11px;"></span>
          </div>
          <div class="pt-3 border-t border-[var(--acc-rule)] flex items-center justify-between gap-2">
            <div class="space-y-1">
              <span class="ag-skeleton ag-sk-line" style="width:52px;height:9px;"></span>
              <span class="ag-skeleton ag-sk-line" style="width:76px;height:13px;"></span>
            </div>
            <span class="ag-skeleton" style="width:82px;height:30px;border-radius:8px;"></span>
          </div>
        </div>
      </article>
    `
    )
    .join('');
}

export function buildAccountWaitlistSkeleton(rows = 3): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3" aria-hidden="true">
        <div class="min-w-0 flex-1 space-y-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="ag-skeleton" style="width:96px;height:18px;border-radius:6px;"></span>
            <span class="ag-skeleton ag-sk-line" style="width:118px;height:10px;"></span>
          </div>
          <span class="ag-skeleton ag-sk-line" style="width:68%;height:14px;"></span>
          <span class="ag-skeleton ag-sk-line" style="width:52%;height:11px;"></span>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <span class="ag-skeleton" style="width:96px;height:34px;border-radius:8px;"></span>
          <span class="ag-skeleton" style="width:68px;height:34px;border-radius:8px;"></span>
        </div>
      </div>
    `
    )
    .join('');
}

export function buildAccountRefundsSummarySkeleton(): string {
  return Array.from({ length: 3 })
    .map(
      () => `
      <div class="p-3.5 space-y-1.5" aria-hidden="true">
        <span class="ag-skeleton ag-sk-line" style="width:74px;height:10px;"></span>
        <span class="ag-skeleton ag-sk-line" style="width:62%;height:18px;"></span>
      </div>
    `
    )
    .join('');
}

export function buildAccountRefundsSkeleton(rows = 3): string {
  return Array.from({ length: rows })
    .map(
      () => `
      <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3" aria-hidden="true">
        <div class="min-w-0 flex-1 space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="ag-skeleton ag-sk-line" style="width:108px;height:11px;"></span>
            <span class="ag-skeleton" style="width:64px;height:18px;border-radius:999px;"></span>
          </div>
          <span class="ag-skeleton ag-sk-line" style="width:62%;height:14px;"></span>
          <span class="ag-skeleton ag-sk-line" style="width:78%;height:11px;"></span>
          <span class="ag-skeleton ag-sk-line" style="width:46%;height:10px;"></span>
        </div>
        <div class="flex flex-col sm:items-end gap-1.5 shrink-0">
          <span class="ag-skeleton ag-sk-line" style="width:68px;height:9px;"></span>
          <span class="ag-skeleton ag-sk-line" style="width:96px;height:18px;"></span>
        </div>
      </div>
    `
    )
    .join('');
}

/** Boarding Pass QR Modal inside /tickets (always light white card). */
export function buildTicketModalSkeleton(): string {
  return `
    <div class="px-6 pt-5 pb-6 text-center space-y-4" aria-hidden="true">
      <div class="space-y-1.5 flex flex-col items-center">
        <span class="ag-skeleton--light ag-sk-line" style="width:168px;height:12px;"></span>
        <span class="ag-skeleton--light ag-sk-line" style="width:210px;height:10px;"></span>
      </div>
      <div class="flex items-center justify-between gap-2">
        <span class="ag-skeleton--light" style="width:146px;height:20px;border-radius:999px;"></span>
        <span class="ag-skeleton--light ag-sk-line" style="width:36px;height:12px;"></span>
      </div>
      <div class="mx-auto w-52 h-52 p-3 rounded-2xl border-2 border-neutral-200 flex items-center justify-center">
        <span class="ag-skeleton--light block w-full h-full" style="border-radius:12px;"></span>
      </div>
      <span class="ag-skeleton--light block w-full" style="height:6px;border-radius:999px;"></span>
      <span class="ag-skeleton--light ag-sk-line mx-auto" style="width:154px;height:13px;"></span>
      <div class="pt-3 border-t border-dashed border-neutral-200 flex gap-2">
        <span class="ag-skeleton--light flex-1" style="height:38px;border-radius:12px;"></span>
        <span class="ag-skeleton--light flex-1" style="height:38px;border-radius:12px;"></span>
      </div>
    </div>
  `;
}
