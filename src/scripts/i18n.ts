import { t, translations, type Language, type TranslationKey } from '../i18n/translations';

const STORAGE_KEY = 'afterglow_lang';
const DEFAULT_LANG: Language = 'id';

export function getStoredLanguage(): Language {
  if (typeof window === 'undefined') return DEFAULT_LANG;
  try {
    const stored = localStorage.getItem(STORAGE_KEY) as Language | null;
    if (stored === 'id' || stored === 'en') {
      return stored;
    }
  } catch {
    // Local storage unavailable
  }
  return DEFAULT_LANG;
}

export function translate(
  key: TranslationKey,
  params?: Record<string, string | number>,
  langOverride?: Language
): string {
  const lang = langOverride ?? getStoredLanguage();
  return t(key, params ?? {}, lang);
}

const API_ERROR_EN_PATTERNS: Array<[RegExp, string]> = [
  [/token.*kedaluwarsa|sesi.*habis|silakan.*login/i, 'Your session has expired. Please sign in again.'],
  [/otp.*tidak valid|otp.*salah|kode otp.*salah/i, 'Invalid verification OTP code.'],
  [/otp.*kedaluwarsa|otp.*expired/i, 'OTP code has expired. Please request a new one.'],
  [/email.*wajib|format email/i, 'Please enter a valid email address.'],
  [/kuota.*habis|stok.*habis|tiket.*habis/i, 'Ticket quota for this category is sold out.'],
  [/melebihi batas.*maksimal|maksimal.*per transaksi/i, 'Quantity exceeds the maximum limit per transaction.'],
  [/voucher.*tidak ditemukan|kode voucher.*tidak valid/i, 'Promo voucher code was not found or is invalid.'],
  [/voucher.*kedaluwarsa|sudah habis/i, 'Promo voucher has expired or reached its usage limit.'],
  [/pin.*salah|pin.*tidak cocok/i, 'Incorrect Gate Scanner PIN for this concert.'],
  [/tiket.*sudah digunakan|sudah dipindai|already used/i, 'This ticket has already been scanned at the gate.'],
  [/tiket.*tidak ditemukan/i, 'Ticket code was not found for this concert.'],
  [/dilarang|tidak memiliki akses|akses ditolak|forbidden/i, 'You do not have permission to perform this action.'],
  [/order.*tidak ditemukan/i, 'Order was not found.'],
  [/sudah dibatalkan/i, 'This order or item has already been cancelled.'],
  [/cooldown.*72/i, 'Bank account changes are under a 72-hour security cooldown.'],
  [/tidak dapat terhubung ke server/i, 'Unable to connect to the server. Check your internet connection.'],
];

export function localizeApiError(rawMsg: unknown, fallbackKey: TranslationKey = 'common.errorGeneric'): string {
  const msg = typeof rawMsg === 'string' ? rawMsg.trim() : '';
  if (!msg) return translate(fallbackKey);
  if (getStoredLanguage() !== 'en') return msg;
  for (const [pattern, enText] of API_ERROR_EN_PATTERNS) {
    if (pattern.test(msg)) return enText;
  }
  return msg;
}

export function applyLanguage(lang: Language, targetDoc: Document = document): void {
  if (typeof document === 'undefined') return;

  targetDoc.documentElement.lang = lang;
  targetDoc.documentElement.setAttribute('data-lang', lang);

  const dict = translations[lang] || translations[DEFAULT_LANG];

  // 1. Text content replacement
  targetDoc.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n') as TranslationKey | null;
    if (key && dict[key]) {
      el.textContent = dict[key];
    }
  });

  // 2. HTML content replacement (for tags with line breaks <br /> or special styling)
  targetDoc.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
    const key = el.getAttribute('data-i18n-html') as TranslationKey | null;
    if (key && dict[key]) {
      el.innerHTML = dict[key];
    }
  });

  // 3. Placeholder replacement
  targetDoc.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder') as TranslationKey | null;
    if (key && dict[key]) {
      el.placeholder = dict[key];
    }
  });

  // 4. Aria label & title attribute replacement
  targetDoc.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((el) => {
    const key = el.getAttribute('data-i18n-aria') as TranslationKey | null;
    if (key && dict[key]) {
      el.setAttribute('aria-label', dict[key]);
    }
  });

  targetDoc.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    const key = el.getAttribute('data-i18n-title') as TranslationKey | null;
    if (key && dict[key]) {
      el.setAttribute('title', dict[key]);
    }
  });

  // 5. Update Switcher Buttons UI state
  targetDoc.querySelectorAll<HTMLElement>('[data-lang-btn]').forEach((btn) => {
    const targetLang = btn.getAttribute('data-lang-btn');
    const isActive = targetLang === lang;
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');

    if (isActive) {
      btn.classList.add('bg-electric-magenta', 'text-white', 'shadow-sm');
      btn.classList.remove('text-neutral-500', 'dark:text-muted-gray', 'hover:text-neutral-900', 'dark:hover:text-soft-white');
    } else {
      btn.classList.remove('bg-electric-magenta', 'text-white', 'shadow-sm');
      btn.classList.add('text-neutral-500', 'dark:text-muted-gray', 'hover:text-neutral-900', 'dark:hover:text-soft-white');
    }
  });

  if (targetDoc === document) {
    window.dispatchEvent(
      new CustomEvent('afterglow:langchange', {
        detail: { lang, dict },
      })
    );
  }
}

export function setLanguage(lang: Language): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Local storage unavailable
  }
  applyLanguage(lang);
}

const LANG_TRANSITION_DURATION_MS = 850;
const LANG_SWEEP_EASING = 'cubic-bezier(0.65, 0, 0.35, 1)';

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition: () => void;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void | Promise<void>) => ViewTransitionLike;
};

let activeLangTransition: ViewTransitionLike | null = null;
let activeLangAnimations: Animation[] = [];

function cleanupLangTransitionArtifacts(): void {
  activeLangAnimations.forEach((anim) => anim.cancel());
  activeLangAnimations = [];
  activeLangTransition = null;

  if (typeof document === 'undefined') return;
  document.documentElement.classList.remove('lang-spotlight-transition');
  document.getElementById('lang-spotlight-rim')?.classList.add('hidden');
}

export function switchLanguageWithTransition(lang: Language): void {
  if (typeof document === 'undefined') return;
  if (lang === getStoredLanguage()) return;

  const root = document.documentElement;
  const docWithVT = document as DocumentWithViewTransition;
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reducedMotion || typeof docWithVT.startViewTransition !== 'function') {
    setLanguage(lang);
    return;
  }

  if (activeLangTransition) {
    try {
      activeLangTransition.skipTransition();
    } catch {}
    cleanupLangTransitionArtifacts();
  }

  const spotlightRim = document.getElementById('lang-spotlight-rim');
  root.classList.add('lang-spotlight-transition');

  const transition = docWithVT.startViewTransition(() => {
    if (spotlightRim) {
      spotlightRim.classList.remove('hidden');
    }
    setLanguage(lang);
  });

  activeLangTransition = transition;

  transition.ready
    .then(() => {
      if (activeLangTransition !== transition) return;

      const rootAnim = root.animate(
        [
          { clipPath: 'polygon(-20% 0%, 0% 0%, -18% 100%, -20% 100%)' },
          { clipPath: 'polygon(-20% 0%, 120% 0%, 102% 100%, -20% 100%)' },
        ],
        {
          duration: LANG_TRANSITION_DURATION_MS,
          easing: LANG_SWEEP_EASING,
          pseudoElement: '::view-transition-new(root)',
          fill: 'forwards',
        }
      );
      activeLangAnimations.push(rootAnim);

      if (spotlightRim) {
        try {
          const rimAnim = root.animate(
            [
              {
                clipPath: 'polygon(-12% 0%, 4% 0%, -18% 100%, -34% 100%)',
                opacity: 0.72,
                offset: 0,
              },
              {
                opacity: 0.58,
                offset: 0.75,
              },
              {
                clipPath: 'polygon(114% 0%, 130% 0%, 108% 100%, 92% 100%)',
                opacity: 0,
                offset: 1,
              },
            ],
            {
              duration: LANG_TRANSITION_DURATION_MS,
              easing: LANG_SWEEP_EASING,
              pseudoElement: '::view-transition-new(afterglow-lang-rim)',
              fill: 'forwards',
            }
          );
          activeLangAnimations.push(rimAnim);
        } catch {
          // Graceful fallback if pseudo-element isn't captured on this browser
        }
      }
    })
    .catch(() => {
      cleanupLangTransitionArtifacts();
    });

  transition.finished.finally(() => {
    if (activeLangTransition === transition) {
      cleanupLangTransitionArtifacts();
    }
  });
}

export function setupI18n(): void {
  const currentLang = getStoredLanguage();
  applyLanguage(currentLang, document);

  document.querySelectorAll<HTMLElement>('[data-lang-btn]').forEach((btn) => {
    if (btn.dataset.langBound === '1') return;
    btn.dataset.langBound = '1';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const targetLang = btn.getAttribute('data-lang-btn') as Language | null;
      if (targetLang && (targetLang === 'id' || targetLang === 'en')) {
        switchLanguageWithTransition(targetLang);
      }
    });
  });
}

if (typeof document !== 'undefined') {
  document.addEventListener('astro:before-preparation', () => {
    if (activeLangTransition) {
      try {
        activeLangTransition.skipTransition();
      } catch {}
      cleanupLangTransitionArtifacts();
    }
  });
  document.addEventListener('astro:before-swap', (ev: any) => {
    const newDoc: Document | undefined = ev?.newDocument;
    if (!newDoc) return;
    applyLanguage(getStoredLanguage(), newDoc);
  });
  document.addEventListener('astro:page-load', setupI18n);
}
