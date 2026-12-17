/**
 * Shared Sharp Event Card Builders (Opsi B: Razor Bevel + Brutal Edge)
 * Single source of truth for both Astro SSR and client-side hydration.
 */
import { resolveAssetUrl } from './api';
import type { BackendEvent } from './events';
import { escapeHtml, formatDateIndo, formatDateStamp, formatRupiah } from './formatters';
import { translate } from '../scripts/i18n';

const FALLBACK_POSTER =
  'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80';

interface CardMetrics {
  posterUrl: string;
  isSoldOut: boolean;
  isPaused: boolean;
  isAlmostSold: boolean;
  soldPct: number;
  city: string;
  stamp: { day: string; month: string };
  isFree: boolean;
  priceText: string;
  genreLabel: string;
  promoterLabel: string;
}

function getCardMetrics(ev: BackendEvent): CardMetrics {
  const available = Number(ev.available_quota ?? 0);
  const total = Number(ev.total_quota ?? 0);
  const occupancy = Number(ev.occupancy_percent ?? 0);
  const isPaused = Boolean(ev.is_paused);
  const isSoldOut = Boolean(ev.is_sold_out) || available <= 0;
  const isAlmostSold = !isSoldOut && !isPaused && (occupancy >= 80 || (total > 0 && available <= total * 0.2));
  const soldPct = isSoldOut
    ? 100
    : Math.min(100, Math.max(8, Math.round(occupancy || (total > 0 ? ((total - available) / total) * 100 : 25))));
  const city =
    ev.kota?.trim() ||
    String(ev.alamat || '').split(',')[1]?.trim() ||
    String(ev.alamat || '').split(',')[0]?.trim() ||
    'ID';
  const isFree = Number(ev.min_price || 0) <= 0;

  return {
    posterUrl: resolveAssetUrl(ev.poster_url) || FALLBACK_POSTER,
    isSoldOut,
    isPaused,
    isAlmostSold,
    soldPct,
    city,
    stamp: formatDateStamp(ev.tanggal_mulai),
    isFree,
    priceText: isFree ? 'GRATIS' : formatRupiah(ev.min_price),
    genreLabel: (ev.genre || 'LIVE CONCERT').toUpperCase(),
    promoterLabel: (ev.organization_name || 'AFTERGLOW').toUpperCase(),
  };
}

function renderRegMarks(): string {
  return `
    <span aria-hidden="true" class="ag-reg-mark top-2.5 left-2.5 border-t border-l"></span>
    <span aria-hidden="true" class="ag-reg-mark bottom-2.5 left-2.5 border-b border-l"></span>
    <span aria-hidden="true" class="ag-reg-mark bottom-2.5 right-2.5 border-b border-r"></span>
  `;
}

/**
 * Landing Marquee 1:1 Razor Bevel Event Card (FeaturedEvents.astro)
 */
export function renderFeaturedEventCard(ev: BackendEvent, setIndex: number): string {
  const m = getCardMetrics(ev);
  const titleText = ev.artis ? `${ev.artis} - ${ev.nama_event}` : ev.nama_event;

  const statusChip = m.isSoldOut
    ? `<span data-i18n="featured.soldOut" class="px-2 py-0.5 rounded-[2px] bg-black/85 border border-white/20 text-neutral-300 font-mono text-[9px] font-bold tracking-widest uppercase">${escapeHtml(translate('featured.soldOut'))}</span>`
    : m.isPaused
    ? `<span data-i18n="eventsCatalog.badgePaused" class="px-2 py-0.5 rounded-[2px] bg-void-black/85 border border-amber-400/50 text-amber-300 font-mono text-[9px] font-bold tracking-widest uppercase">${escapeHtml(translate('eventsCatalog.badgePaused'))}</span>`
    : m.isAlmostSold
    ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-electric-magenta text-white font-mono text-[9px] font-bold tracking-widest uppercase shadow-sm"><span data-i18n="featured.almostSoldOut">${escapeHtml(translate('featured.almostSoldOut'))}</span></span>`
    : `<span data-i18n="featured.available" class="px-2 py-0.5 rounded-[2px] bg-black/75 backdrop-blur-sm border border-white/25 text-soft-white font-mono text-[9px] font-bold tracking-widest uppercase">${escapeHtml(translate('featured.available'))}</span>`;

  return `
    <a
      href="/events/${ev.id}"
      data-event-id="${ev.id}"
      tabindex="${setIndex > 0 ? -1 : 0}"
      draggable="false"
      class="event-card-link ag-razor-card group shrink-0 w-[220px] sm:w-[244px] md:w-[258px] flex flex-col cursor-pointer ${m.isSoldOut ? 'is-sold-out opacity-85 hover:opacity-100' : 'hover:-translate-y-1'}"
    >
      <div class="ag-razor-card-inner flex flex-col flex-1 w-full overflow-hidden">
        <!-- 1:1 Sharp Poster Frame -->
        <div class="relative aspect-square w-full overflow-hidden bg-neutral-900">
          <img
            src="${escapeHtml(m.posterUrl)}"
            alt="${escapeHtml(ev.nama_event)}"
            loading="lazy"
            draggable="false"
            class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 contrast-110 pointer-events-none ${m.isSoldOut ? 'grayscale-[45%] brightness-90' : 'brightness-95 dark:brightness-90'}"
          />
          <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/35 pointer-events-none"></div>
          ${renderRegMarks()}

          <!-- Top Strip (pr-5 keeps City plate clear of the 14px top-right bevel) -->
          <div class="absolute inset-x-0 top-0 z-10 p-3 pr-5 flex items-center justify-between gap-2 pointer-events-none">
            ${statusChip}
            <span class="px-2 py-0.5 rounded-[2px] bg-black/75 backdrop-blur-sm border border-white/20 font-mono text-[9px] font-bold tracking-wider uppercase text-white shrink-0">
              ${escapeHtml(m.city)}
            </span>
          </div>

          <!-- Bottom Strip: Date Stamp + Hover Line-Up + Save Button -->
          <div class="absolute inset-x-0 bottom-0 z-10 p-3 flex items-end justify-between gap-2">
            <div class="flex items-end gap-2 min-w-0 pointer-events-none">
              <div class="px-2 py-1 rounded-[2px] bg-black/80 backdrop-blur-sm border border-white/25 text-center leading-none shrink-0">
                <span class="block font-display text-lg text-white leading-none">${escapeHtml(m.stamp.day)}</span>
                <span class="block font-mono text-[9px] font-bold text-accent-bright mt-0.5">${escapeHtml(m.stamp.month)}</span>
              </div>
              <span
                data-i18n="featured.hoverCta"
                class="font-mono text-[10px] font-bold tracking-wider uppercase text-white opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 pb-0.5 truncate"
              >
                ${escapeHtml(translate('featured.hoverCta'))}
              </span>
            </div>

            <button
              type="button"
              aria-label="Save Event"
              data-event-id="${ev.id}"
              class="save-btn w-8 h-8 rounded-[2px] bg-black/75 backdrop-blur-sm border border-white/20 hover:border-electric-magenta flex items-center justify-center text-soft-white hover:text-electric-magenta transition-colors z-10 shrink-0"
            >
              <svg class="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="square" stroke-linejoin="miter" d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0112 6.5 5.5 5.5 0 0121.5 12c-2.5 4.5-9.5 9-9.5 9z" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Sharp Metadata Stub -->
        <div class="p-3.5 flex flex-col justify-between gap-2.5 flex-1">
          <div>
            <div class="font-mono text-[10px] font-bold uppercase tracking-widest text-electric-magenta truncate">
              ${escapeHtml(m.genreLabel)}
            </div>
            <h3 class="font-display text-xl leading-[1.06] tracking-wide text-neutral-950 dark:text-soft-white group-hover:text-electric-magenta transition-colors line-clamp-1 mt-0.5">
              ${escapeHtml(titleText)}
            </h3>
            <p class="text-xs text-neutral-500 dark:text-dark-muted line-clamp-1 mt-0.5">
              ${escapeHtml(ev.alamat)}
            </p>
          </div>

          <div class="space-y-2">
            <div class="ag-perf-rule"></div>
            <div class="flex items-baseline justify-between gap-2">
              <div class="min-w-0 truncate">
                ${m.isSoldOut
                  ? `<span data-i18n="featured.soldOut" class="font-display text-lg leading-none text-neutral-400 dark:text-dark-muted tracking-wide">${escapeHtml(translate('featured.soldOut'))}</span>`
                  : `<span data-i18n="featured.startsFrom" class="font-mono text-[9px] uppercase tracking-wider text-neutral-500 dark:text-dark-muted mr-1">${escapeHtml(translate('featured.startsFrom'))}</span><span class="font-display text-lg leading-none text-neutral-950 dark:text-soft-white tracking-wide">${escapeHtml(m.priceText)}</span>`
                }
              </div>
              <span class="font-mono text-[10px] font-bold shrink-0 ${m.isAlmostSold ? 'text-electric-magenta dark:text-accent-bright' : 'text-neutral-500 dark:text-dark-muted'}">
                ${m.soldPct}% SOLD
              </span>
            </div>
            <div class="w-full h-[2px] bg-neutral-200 dark:bg-white/10 overflow-hidden">
              <div class="h-full ${m.isSoldOut ? 'bg-neutral-400 dark:bg-white/30' : 'bg-electric-magenta'}" style="width: ${m.soldPct}%;"></div>
            </div>
          </div>
        </div>
      </div>
    </a>
  `;
}

/**
 * Catalog Grid 16:10 Razor Bevel Event Card (events/index.astro)
 */
export function renderCatalogEventCard(ev: BackendEvent, isSaved: boolean): string {
  const m = getCardMetrics(ev);

  const statusBadge = m.isSoldOut
    ? `<span data-i18n="eventsCatalog.badgeSoldOut" class="px-2 py-0.5 rounded-[2px] text-[10px] font-bold tracking-widest uppercase bg-black/85 text-neutral-300 border border-white/20 font-mono">${escapeHtml(translate('eventsCatalog.badgeSoldOut'))}</span>`
    : m.isPaused
    ? `<span data-i18n="eventsCatalog.badgePaused" class="px-2 py-0.5 rounded-[2px] text-[10px] font-bold tracking-widest uppercase bg-void-black/85 text-amber-300 border border-amber-400/50 font-mono">${escapeHtml(translate('eventsCatalog.badgePaused'))}</span>`
    : m.isAlmostSold
    ? `<span data-i18n="eventsCatalog.badgeAlmostSold" class="px-2 py-0.5 rounded-[2px] text-[10px] font-bold tracking-widest uppercase bg-electric-magenta text-white shadow-magenta-glow font-mono">${escapeHtml(translate('eventsCatalog.badgeAlmostSold'))}</span>`
    : `<span data-i18n="eventsCatalog.badgeAvailable" class="px-2 py-0.5 rounded-[2px] text-[10px] font-bold tracking-widest uppercase bg-black/75 backdrop-blur-sm text-white border border-white/25 font-mono">${escapeHtml(translate('eventsCatalog.badgeAvailable'))}</span>`;

  const bookmarkCls = isSaved
    ? 'text-electric-magenta border-electric-magenta/70'
    : 'text-white/85 border-white/15';
  const bookmarkFill = isSaved ? 'currentColor' : 'none';

  const priceBlock = m.isSoldOut
    ? `
      <span class="text-[10px] text-neutral-400 dark:text-dark-muted uppercase tracking-widest block font-mono">Status</span>
      <span data-i18n="eventsCatalog.soldOutStatus" class="font-display text-2xl leading-none text-neutral-400 dark:text-dark-muted tracking-wide">${escapeHtml(translate('eventsCatalog.soldOutStatus'))}</span>
    `
    : `
      <span data-i18n="eventsCatalog.startingFrom" class="text-[10px] text-neutral-500 dark:text-dark-muted uppercase tracking-widest block font-mono">${escapeHtml(translate('eventsCatalog.startingFrom'))}</span>
      <span class="font-display text-2xl leading-none text-neutral-950 dark:text-soft-white tracking-wide">${escapeHtml(m.priceText)}</span>
    `;

  const actionCta = m.isSoldOut
    ? `<button disabled data-i18n="eventsCatalog.ctaSold" class="ag-chamfer-cta px-4 py-2 bg-neutral-100 dark:bg-white/5 text-neutral-400 dark:text-dark-muted font-mono text-[11px] font-bold uppercase tracking-wider cursor-not-allowed">${escapeHtml(translate('eventsCatalog.ctaSold'))}</button>`
    : m.isPaused
    ? `<a href="/events/${ev.id}" class="ag-chamfer-cta inline-flex items-center gap-1 px-4 py-2 bg-neutral-900 dark:bg-white/10 hover:bg-electric-magenta dark:hover:bg-electric-magenta text-white font-mono text-[11px] font-bold uppercase tracking-wider transition-colors"><span data-i18n="eventsCatalog.ctaView">${escapeHtml(translate('eventsCatalog.ctaView'))}</span><span aria-hidden="true">→</span></a>`
    : `<a href="/events/${ev.id}" class="ag-chamfer-cta inline-flex items-center gap-1 px-4 py-2 bg-electric-magenta hover:bg-[#b83f7d] hover:shadow-magenta-glow text-white font-mono text-[11px] font-bold uppercase tracking-wider hover:-translate-y-0.5 active:translate-y-0 transition-all"><span data-i18n="eventsCatalog.ctaWar">${escapeHtml(translate('eventsCatalog.ctaWar'))}</span><span aria-hidden="true">→</span></a>`;

  return `
    <article
      class="event-card ag-razor-card group flex flex-col ${m.isSoldOut ? 'is-sold-out opacity-90 hover:opacity-100' : 'hover:-translate-y-1'}"
      data-event-id="${ev.id}"
      data-search-text="${escapeHtml(`${ev.nama_event} ${ev.artis} ${ev.alamat} ${ev.kota || ''} ${ev.genre || ''}`.toLowerCase())}"
    >
      <div class="ag-razor-card-inner flex flex-col flex-1 overflow-hidden">
        <!-- 16:10 Poster Frame -->
        <div class="relative w-full aspect-[16/10] overflow-hidden bg-neutral-900">
          <a href="/events/${ev.id}" class="block w-full h-full">
            <img
              src="${escapeHtml(m.posterUrl)}"
              alt="${escapeHtml(ev.nama_event)}"
              class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 contrast-105 ${m.isSoldOut ? 'grayscale-[40%] brightness-90' : 'brightness-95 dark:brightness-90'}"
              loading="lazy"
            />
            <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/35"></div>
          </a>
          ${renderRegMarks()}

          <!-- Top Strip (pr-5 keeps Status clear of the 14px top-right bevel) -->
          <div class="absolute inset-x-0 top-0 z-10 p-3.5 pr-5 flex items-center justify-between gap-2 pointer-events-none">
            <span class="px-2 py-0.5 rounded-[2px] bg-black/75 backdrop-blur-sm border border-white/20 font-mono text-[10px] font-bold tracking-widest uppercase text-white">
              ${escapeHtml(m.city)}
            </span>
            ${statusBadge}
          </div>

          <!-- Bottom Strip: Sharp Date Stamp + Genre/Promoter + Wishlist -->
          <div class="absolute inset-x-0 bottom-0 z-10 p-3.5 flex items-end justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0 pointer-events-none">
              <div class="px-2 py-1 rounded-[2px] border border-white/25 bg-black/80 backdrop-blur-sm text-center leading-none shrink-0">
                <span class="block font-display text-xl text-white leading-none">${escapeHtml(m.stamp.day)}</span>
                <span class="block font-mono text-[9px] font-bold text-accent-bright tracking-widest mt-0.5">${escapeHtml(m.stamp.month)}</span>
              </div>
              <div class="font-mono text-[10px] uppercase tracking-wider leading-tight min-w-0">
                <div class="font-bold text-accent-bright truncate">${escapeHtml(m.genreLabel)}</div>
                <div class="text-white/80 truncate">${escapeHtml(m.promoterLabel)}</div>
              </div>
            </div>

            <button
              type="button"
              data-bookmark-id="${ev.id}"
              data-i18n-aria="eventsCatalog.wishlistAria"
              class="bookmark-btn w-8 h-8 rounded-[2px] bg-black/75 backdrop-blur-sm border flex items-center justify-center ${bookmarkCls} hover:text-electric-magenta hover:border-electric-magenta transition-colors z-10 shrink-0"
              aria-label="${escapeHtml(translate('eventsCatalog.wishlistAria'))}"
            >
              <svg class="w-4 h-4 pointer-events-none" fill="${bookmarkFill}" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="square" stroke-linejoin="miter" d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0112 6.5 5.5 5.5 0 0121.5 12c-2.5 4.5-9.5 9-9.5 9z" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Body -->
        <div class="p-4 sm:p-5 pb-3 flex flex-col flex-1 justify-between gap-3">
          <div>
            <div data-i18n-date="${escapeHtml(ev.tanggal_mulai)}" class="font-mono text-[11px] font-bold uppercase tracking-wider text-electric-magenta mb-1">
              ${escapeHtml(formatDateIndo(ev.tanggal_mulai, { showTime: false }))}
            </div>

            <a href="/events/${ev.id}" class="block group-hover:text-electric-magenta transition-colors">
              <h3 class="font-display text-2xl sm:text-[26px] text-neutral-950 dark:text-soft-white leading-[1.04] tracking-wide line-clamp-2">
                ${escapeHtml(ev.nama_event)}
              </h3>
            </a>

            <p class="text-sm text-neutral-800 dark:text-soft-white/90 mt-1.5 line-clamp-1 font-semibold">
              ${escapeHtml(ev.artis)}
            </p>

            <p class="text-xs font-mono text-neutral-500 dark:text-dark-muted mt-1 flex items-center gap-1.5 truncate">
              <svg class="w-3.5 h-3.5 text-electric-magenta shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="square" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <circle cx="12" cy="11" r="2.5" />
              </svg>
              <span class="truncate">${escapeHtml(ev.alamat)}</span>
            </p>
          </div>

          <div class="space-y-1 pt-1">
            <div class="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-neutral-500 dark:text-dark-muted">
              <span data-i18n="eventsCatalog.quotaFilled">${escapeHtml(translate('eventsCatalog.quotaFilled'))}</span>
              <span class="font-bold ${m.isAlmostSold ? 'text-electric-magenta dark:text-accent-bright' : 'text-neutral-950 dark:text-soft-white'}">${m.soldPct}%</span>
            </div>
            <div class="w-full h-[3px] bg-neutral-200 dark:bg-white/10 overflow-hidden">
              <div class="h-full ${m.isSoldOut ? 'bg-neutral-400 dark:bg-white/30' : 'bg-electric-magenta'}" style="width: ${m.soldPct}%;"></div>
            </div>
          </div>
        </div>

        <!-- Perforated Hairline -->
        <div class="px-4 sm:px-5">
          <div class="ag-perf-rule"></div>
        </div>

        <!-- Sharp Ticket Stub Footer -->
        <div class="px-4 sm:px-5 pt-2.5 pb-4 flex items-center justify-between gap-3">
          <div>
            ${priceBlock}
          </div>
          ${actionCta}
        </div>
      </div>
    </article>
  `;
}
