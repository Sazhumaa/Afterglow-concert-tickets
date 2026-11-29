/**
 * AFTERGLOW Lightweight Scroll Reveal Observer
 * Uses native IntersectionObserver (zero external dependencies)
 */
let activeRevealObserver: IntersectionObserver | null = null;
let scrollFallbackHandler: (() => void) | null = null;
let scrollCheckRaf: number | null = null;

export function disconnectScrollObserver(): void {
  if (activeRevealObserver) {
    activeRevealObserver.disconnect();
    activeRevealObserver = null;
  }
  if (scrollFallbackHandler) {
    window.removeEventListener('scroll', scrollFallbackHandler);
    scrollFallbackHandler = null;
  }
  if (scrollCheckRaf !== null) {
    cancelAnimationFrame(scrollCheckRaf);
    scrollCheckRaf = null;
  }
}

export function revealInViewportNow(): void {
  const elements = document.querySelectorAll<HTMLElement>('[data-animate^="reveal"]:not(.is-visible)');
  const thresholdY = window.innerHeight + 80;
  elements.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < thresholdY) {
      el.classList.add('is-visible');
      activeRevealObserver?.unobserve(el);
    }
  });
  if (document.querySelectorAll('[data-animate^="reveal"]:not(.is-visible)').length === 0) {
    disconnectScrollObserver();
  }
}

export function initScrollObserver(): void {
  disconnectScrollObserver();

  const elements = document.querySelectorAll<HTMLElement>('[data-animate^="reveal"]');
  if (!elements.length) return;

  // Reveal elements already above or inside the viewport synchronously to prevent pop-in flicker
  revealInViewportNow();

  const remaining = document.querySelectorAll<HTMLElement>('[data-animate^="reveal"]:not(.is-visible)');
  if (!remaining.length) return;

  activeRevealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          // Unobserve once animated to keep CPU load zero
          activeRevealObserver?.unobserve(entry.target);
        }
      });
      if (document.querySelectorAll('[data-animate^="reveal"]:not(.is-visible)').length === 0) {
        disconnectScrollObserver();
      }
    },
    {
      threshold: 0,
      rootMargin: '0px 0px 80px 0px',
    }
  );

  remaining.forEach((el) => activeRevealObserver?.observe(el));

  // Lightweight passive scroll fallback; auto-removes itself once all sections are revealed
  scrollFallbackHandler = () => {
    if (scrollCheckRaf !== null) return;
    scrollCheckRaf = requestAnimationFrame(() => {
      scrollCheckRaf = null;
      revealInViewportNow();
    });
  };
  window.addEventListener('scroll', scrollFallbackHandler, { passive: true });
}

type ShutterWindow = Window & {
  __afterglowShutterPendingReveal?: boolean;
};

function isShutterHoldingReveal(): boolean {
  return Boolean(
    (window as ShutterWindow).__afterglowShutterPendingReveal ||
      document.documentElement.hasAttribute('data-intro-loading')
  );
}

// Re-initialize on Astro ClientRouter page navigation
if (typeof window !== 'undefined') {
  document.addEventListener('astro:before-swap', disconnectScrollObserver);

  document.addEventListener('astro:after-swap', () => {
    if (isShutterHoldingReveal()) return;
    revealInViewportNow();
  });

  document.addEventListener('astro:page-load', () => {
    if (isShutterHoldingReveal()) return;
    initScrollObserver();
  });

  window.addEventListener('afterglow:shutter-reveal', () => {
    initScrollObserver();
  });
}
