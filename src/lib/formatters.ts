/**
 * AFTERGLOW Formatting & URL Utilities
 * Zero external dependencies.
 */

import { getStoredLanguage, translate } from '../scripts/i18n';
import type { Language } from '../i18n/translations';

export function escapeHtml(input: unknown): string {
  const str = String(input ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Format number to Indonesian Rupiah currency format
 * e.g. 1500000 -> "Rp 1.500.000"
 */
export function formatRupiah(amount: number | string): string {
  const numeric = typeof amount === 'string' ? Number(amount) : amount;
  if (isNaN(numeric)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(numeric);
}

/**
 * Format ISO Date string to authentic Indonesian concert date
 * e.g. "2026-11-14T19:00:00Z" -> "Sabtu, 14 Nov 2026 • 19:00 WIB"
 */
export function formatDateIndo(
  dateStr: string | Date,
  options?: { showTime?: boolean; lang?: Language }
): string {
  if (!dateStr) return '-';
  const date = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
  if (isNaN(date.getTime())) return '-';

  const showTime = options?.showTime ?? true;
  const lang = options?.lang ?? getStoredLanguage();
  const locale = lang === 'en' ? 'en-US' : 'id-ID';

  const dateFormatted = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(date);

  if (!showTime) return dateFormatted;

  const timeFormatted = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(date);

  return `${dateFormatted} • ${timeFormatted} WIB`;
}

/**
 * Compact 2-part calendar stamp for sharp concert poster badges
 * e.g. "2026-10-24T19:00:00Z" -> { day: "25", month: "OKT" }
 */
export function formatDateStamp(
  dateStr: string | Date,
  lang?: Language
): { day: string; month: string } {
  if (!dateStr) return { day: '--', month: '---' };
  const date = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
  if (isNaN(date.getTime())) return { day: '--', month: '---' };

  const locale = (lang ?? getStoredLanguage()) === 'en' ? 'en-US' : 'id-ID';
  const day = new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(date);
  const month = new Intl.DateTimeFormat(locale, {
    month: 'short',
    timeZone: 'Asia/Jakarta',
  })
    .format(date)
    .replace('.', '')
    .toUpperCase();

  return { day, month };
}

/**
 * Calculate countdown time remaining in minutes and seconds
 * e.g. 845 seconds -> { minutes: 14, seconds: 5, formatted: "14:05" }
 */
export function formatCountdown(remainingSeconds: number): {
  minutes: number;
  seconds: number;
  formatted: string;
} {
  const safeSec = Math.max(0, Math.floor(remainingSeconds));
  const minutes = Math.floor(safeSec / 60);
  const seconds = safeSec % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return { minutes, seconds, formatted };
}

/**
 * Google Maps direct navigation link (zero API cost)
 */
export function getGoogleMapsUrl(alamat: string, lat?: number | null, lng?: number | null): string {
  if (lat && lng && !isNaN(lat) && !isNaN(lng)) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(alamat)}`;
}

/**
 * Google Calendar reminder generator (zero API cost)
 */
export function getGoogleCalendarUrl(
  event: {
    nama_event: string;
    tanggal_mulai: string | Date;
    tanggal_selesai?: string | Date;
    alamat: string;
    organization_name?: string;
  },
  ticket?: {
    nama_kategori?: string;
    kode_tiket?: string;
  }
): string {
  const startDate = new Date(event.tanggal_mulai);
  const endDate = event.tanggal_selesai
    ? new Date(event.tanggal_selesai)
    : new Date(startDate.getTime() + 4 * 60 * 60 * 1000); // fallback +4h

  const startIso = startDate.toISOString().replace(/-|:|\.\d\d\d/g, '');
  const endIso = endDate.toISOString().replace(/-|:|\.\d\d\d/g, '');

  const title = encodeURIComponent(`${translate('common.calPrefix')} ${event.nama_event}`);
  const loc = encodeURIComponent(event.alamat);
  const details = encodeURIComponent(
    `${translate('common.calHeader', { name: event.nama_event })}\n` +
    `${translate('common.calOrganizer', { org: event.organization_name || translate('common.calOrganizerFallback') })}\n` +
    (ticket?.nama_kategori ? `${translate('common.calCategory', { cat: ticket.nama_kategori })}\n` : '') +
    (ticket?.kode_tiket ? `${translate('common.calCode', { code: ticket.kode_tiket })}\n` : '') +
    `\n${translate('common.calReminder')}`
  );

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startIso}/${endIso}&details=${details}&location=${loc}`;
}
