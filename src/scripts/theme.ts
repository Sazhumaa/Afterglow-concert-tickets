/**
 * AFTERGLOW Theme Engine (Dark Mode & Light Mode)
 * Zero dependency, Liquid Soundwave View Transition (1200ms), localStorage persistence
 */

export type Theme = 'dark' | 'light';

export const THEME_TRANSITION_DURATION_MS = 1200;

const WAVE_VERTEX_COUNT = 64;
const WAVE_KEYFRAME_STEPS = 28;

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition: () => void;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void | Promise<void>) => ViewTransitionLike;
};

let activeThemeTransition: ViewTransitionLike | null = null;
let activeAnimations: Animation[] = [];

export function getPreferredTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  const storedTheme = localStorage.getItem('theme');
  if (storedTheme === 'dark' || storedTheme === 'light') {
    return storedTheme;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyThemeToRoot(root: HTMLElement, theme: Theme, doc: Document = document): void {
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme !== 'dark');
  const themeMeta = doc.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', theme === 'dark' ? '#140E13' : '#FAF7F9');
  }
}

export function setTheme(theme: Theme, options: { suppressTransition?: boolean } = {}): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  if (options.suppressTransition) {
    root.classList.add('theme-switching');
  }

  applyThemeToRoot(root, theme, document);
  localStorage.setItem('theme', theme);
  updateThemeToggleButtons(theme);

  if (options.suppressTransition) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => root.classList.remove('theme-switching'));
    });
  }

  // Dispatch custom event for reactive canvas / particle adjustment
  window.dispatchEvent(new CustomEvent('afterglow-theme-changed', { detail: { theme } }));
}

function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

function buildLiquidKeyframes(
  ox: number,
  oy: number,
  width: number,
  height: number
): { rootKeyframes: Keyframe[]; rimKeyframes: Keyframe[] } {
  const maxR = Math.hypot(Math.max(ox, width - ox), Math.max(oy, height - oy)) + 90;
  const rootKeyframes: Keyframe[] = [];
  const rimKeyframes: Keyframe[] = [];

  for (let step = 0; step <= WAVE_KEYFRAME_STEPS; step++) {
    const rawT = step / WAVE_KEYFRAME_STEPS;
    const p = easeInOutQuart(rawT);
    const baseR = p * maxR;
    const env = Math.sin(Math.PI * rawT);
    const rimHalf = 11 * (1 - rawT * 0.35);

    const rootCoords: string[] = [];
    const outerCoords: string[] = [];
    const innerCoords: string[] = [];

    for (let i = 0; i <= WAVE_VERTEX_COUNT; i++) {
      const idx = i % WAVE_VERTEX_COUNT;
      const theta = (idx / WAVE_VERTEX_COUNT) * Math.PI * 2;
      const wave =
        env *
        (28 * Math.sin(5 * theta + rawT * 8.0) +
          17 * Math.cos(8 * theta - rawT * 11.5) +
          10 * Math.sin(13 * theta + rawT * 6.0));
      const r = Math.max(0, baseR + wave);
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      if (i < WAVE_VERTEX_COUNT) {
        rootCoords.push(`${(ox + cos * r).toFixed(1)}px ${(oy + sin * r).toFixed(1)}px`);
      }

      const rOuter = Math.max(0, r + rimHalf);
      const rInner = Math.max(0, r - rimHalf * 0.35);
      outerCoords.push(`${(ox + cos * rOuter).toFixed(1)}px ${(oy + sin * rOuter).toFixed(1)}px`);
      innerCoords.push(`${(ox + cos * rInner).toFixed(1)}px ${(oy + sin * rInner).toFixed(1)}px`);
    }

    rootKeyframes.push({
      clipPath: `polygon(${rootCoords.join(', ')})`,
      offset: rawT,
    });

    const rimOpacity =
      rawT < 0.78 ? 0.92 - rawT * 0.25 : Math.max(0, ((1 - rawT) / 0.22) * 0.725);
    rimKeyframes.push({
      clipPath: `polygon(${outerCoords.concat(innerCoords.reverse()).join(', ')})`,
      opacity: rimOpacity,
      offset: rawT,
    });
  }

  return { rootKeyframes, rimKeyframes };
}

function cleanupThemeTransitionArtifacts(): void {
  activeAnimations.forEach((anim) => anim.cancel());
  activeAnimations = [];
  activeThemeTransition = null;

  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('theme-liquid-transition', 'theme-switching');
  document.getElementById('theme-wave-rim')?.classList.add('hidden');
}

function resolveClickOrigin(origin?: { x: number; y: number }): { x: number; y: number } {
  if (origin && Number.isFinite(origin.x) && Number.isFinite(origin.y)) {
    return origin;
  }
  return {
    x: window.innerWidth - 96,
    y: 40,
  };
}

export function toggleTheme(origin?: { x: number; y: number }): Theme {
  const root = document.documentElement;
  const current: Theme = root.classList.contains('dark') ? 'dark' : 'light';
  const next: Theme = current === 'dark' ? 'light' : 'dark';

  const docWithVT = document as DocumentWithViewTransition;
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reducedMotion || typeof docWithVT.startViewTransition !== 'function') {
    setTheme(next, { suppressTransition: true });
    return next;
  }

  // Cancel any in-flight theme transition so rapid clicks never lock up
  if (activeThemeTransition) {
    try {
      activeThemeTransition.skipTransition();
    } catch {}
    cleanupThemeTransitionArtifacts();
  }

  const { x: ox, y: oy } = resolveClickOrigin(origin);
  const waveRim = document.getElementById('theme-wave-rim');

  root.classList.add('theme-liquid-transition', 'theme-switching');

  const transition = docWithVT.startViewTransition(() => {
    if (waveRim) {
      waveRim.classList.remove('hidden');
    }
    applyThemeToRoot(root, next, document);
    localStorage.setItem('theme', next);
    updateThemeToggleButtons(next);
    window.dispatchEvent(new CustomEvent('afterglow-theme-changed', { detail: { theme: next } }));
  });

  activeThemeTransition = transition;

  transition.ready
    .then(() => {
      root.classList.remove('theme-switching');
      if (activeThemeTransition !== transition) return;

      const { rootKeyframes, rimKeyframes } = buildLiquidKeyframes(
        ox,
        oy,
        window.innerWidth,
        window.innerHeight
      );

      const rootAnim = root.animate(rootKeyframes, {
        duration: THEME_TRANSITION_DURATION_MS,
        easing: 'linear',
        pseudoElement: '::view-transition-new(root)',
        fill: 'forwards',
      });
      activeAnimations.push(rootAnim);

      if (waveRim) {
        try {
          const rimAnim = root.animate(rimKeyframes, {
            duration: THEME_TRANSITION_DURATION_MS,
            easing: 'linear',
            pseudoElement: '::view-transition-new(afterglow-wave-rim)',
            fill: 'forwards',
          });
          activeAnimations.push(rimAnim);
        } catch {
          // Graceful fallback if pseudo-element isn't captured on this browser
        }
      }
    })
    .catch(() => {
      cleanupThemeTransitionArtifacts();
    });

  transition.finished.finally(() => {
    if (activeThemeTransition === transition) {
      cleanupThemeTransitionArtifacts();
    }
  });

  return next;
}

export function updateThemeToggleButtons(theme: Theme, root: ParentNode = document): void {
  const toggleButtons = root.querySelectorAll<HTMLElement>('[data-theme-toggle]');
  toggleButtons.forEach((btn) => {
    btn.setAttribute('data-current-theme', theme);
    btn.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);

    const sunIcon = btn.querySelector('[data-icon="sun"]');
    const moonIcon = btn.querySelector('[data-icon="moon"]');
    const labelText = btn.querySelector('[data-theme-label]');

    if (theme === 'dark') {
      sunIcon?.classList.remove('hidden');
      moonIcon?.classList.add('hidden');
      if (labelText) labelText.textContent = 'LIGHT MODE';
    } else {
      sunIcon?.classList.add('hidden');
      moonIcon?.classList.remove('hidden');
      if (labelText) labelText.textContent = 'DARK MODE';
    }
  });
}

export function initThemeToggle(): void {
  const current = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  updateThemeToggleButtons(current);

  const toggleButtons = document.querySelectorAll<HTMLElement>('[data-theme-toggle]');
  toggleButtons.forEach((btn) => {
    // Avoid attaching multiple times
    if (btn.dataset.initialized === 'true') return;
    btn.dataset.initialized = 'true';

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const mouseEv = e as MouseEvent;
      let origin: { x: number; y: number };

      if (mouseEv.clientX > 0 || mouseEv.clientY > 0) {
        origin = { x: mouseEv.clientX, y: mouseEv.clientY };
      } else {
        const rect = btn.getBoundingClientRect();
        origin = {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        };
      }

      toggleTheme(origin);
    });
  });
}

// Bind to Astro client-side navigation lifecycle
if (typeof document !== 'undefined') {
  document.addEventListener('astro:before-preparation', () => {
    if (activeThemeTransition) {
      try {
        activeThemeTransition.skipTransition();
      } catch {}
      cleanupThemeTransitionArtifacts();
    }
  });

  document.addEventListener('astro:before-swap', (ev: any) => {
    const newDoc: Document | undefined = ev?.newDocument;
    if (!newDoc) return;
    const theme = getPreferredTheme();
    applyThemeToRoot(newDoc.documentElement, theme, newDoc);
    updateThemeToggleButtons(theme, newDoc);
  });

  document.addEventListener('astro:page-load', initThemeToggle);
}
