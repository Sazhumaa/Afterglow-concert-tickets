/**
 * Shared crisp SVG icon primitives (24x24 viewBox, stroke="currentColor").
 * Centralizes inline SVG paths used across Organizer & future Admin UI components.
 */

export const ROW_NUM_NOTCH_PATH =
  'M 5 0.5 H 23 A 4.5 4.5 0 0 1 27.5 5 V 8 A 3 3 0 0 0 27.5 14 V 17 A 4.5 4.5 0 0 1 23 21.5 H 5 A 4.5 4.5 0 0 1 0.5 17 V 14 A 3 3 0 0 0 0.5 8 V 5 A 4.5 4.5 0 0 1 5 0.5 Z';

/** Multi-primitive SVG inner markup for `.studio-stat-de__watermark` (stroke-width="1.4") */
export const STUDIO_WATERMARK_ICONS = {
  gross: '<path d="M3 17l6-6 4 4 8-10m-7 0h7v7"/>',
  balance: '<path d="M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h15V8m0 4h-5v4h5"/>',
  concerts: '<path d="M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5h3"/>',
  tickets: '<path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM15 5v2m0 4v2m0 4v2"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/>',
  checkCircle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  ticketAlt: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  scanFrame: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
  hourglass: '<path d="M5 22h14M5 2h14M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
  tag: '<path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z M7 7h.01"/>',
  warning: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z M12 9v4 M12 17h.01"/>',
  calendarX: '<path d="M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M10 14l4 4 M14 14l-4 4"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z M8 10h8 M8 14h6"/>',
  shieldCheck: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z M9 12l2 2 4-4"/>',
  trendUp: '<path d="M22 7 13.5 15.5 8.5 10.5 2 17 M16 7h6v6"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18 M16 10a4 4 0 0 1-8 0"/>',
  checkCircleSingle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14 M22 4 12 14.01 9 11.01"/>',
  refund: '<path d="M3 10h10a8 8 0 0 1 8 8v2M3 10l6 6m-6-6 6-6"/>',
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/>',
} as const;

/** Multi-primitive SVG inner markup for sidebar navigation (stroke-width="2") */
export const STUDIO_NAV_ICONS = {
  pulse: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 12h4l3-7 4 14 3-7h4" />',
  tickets: '<path stroke-linecap="round" stroke-linejoin="round" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />',
  tag: '<path stroke-linecap="round" stroke-linejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" />',
  bars: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 17v-6m4 6V7m4 10v-3M5 20h14a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v14a1 1 0 001 1z" />',
  qr: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />',
  coin: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />',
  shield: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />',
  refund: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />',
  card: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />',
  users: '<path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />',
  alert: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01M10.29 3.86l-7.4 12.82A1.75 1.75 0 004.41 19.3h15.18a1.75 1.75 0 001.52-2.62l-7.4-12.82a1.75 1.75 0 00-3.42 0z" />',
  terminal: '<path stroke-linecap="round" stroke-linejoin="round" d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />',
} as const;

/**
 * Semantic 24x24 stroke icons for context-matched empty states across public & console UI.
 * Reuses existing primitives where identical to keep bundle weight minimal.
 */
export const EMPTY_STATE_ICONS = {
  // Zero States (Concert / Stage / Commerce)
  stageSpotlight:
    '<path d="M4 20h16"/><path d="M7 20l3-9h4l3 9"/><path d="M12 3v3M5.5 5.5l2 2M18.5 5.5l-2 2"/><circle cx="12" cy="9.5" r="1.5"/>',
  ticketStub: STUDIO_WATERMARK_ICONS.ticketAlt,
  ticketLayers:
    '<path d="M4 10a2 2 0 0 1 0 4v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2a2 2 0 0 1 0-4V8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2Z"/><path d="M13 6v2m0 3v2m0 3v2"/>',
  promoTag: STUDIO_WATERMARK_ICONS.tag,
  receipt: STUDIO_WATERMARK_ICONS.receipt,
  walletEmpty: STUDIO_WATERMARK_ICONS.wallet,
  ledgerEmpty:
    '<path d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M8 8h8M8 12h5M8 16h3"/>',
  hourglass: STUDIO_WATERMARK_ICONS.hourglass,
  heartOutline:
    '<path d="M4.318 6.318a4.5 4.5 0 0 0 0 6.364L12 20.364l7.682-7.682a4.5 4.5 0 0 0-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 0 0-6.364 0Z"/>',
  heartBookmark:
    '<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/><path d="M12 7.5v5M9.5 10h5"/>',
  scanFrame: STUDIO_WATERMARK_ICONS.scanFrame,
  scanGate: STUDIO_NAV_ICONS.qr,
  doorGate:
    '<path d="M4 21h16M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M14 12h.01"/>',
  clockPulse:
    '<circle cx="12" cy="12" r="9"/><path d="M7.5 12h2l1.2-2.5 2 5 1.3-2.5h2.5"/>',
  activityPulse: '<path d="M3 12h4l2.5-5 4 10 2.5-5h5"/>',
  barChartOff:
    '<path d="M4 20h16M7 16v-4M12 16v-7M17 16v-2"/><path d="M4 4l16 16" opacity="0.55"/>',
  donutEmpty:
    '<circle cx="12" cy="12" r="8" stroke-dasharray="3.5 3"/><circle cx="12" cy="12" r="4"/>',
  barsEmpty: '<rect x="3" y="9" width="18" height="6" rx="2" stroke-dasharray="3 2.5"/>',
  trophyStage:
    '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/>',
  terminalLog: STUDIO_NAV_ICONS.terminal,
  mailInbox:
    '<path d="M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><path d="m22 8-10 6L2 8"/>',
  refund: STUDIO_WATERMARK_ICONS.refund,
  inbox:
    '<path d="M4 13h4l2 3h4l2-3h4"/><path d="M5 5h14l2 8v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Z"/>',
  lock:
    '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  // Filter / Search Misses
  searchOff:
    '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8.5 8.5l5 5m0-5-5 5"/>',
  searchTicket:
    '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4Z"/><circle cx="11.5" cy="12" r="2.5"/><path d="m13.5 14 2 2"/>',
  filterEmpty:
    '<path d="M3 5h18l-7 8v5l-4 2v-7Z"/><path d="M16 15l4 4m0-4-4 4"/>',
  calendarOff: STUDIO_WATERMARK_ICONS.calendarX,
  usersOff:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m17 9 4 4m0-4-4 4"/>',
  // Positive / All Clear & Warning
  shieldCheck: STUDIO_WATERMARK_ICONS.shieldCheck,
  checkCircle: STUDIO_WATERMARK_ICONS.checkCircle,
  warning: STUDIO_WATERMARK_ICONS.warning,
  userCheck:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
  clockCheck:
    '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/><path d="m16 17 2 2 3.5-3.5"/>',
  calendarCheck:
    '<path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="m9 15 2 2 4-4"/>',
  walletCheck:
    '<path d="M20 7H5a2 2 0 0 1 0-4h13v4M3 5v14a2 2 0 0 0 2 2h15V7"/><path d="m11 13 2 2 4-4"/>',
  refundCheck:
    '<path d="M3 10h10a8 8 0 0 1 8 8v1M3 10l5 5m-5-5 5-5"/><path d="m12 16 2 2 4-4"/>',
  mailCheck:
    '<path d="M22 10V8a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8"/><path d="m22 8-10 6L2 8m14 10 2 2 4-4"/>',
} as const;

export type EmptyStateIconKey = keyof typeof EMPTY_STATE_ICONS;
