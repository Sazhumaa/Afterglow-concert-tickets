/**
 * Concentric Radial Wedge Page Transition ("Orbital Iris Shutter")
 *
 * Optimized for locked 60/120fps smoothness:
 * - Batched path fills (1 fill call per ring instead of per-wedge) with solid Void Black (#0B090B)
 *   to avoid expensive per-frame radial gradient rasterization.
 * - Smooth S-curve acceleration/deceleration (easeInOutQuart / easeInOutCubic) on both close & open
 *   so blades never jerk from a dead stop.
 * - Post-swap settle frames (2 rAF ticks) before opening so astro:page-load & Lenis init
 *   finish behind the closed shutter without dropping frames during the reveal.
 */

interface RingConfig {
  innerRatio: number;
  outerRatio: number;
  delayMs: number;
  angleOffset: number;
  wedgeCount: number;
}

const RINGS: RingConfig[] = [
  { innerRatio: 0.0, outerRatio: 0.25, delayMs: 0, angleOffset: 0, wedgeCount: 6 },
  { innerRatio: 0.25, outerRatio: 0.5, delayMs: 22, angleOffset: 0.14, wedgeCount: 6 },
  { innerRatio: 0.5, outerRatio: 0.76, delayMs: 44, angleOffset: 0.28, wedgeCount: 6 },
  { innerRatio: 0.76, outerRatio: 1.04, delayMs: 66, angleOffset: 0.42, wedgeCount: 6 },
];

const CLOSE_DURATION_MS = 534;
const OPEN_DURATION_MS = 534;
const MAX_STAGGER_MS = RINGS[RINGS.length - 1].delayMs;
const SHUTTER_FILL_LIGHT = '#0B090B';
const SHUTTER_FILL_DARK = '#20151D';

function isDarkMode(): boolean {
  return document.documentElement.classList.contains('dark');
}

function getShutterFill(): string {
  return isDarkMode() ? SHUTTER_FILL_DARK : SHUTTER_FILL_LIGHT;
}

let rafId: number | null = null;
let settleTimeoutId: number | null = null;
let isAnimating = false;
let currentMode: 'idle' | 'closing' | 'closed' | 'opening' = 'idle';
let baseRotation = 0;
let revealDispatched = false;

type ShutterWindow = Window & {
  __afterglowShutterBound?: boolean;
  __afterglowShutterPendingReveal?: boolean;
};

function setPendingReveal(pending: boolean): void {
  (window as ShutterWindow).__afterglowShutterPendingReveal = pending;
}

function releasePendingReveal(): void {
  if (revealDispatched) return;
  revealDispatched = true;
  setPendingReveal(false);
  window.dispatchEvent(new CustomEvent('afterglow:shutter-reveal'));
}

let cachedCtx: CanvasRenderingContext2D | null = null;
let cachedW = 0;
let cachedH = 0;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function getElements(): {
  overlay: HTMLElement | null;
  canvas: HTMLCanvasElement | null;
  emblem: HTMLElement | null;
} {
  return {
    overlay: document.getElementById('page-shutter-overlay'),
    canvas: document.getElementById('page-shutter-canvas') as HTMLCanvasElement | null,
    emblem: document.getElementById('page-shutter-emblem'),
  };
}

function syncCanvasSize(canvas: HTMLCanvasElement): {
  ctx: CanvasRenderingContext2D | null;
  w: number;
  h: number;
} {
  // Cap DPR at 1.5 for crisp edges with minimal fill-rate overhead on high-DPI screens
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const targetW = Math.floor(w * dpr);
  const targetH = Math.floor(h * dpr);

  if (!cachedCtx || canvas.width !== targetW || canvas.height !== targetH || cachedW !== w || cachedH !== h) {
    canvas.width = targetW;
    canvas.height = targetH;
    cachedW = w;
    cachedH = h;
    cachedCtx = canvas.getContext('2d', { alpha: true });
    if (cachedCtx) {
      cachedCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  return { ctx: cachedCtx, w: cachedW, h: cachedH };
}

function renderShutterFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsedMs: number,
  mode: 'closing' | 'opening',
  rotationAngle: number
): void {
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;
  const maxRadius = Math.hypot(cx, cy) + 8;
  const duration = mode === 'closing' ? CLOSE_DURATION_MS : OPEN_DURATION_MS;

  const dark = isDarkMode();
  const shutterFill = getShutterFill();

  for (let rIdx = 0; rIdx < RINGS.length; rIdx++) {
    const ring = RINGS[rIdx];
    const localT = clamp01((elapsedMs - ring.delayMs) / duration);
    // Smooth S-curve on both close & open so blades accelerate & decelerate fluidly
    const eased = mode === 'closing' ? easeInOutCubic(localT) : easeInOutQuart(localT);

    const coverage = mode === 'closing' ? eased : 1 - eased;
    if (coverage <= 0.001) continue;

    const rInner = ring.innerRatio * maxRadius;
    const rOuter = ring.outerRatio * maxRadius;
    const sectorSpan = (Math.PI * 2) / ring.wedgeCount;
    const wedgeAngle = sectorSpan * coverage;
    const ringRotation = rotationAngle + ring.angleOffset;

    // Batch all wedges of this ring into a single path + fill call
    ctx.fillStyle = shutterFill;
    ctx.beginPath();
    for (let i = 0; i < ring.wedgeCount; i++) {
      const startAngle = ringRotation + i * sectorSpan;
      const endAngle = startAngle + wedgeAngle + 0.008;

      if (rInner <= 0.5) {
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, rOuter, startAngle, endAngle, false);
        ctx.closePath();
      } else {
        ctx.moveTo(cx + Math.cos(startAngle) * rOuter, cy + Math.sin(startAngle) * rOuter);
        ctx.arc(cx, cy, rOuter, startAngle, endAngle, false);
        ctx.arc(cx, cy, rInner, endAngle, startAngle, true);
        ctx.closePath();
      }
    }
    ctx.fill();

    // Batch active magenta leading-edge lines into a single stroke call
    if (coverage > 0.02 && coverage < 0.985) {
      const edgeFade = Math.sin(coverage * Math.PI);
      const edgeAlpha = (dark ? 0.65 : 0.45) * edgeFade;
      ctx.strokeStyle = `rgba(209, 77, 145, ${edgeAlpha.toFixed(3)})`;
      ctx.lineWidth = dark ? 1.5 : 1.25;
      ctx.beginPath();
      for (let i = 0; i < ring.wedgeCount; i++) {
        const startAngle = ringRotation + i * sectorSpan;
        const edgeAngle = mode === 'closing' ? startAngle + wedgeAngle : startAngle;
        ctx.moveTo(cx + Math.cos(edgeAngle) * rInner, cy + Math.sin(edgeAngle) * rInner);
        ctx.lineTo(cx + Math.cos(edgeAngle) * rOuter, cy + Math.sin(edgeAngle) * rOuter);
      }
      ctx.stroke();
    }

    // Concentric hairline orbit rings
    if (rIdx > 0) {
      const lineAlpha = Math.min(coverage * 1.25, 1);
      ctx.strokeStyle =
        rIdx === 2
          ? `rgba(209, 77, 145, ${((dark ? 0.36 : 0.22) * lineAlpha).toFixed(3)})`
          : `rgba(248, 240, 245, ${((dark ? 0.14 : 0.08) * lineAlpha).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function updateEmblem(emblem: HTMLElement | null, progress: number, mode: 'closing' | 'opening'): void {
  if (!emblem) return;
  if (mode === 'closing') {
    const p = clamp01((progress - 0.2) / 0.8);
    const eased = easeInOutSine(p);
    emblem.style.opacity = String(eased);
    emblem.style.transform = `translate3d(0,0,0) scale(${0.92 + 0.08 * eased})`;
  } else {
    const p = clamp01(progress / 0.7);
    const eased = easeInOutSine(p);
    emblem.style.opacity = String(1 - eased);
    emblem.style.transform = `translate3d(0,0,0) scale(${1 + 0.06 * eased})`;
  }
}

function cancelActiveAnimation(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (settleTimeoutId !== null) {
    clearTimeout(settleTimeoutId);
    settleTimeoutId = null;
  }
  isAnimating = false;
}

function playShutterClose(): Promise<void> {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return Promise.resolve();
  }

  const { overlay, canvas, emblem } = getElements();
  if (!overlay || !canvas) return Promise.resolve();

  cancelActiveAnimation();
  revealDispatched = false;
  setPendingReveal(true);
  currentMode = 'closing';
  isAnimating = true;
  overlay.classList.remove('pointer-events-none');
  overlay.style.visibility = 'visible';

  const totalDuration = CLOSE_DURATION_MS + MAX_STAGGER_MS;
  const startRotation = baseRotation;
  const targetRotation = startRotation + 0.48;

  return new Promise((resolve) => {
    let startTime: number | null = null;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      const overallProgress = clamp01(elapsed / totalDuration);
      const rot = startRotation + (targetRotation - startRotation) * easeInOutSine(overallProgress);
      baseRotation = rot;

      const { ctx, w, h } = syncCanvasSize(canvas);
      if (ctx) {
        renderShutterFrame(ctx, w, h, elapsed, 'closing', rot);
      }
      updateEmblem(emblem, overallProgress, 'closing');

      if (overallProgress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
        isAnimating = false;
        currentMode = 'closed';
        resolve();
      }
    };

    rafId = requestAnimationFrame(tick);
  });
}

function startOpenSweep(): void {
  const { overlay, canvas, emblem } = getElements();
  if (!overlay || !canvas) return;

  cancelActiveAnimation();
  currentMode = 'opening';
  isAnimating = true;
  overlay.classList.add('pointer-events-none');

  const totalDuration = OPEN_DURATION_MS + MAX_STAGGER_MS;
  const startRotation = baseRotation;
  const targetRotation = startRotation + 0.56;

  let startTime: number | null = null;

  const tick = (now: number) => {
    if (startTime === null) startTime = now;
    const elapsed = now - startTime;
    const overallProgress = clamp01(elapsed / totalDuration);
    const rot = startRotation + (targetRotation - startRotation) * easeInOutSine(overallProgress);
    baseRotation = rot;

    const { ctx, w, h } = syncCanvasSize(canvas);
    if (ctx) {
      renderShutterFrame(ctx, w, h, elapsed, 'opening', rot);
    }
    updateEmblem(emblem, overallProgress, 'opening');

    // Trigger static in-viewport reveal animations (titles, headings, etc.) as the shutter opens
    if (overallProgress >= 0.45) {
      releasePendingReveal();
    }

    if (overallProgress < 1) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
      isAnimating = false;
      currentMode = 'idle';
      releasePendingReveal();
      if (ctx) ctx.clearRect(0, 0, w, h);
      overlay.style.visibility = 'hidden';
      if (emblem) emblem.style.opacity = '0';
    }
  };

  rafId = requestAnimationFrame(tick);
}

function playShutterOpen(): void {
  const { overlay, emblem } = getElements();
  if (!overlay) {
    releasePendingReveal();
    return;
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || currentMode === 'idle') {
    overlay.style.visibility = 'hidden';
    overlay.classList.add('pointer-events-none');
    if (emblem) emblem.style.opacity = '0';
    currentMode = 'idle';
    releasePendingReveal();
    return;
  }

  // Let 2 animation frames pass after astro:after-swap so page-load scripts & layout settle
  // completely behind the closed shutter before the reveal sweep begins.
  cancelActiveAnimation();
  rafId = requestAnimationFrame(() => {
    rafId = requestAnimationFrame(() => {
      startOpenSweep();
    });
  });
}

const INTRO_SPIRAL_BANDS = 18;
const INTRO_SPIRAL_ARMS = 2;
const INTRO_SPIRAL_DURATION_MS = 1200;

function renderSpiralIntroFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  spinAngle: number
): void {
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;
  const maxRadius = Math.hypot(cx, cy) + 12;
  const sectorSpan = (Math.PI * 2) / INTRO_SPIRAL_ARMS;

  // 1. Unwinding 2-arm spiral mask (center-outward stagger + radial twist)
  ctx.fillStyle = getShutterFill();
  for (let b = 0; b < INTRO_SPIRAL_BANDS; b++) {
    const ratio0 = b / INTRO_SPIRAL_BANDS;
    const ratio1 = (b + 1) / INTRO_SPIRAL_BANDS;
    const bandDelay = ratio0 * 0.28;
    const localT = clamp01((progress - bandDelay) / (1 - 0.28));
    const eased = easeInOutQuart(localT);
    const coverage = 1 - eased;

    if (coverage <= 0.002) continue;

    const rInner = ratio0 * maxRadius;
    const rOuter = ratio1 * maxRadius + 1.5;
    const wedgeAngle = sectorSpan * coverage;
    const twist = ratio0 * Math.PI * 1.45;
    const bandAngle = spinAngle + twist;

    ctx.beginPath();
    for (let arm = 0; arm < INTRO_SPIRAL_ARMS; arm++) {
      const startAngle = bandAngle + arm * sectorSpan;
      const endAngle = startAngle + wedgeAngle + 0.01;

      if (rInner <= 0.5) {
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, rOuter, startAngle, endAngle, false);
        ctx.closePath();
      } else {
        ctx.moveTo(cx + Math.cos(startAngle) * rOuter, cy + Math.sin(startAngle) * rOuter);
        ctx.arc(cx, cy, rOuter, startAngle, endAngle, false);
        ctx.arc(cx, cy, rInner, endAngle, startAngle, true);
        ctx.closePath();
      }
    }
    ctx.fill();
  }

  // 2. Glowing Electric Magenta spiral arms tracing the unwinding vortex
  const ribbonAlpha = Math.sin(clamp01(progress) * Math.PI) * 0.65;
  if (ribbonAlpha > 0.01) {
    ctx.strokeStyle = `rgba(209, 77, 145, ${ribbonAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    const steps = 42;
    for (let arm = 0; arm < INTRO_SPIRAL_ARMS; arm++) {
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const sr = s / steps;
        const r = sr * maxRadius;
        const angle = spinAngle + sr * Math.PI * 1.45 + arm * sectorSpan;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
}

function playSpiralIntroOpen(): void {
  const { overlay, canvas, emblem } = getElements();
  if (!overlay || !canvas) {
    releasePendingReveal();
    return;
  }

  cancelActiveAnimation();
  currentMode = 'opening';
  isAnimating = true;
  overlay.classList.add('pointer-events-none');

  const startSpin = baseRotation;
  const targetSpin = startSpin + 1.85;
  let startTime: number | null = null;

  const tick = (now: number) => {
    if (startTime === null) startTime = now;
    const elapsed = now - startTime;
    const progress = clamp01(elapsed / INTRO_SPIRAL_DURATION_MS);
    const spin = startSpin + (targetSpin - startSpin) * easeInOutCubic(progress);
    baseRotation = spin;

    const { ctx, w, h } = syncCanvasSize(canvas);
    if (ctx) {
      renderSpiralIntroFrame(ctx, w, h, progress, spin);
    }
    updateEmblem(emblem, progress, 'opening');

    if (progress >= 0.45) {
      releasePendingReveal();
    }

    if (progress < 1) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
      isAnimating = false;
      currentMode = 'idle';
      if (ctx) ctx.clearRect(0, 0, w, h);
      overlay.style.visibility = 'hidden';
      if (emblem) emblem.style.opacity = '0';
    }
  };

  rafId = requestAnimationFrame(tick);
}

function runInitialIntroReveal(): void {
  const root = document.documentElement;
  if (!root.hasAttribute('data-intro-loading')) return;

  const { overlay, canvas, emblem } = getElements();
  if (!overlay || !canvas) {
    root.removeAttribute('data-intro-loading');
    releasePendingReveal();
    return;
  }

  revealDispatched = false;
  setPendingReveal(true);
  currentMode = 'closed';
  overlay.style.visibility = 'visible';
  if (emblem) {
    emblem.style.opacity = '1';
    emblem.style.transform = 'translate3d(0,0,0) scale(1)';
  }

  // Paint closed backdrop + subtle spiral guide before removing CSS solid fallback
  const { ctx, w, h } = syncCanvasSize(canvas);
  if (ctx) {
    renderSpiralIntroFrame(ctx, w, h, 0, baseRotation);
  }

  const minHold = new Promise<void>((resolve) => setTimeout(resolve, 260));
  const pageReady = new Promise<void>((resolve) => {
    if (document.readyState === 'complete') {
      resolve();
    } else {
      window.addEventListener('load', () => resolve(), { once: true });
    }
  });
  const fontsReady = document.fonts?.ready ? document.fonts.ready.catch(() => undefined) : Promise.resolve();
  const maxWait = new Promise<void>((resolve) => setTimeout(resolve, 900));

  Promise.all([minHold, Promise.race([Promise.all([pageReady, fontsReady]), maxWait])]).then(() => {
    try {
      sessionStorage.setItem('afterglow_intro_done', '1');
    } catch {}
    const synced = syncCanvasSize(canvas);
    if (synced.ctx) {
      renderSpiralIntroFrame(synced.ctx, synced.w, synced.h, 0, baseRotation);
    }
    root.removeAttribute('data-intro-loading');
    playSpiralIntroOpen();
  });
}

function initPageTransitions(): void {
  const win = window as ShutterWindow;
  if (win.__afterglowShutterBound) return;
  win.__afterglowShutterBound = true;

  runInitialIntroReveal();

  document.addEventListener('astro:before-preparation', (ev: Event) => {
    const navEvent = ev as Event & { loader?: () => Promise<void> };
    if (typeof navEvent.loader !== 'function') return;

    const originalLoader = navEvent.loader;
    navEvent.loader = async () => {
      try {
        await Promise.all([originalLoader(), playShutterClose()]);
      } catch (err) {
        playShutterOpen();
        throw err;
      }
    };
  });

  document.addEventListener('astro:after-swap', () => {
    if (currentMode === 'closed' || currentMode === 'closing') {
      playShutterOpen();
    }
  });

  document.addEventListener('astro:page-load', () => {
    if (!isAnimating && currentMode === 'closed') {
      playShutterOpen();
    }
  });
}

initPageTransitions();
