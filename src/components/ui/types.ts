/**
 * Shared TypeScript contracts for AFTERGLOW Studio UI Kit.
 * Consumed by both Astro SSR components (`src/components/ui/*.astro`)
 * and client-side renderers (`src/lib/ui.ts`, `src/lib/uiEventCard.ts`).
 */

export type TagTone = 'ok' | 'warn' | 'danger' | 'info' | 'accent' | '';

export interface StatCardConfig {
  tag: string;
  label: string;
  labelI18n?: string;
  value?: string | number;
  valueId?: string;
  valueSkeletonHtml?: string;
  valueStyle?: string;
  sub?: string;
  subId?: string;
  subI18n?: string;
  subTitle?: string;
  meta?: string;
  metaId?: string;
  metaStyle?: string;
  /** Single SVG `<path d="...">` shortcut */
  iconPath?: string;
  /** Multi-primitive SVG inner markup (`<circle>`, `<polyline>`, multi-`<path>`) */
  iconSvgBody?: string;
  accent?: string;
  tagInk?: string;
  metaInk?: string;
  variant?: 'default' | 'compact' | 'hero';
  /** Alias for adding `.is-hero` (allows combining `variant: 'compact'` + `hero: true`) */
  hero?: boolean;
  ctaLabel?: string;
  ctaId?: string;
}

export interface ConsoleNavItem {
  id: string;
  href: string;
  label: string;
  labelKey?: string;
  badgeId?: string;
  /** SVG inner markup inside a 24x24 viewBox (stroke="currentColor", stroke-width="2") */
  iconSvgBody: string;
}

export interface ConsoleNavGroup {
  group: string;
  groupKey?: string;
  items: ConsoleNavItem[];
}

export interface UnderlineTabItem {
  value: string;
  label: string;
  labelKey?: string;
  count?: number | string;
  pressed?: boolean;
  dataAttrName?: string;
  btnClass?: string;
}

export interface SegmentedItem {
  label: string;
  labelKey?: string;
  value?: string | number;
  dataAttrName?: string;
  dataAttrValue?: string | number;
  pressed?: boolean;
  activeClass?: string;
}

export interface AllocSegment {
  label: string;
  color: string;
  valueText?: string;
}

export interface StepItem {
  step: number;
  label: string;
  hint: string;
  labelKey?: string;
  hintKey?: string;
  state?: 'done' | 'active' | 'pending';
}
