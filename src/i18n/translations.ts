import { adminEn, adminId } from './modules/admin';
import { buyerEn, buyerId } from './modules/buyer';
import { commonEn, commonId } from './modules/common';
import { landingEn, landingId } from './modules/landing';
import { organizerEn, organizerId } from './modules/organizer';
import { scannerEn, scannerId } from './modules/scanner';

export type Language = 'id' | 'en';

export const translations = {
  id: {
    ...landingId,
    ...commonId,
    ...buyerId,
    ...scannerId,
    ...organizerId,
    ...adminId,
  },
  en: {
    ...landingEn,
    ...commonEn,
    ...buyerEn,
    ...scannerEn,
    ...organizerEn,
    ...adminEn,
  },
} as const;

export type TranslationKey = keyof typeof translations.id;

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, k) =>
    params[k] !== undefined && params[k] !== null ? String(params[k]) : ''
  );
}

export function t(
  key: TranslationKey,
  langOrParams: Language | Record<string, string | number> = 'id',
  maybeLang?: Language
): string {
  const isLangArg = langOrParams === 'id' || langOrParams === 'en';
  const lang: Language = isLangArg ? langOrParams : maybeLang ?? 'id';
  const params = isLangArg ? undefined : langOrParams;
  const dict = translations[lang] || translations.id;
  const raw = dict[key] ?? translations.id[key] ?? key;
  return interpolate(raw, params);
}
