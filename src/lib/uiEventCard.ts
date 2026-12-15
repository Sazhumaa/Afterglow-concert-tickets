/**
 * Shared client-side renderer for `.ev-clean-card` (List & Grid modes).
 * Designed for Organizer Daftar Konser (Phase 1) and reusable by Admin Event Curation (Phase 2).
 */
import { escapeHtml } from './formatters';
import { renderDotMeta, renderProgressBar, renderStatusTag } from './ui';

export interface EventCardRenderInput {
  eventId: number | string;
  title: string;
  titleBtnAttrs?: string;
  posterUrl?: string;
  posterInitials: string;
  statusState: string;
  statusLabel: string;
  overlayBadgeCls?: '' | 'is-ok' | 'is-warn' | 'is-danger';
  isPaused?: boolean;
  pausedOverlayLabel?: string;
  pausedTagLabel?: string;
  extraStatusTagsHtml?: string;
  metaParts: string[];
  listSubLine: string;
  gridSubLine: string;
  fullSubTitle?: string;
  noteHtml?: string;
  sold: number;
  total: number;
  pct: number;
  barState?: '' | 'is-almost' | 'is-ok' | 'is-full';
  priceLabel: string;
  actionsHtml: string;
  expandedPanelHtml?: string;
}

export function renderEventCard(input: EventCardRenderInput): string {
  const posterImg = input.posterUrl
    ? `<img src="${escapeHtml(input.posterUrl)}" alt="${escapeHtml(input.title)}" loading="lazy" onerror="this.remove();" />`
    : '';
  const overlayCls = input.overlayBadgeCls ? ` ${input.overlayBadgeCls}` : '';
  const pausedOverlay = input.isPaused
    ? `<span class="ev-ov-badge is-warn">${escapeHtml(input.pausedOverlayLabel || 'DIJEDA')}</span>`
    : '';
  const pausedTag =
    input.isPaused && input.pausedTagLabel
      ? renderStatusTag(input.pausedTagLabel, 'warn')
      : '';
  const titleAttrs = input.titleBtnAttrs ? ` ${input.titleBtnAttrs}` : '';
  const subTitle = input.fullSubTitle ?? input.listSubLine;

  return `
          <article class="ev-clean-card" data-ev-card="${escapeHtml(String(input.eventId))}">
            <div class="ev-clean-row">
              <div class="ev-poster-frame">
                <span class="ev-poster-fallback">${escapeHtml(input.posterInitials)}</span>
                ${posterImg}
                <div class="ev-poster-overlay">
                  <div class="ev-poster-badges">
                    <span class="ev-ov-badge${overlayCls}"><i></i>${escapeHtml(input.statusLabel)}</span>
                    ${pausedOverlay}
                  </div>
                  <span class="ev-ov-id">#${escapeHtml(String(input.eventId))}</span>
                </div>
              </div>
              <div class="ev-body-col min-w-0">
                <div class="ev-meta-line">
                  ${renderDotMeta(input.statusLabel, input.statusState)}
                  ${pausedTag}
                  ${input.extraStatusTagsHtml ?? ''}
                  ${input.metaParts.map((m) => `<span>·</span><span>${escapeHtml(m)}</span>`).join('')}
                </div>
                <button type="button"${titleAttrs} class="ev-title-btn" title="${escapeHtml(input.title)}">${escapeHtml(input.title)}</button>
                <div class="ev-sub-line ev-sub-list">${escapeHtml(input.listSubLine)}</div>
                <div class="ev-sub-line ev-sub-grid" title="${escapeHtml(subTitle)}">${escapeHtml(input.gridSubLine)}</div>
                ${input.noteHtml ?? ''}
              </div>
              <div class="ev-quota-col">
                <div class="ev-quota-top">
                  <span><strong style="color:var(--ink);">${input.sold.toLocaleString('id-ID')}</strong><span style="color:var(--subtle);"> / ${input.total.toLocaleString('id-ID')} · ${input.pct}%</span></span>
                  <strong class="ev-price-inline">${escapeHtml(input.priceLabel)}</strong>
                </div>
                ${renderProgressBar(input.pct, input.barState ?? '', 4)}
              </div>
              <div class="ev-actions-col">
                ${input.actionsHtml}
              </div>
            </div>
            ${input.expandedPanelHtml ?? ''}
          </article>`;
}
