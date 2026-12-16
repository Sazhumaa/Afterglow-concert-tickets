/**
 * Shared client-side HTML string renderers for AFTERGLOW Studio UI Kit.
 * Mirrors the exact DOM tags, class names, and attributes of `src/components/ui/*.astro`
 * so SSR initial paint and post-fetch JS re-renders stay 100% consistent.
 *
 * Keep this module lightweight: NEVER import heavy libraries (e.g. qrcode-generator) here.
 */
import { escapeHtml } from './formatters';
import { EMPTY_STATE_ICONS, ROW_NUM_NOTCH_PATH, type EmptyStateIconKey } from '../components/ui/icons';
import type { StatCardConfig, TagTone } from '../components/ui/types';

export type { EmptyStateIconKey, StatCardConfig, TagTone };

export type EmptyStateTone = 'default' | 'accent' | 'ok' | 'warn';
export type EmptyStateDensity = 'card' | 'compact' | 'inline' | 'row';

export interface EmptyStateOptions {
  icon?: EmptyStateIconKey;
  title: string;
  description: string;
  tone?: EmptyStateTone;
  density?: EmptyStateDensity;
  /** Pre-escaped button / anchor HTML rendered below the message */
  actionHtml?: string;
}

export function renderStatCard(k: StatCardConfig): string {
  const isCompact = k.variant === 'compact';
  const isHero = k.variant === 'hero' || Boolean(k.hero);
  const styleParts: string[] = [];
  if (k.accent) styleParts.push(`--st-accent:${k.accent}`);
  if (k.tagInk) styleParts.push(`--st-tag-ink:${k.tagInk}`);
  if (k.metaInk) styleParts.push(`--st-meta-ink:${k.metaInk}`);
  const styleAttr = styleParts.length > 0 ? ` style="${styleParts.join(';')};"` : '';
  const svgBody = k.iconSvgBody || (k.iconPath ? `<path d="${k.iconPath}"/>` : '');
  const watermark = svgBody
    ? `<svg class="studio-stat-de__watermark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svgBody}</svg>`
    : '';
  const valIdAttr = k.valueId ? ` id="${escapeHtml(k.valueId)}"` : '';
  const valStyleAttr = k.valueStyle ? ` style="${k.valueStyle}"` : '';
  const valContent = k.valueSkeletonHtml ?? escapeHtml(String(k.value ?? ''));
  const subIdAttr = k.subId ? ` id="${escapeHtml(k.subId)}"` : '';
  const subTitleAttr = k.subTitle ? ` title="${escapeHtml(k.subTitle)}"` : '';
  const metaIdAttr = k.metaId ? ` id="${escapeHtml(k.metaId)}"` : '';
  const metaStyleAttr = k.metaStyle ? ` style="${k.metaStyle}"` : '';
  const footRight = k.ctaLabel
    ? `<button type="button"${k.ctaId ? ` id="${escapeHtml(k.ctaId)}"` : ''} class="studio-stat-de__cta">${escapeHtml(k.ctaLabel)}</button>`
    : `<em${metaIdAttr} class="studio-stat-de__meta"${metaStyleAttr}>${escapeHtml(k.meta ?? '')}</em>`;

  return `
        <article class="studio-stat-de${isCompact ? ' is-compact' : ''}${isHero ? ' is-hero' : ''}"${styleAttr}>
          <div class="studio-stat-de__glow" aria-hidden="true"></div>
          ${watermark}
          <div class="studio-stat-de__top">
            <span class="studio-stat-de__tag">${escapeHtml(k.tag)}</span>
            <span class="studio-stat-de__label">${escapeHtml(k.label)}</span>
          </div>
          <strong${valIdAttr} class="studio-stat-de__val"${valStyleAttr}>${valContent}</strong>
          <div class="studio-stat-de__foot">
            <span${subIdAttr}${subTitleAttr}>${escapeHtml(k.sub ?? '')}</span>
            ${footRight}
          </div>
        </article>`;
}

export function renderStatCardGrid(items: StatCardConfig[]): string {
  return items.map(renderStatCard).join('');
}

export function renderStatusTag(
  text: string,
  tone: TagTone = '',
  opts: { extraClass?: string; style?: string } = {}
): string {
  const toneCls = tone ? ` studio-status-tag--${tone}` : '';
  const extraCls = opts.extraClass ? ` ${opts.extraClass}` : '';
  const styleAttr = opts.style ? ` style="${opts.style}"` : '';
  return `<span class="studio-status-tag${toneCls}${extraCls}"${styleAttr}>${escapeHtml(text)}</span>`;
}

export function renderDotMeta(text: string, state?: string): string {
  const stateAttr = state ? ` data-state="${escapeHtml(state)}"` : '';
  return `<span class="studio-dot-meta"${stateAttr}><i></i>${escapeHtml(text)}</span>`;
}

/**
 * Quiet, zero-padded Mini-Notch table index badge (01, 02, ...).
 * Echoes the ticket-stub aesthetic without stealing focus from table data.
 */
export function renderRowNum(index: number, wide?: boolean): string {
  const safe = Math.max(1, Math.floor(Number(index) || 1));
  const num = String(safe).padStart(2, '0');
  const isWide = wide ?? safe >= 100;
  return `<span class="studio-row-num${isWide ? ' is-wide' : ''}" aria-hidden="true"><svg viewBox="0 0 28 22" preserveAspectRatio="none"><path d="${ROW_NUM_NOTCH_PATH}"/></svg><span>${num}</span></span>`;
}

export function renderEmptyIcon(icon: EmptyStateIconKey, size = 20): string {
  const body = EMPTY_STATE_ICONS[icon] || EMPTY_STATE_ICONS.inbox;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function renderEmptyState(opts: EmptyStateOptions): string {
  const toneCls = opts.tone && opts.tone !== 'default' ? ` is-${opts.tone}` : '';
  const density = opts.density || 'compact';
  const iconSize = density === 'card' ? 26 : density === 'inline' ? 16 : 20;
  const iconHtml = opts.icon
    ? `<span class="studio-empty__icon" aria-hidden="true">${renderEmptyIcon(opts.icon, iconSize)}</span>`
    : '';
  const bodyHtml = `<div class="studio-empty__body"><strong class="studio-empty__title">${escapeHtml(opts.title)}</strong><p class="studio-empty__desc">${escapeHtml(opts.description)}</p></div>`;
  const actHtml = opts.actionHtml ? `<div class="studio-empty__actions">${opts.actionHtml}</div>` : '';
  return `<div class="studio-empty studio-empty--${density}${toneCls}">${iconHtml}${bodyHtml}${actHtml}</div>`;
}

export function renderEmptyRow(
  colspan: number,
  opts: Omit<EmptyStateOptions, 'density'> & { cellClass?: string }
): string {
  const { cellClass = 'py-8 text-center', ...rest } = opts;
  return `<tr><td colspan="${colspan}" class="${cellClass}">${renderEmptyState({
    ...rest,
    density: 'row',
  })}</td></tr>`;
}

export function renderTableFoot(summaryHtml: string, actionsHtml = ''): string {
  return `<span>${summaryHtml}</span>${actionsHtml}`;
}

export function renderProgressBar(
  pct: number,
  stateClass: '' | 'is-almost' | 'is-ok' | 'is-full' = '',
  heightPx?: number
): string {
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const styleAttr = heightPx ? ` style="height:${heightPx}px;"` : '';
  const cls = stateClass ? ` class="${stateClass}"` : '';
  return `<div class="studio-progress"${styleAttr}><i${cls} style="width:${clamped}%;"></i></div>`;
}

export function renderStackedBar(
  segments: Array<{ pct: number; cls?: string; color?: string; title?: string }>
): string {
  const inner = segments
    .map((seg) => {
      const w = Math.max(0, Math.min(100, Number(seg.pct) || 0)).toFixed(2);
      const clsAttr = seg.cls ? ` class="${escapeHtml(seg.cls)}"` : '';
      const bgPart = seg.color ? `background:${escapeHtml(seg.color)};` : '';
      const titleAttr = seg.title ? ` title="${escapeHtml(seg.title)}"` : '';
      return `<i${clsAttr} style="width:${w}%;${bgPart}"${titleAttr}></i>`;
    })
    .join('');
  return `<div class="studio-stacked-bar">${inner}</div>`;
}

export function renderAllocRibbonContent(
  segments: Array<{ label: string; color: string; valueText: string; pct?: number; title?: string }>
): { legendHtml: string; barHtml: string } {
  const legendHtml = segments
    .map(
      (s) =>
        `<span class="fin-alloc-item"><i style="background:${escapeHtml(s.color)};"></i>${escapeHtml(s.label)} <b>${escapeHtml(s.valueText)}</b></span>`
    )
    .join('');

  const activeBars = segments.filter((s) => (s.pct ?? 0) > 0);
  const barHtml =
    activeBars.length === 0
      ? `<i style="width:100%;background:var(--rule);"></i>`
      : activeBars
          .map((s) => {
            const w = Math.max(0, Math.min(100, Number(s.pct) || 0)).toFixed(2);
            const titleAttr = s.title ? ` title="${escapeHtml(s.title)}"` : '';
            return `<i style="width:${w}%;background:${escapeHtml(s.color)};"${titleAttr}></i>`;
          })
          .join('');

  return { legendHtml, barHtml };
}
