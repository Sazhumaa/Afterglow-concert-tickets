import { swapFunctions, type TransitionBeforeSwapEvent } from 'astro:transitions/client';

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
const SHUTTER_FILL_DARK = '#6E1E50';

function isDarkMode(): boolean {
  return document.documentElement.classList.contains('dark');
}

function getShutterFill(): string {
  return isDarkMode() ? SHUTTER_FILL_DARK : SHUTTER_FILL_LIGHT;
}

let rafId: number | null = null;
let settleTimeoutId: number | null = null;
let isAnimating = false;
let isInitialIntroRunning = false;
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
          ? `rgba(255, 110, 180, ${((dark ? 0.92 : 0.65) * Math.max(0.45, lineAlpha)).toFixed(3)})`
          : `rgba(248, 240, 245, ${((dark ? 0.45 : 0.25) * Math.max(0.4, lineAlpha)).toFixed(3)})`;
      ctx.lineWidth = dark ? 1.6 : 1.2;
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
  const dark = isDarkMode();
  const ribbonAlpha = 0.45 + 0.55 * Math.sin(clamp01(progress) * Math.PI);
  ctx.strokeStyle = dark
    ? `rgba(255, 110, 180, ${ribbonAlpha.toFixed(3)})`
    : `rgba(209, 77, 145, ${ribbonAlpha.toFixed(3)})`;
  ctx.lineWidth = dark ? 2.6 : 2.0;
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

function playSpiralIntroOpen(skipEmblem = true): void {
  const { overlay, canvas, emblem } = getElements();
  const progressWrap = document.getElementById('intro-progress-wrap');
  if (!overlay || !canvas) {
    isInitialIntroRunning = false;
    releasePendingReveal();
    return;
  }

  cancelActiveAnimation();
  currentMode = 'opening';
  isAnimating = true;
  overlay.classList.add('pointer-events-none');
  if (skipEmblem && emblem) {
    emblem.style.opacity = '0';
  }
  if (progressWrap) {
    progressWrap.style.display = 'none';
    progressWrap.style.opacity = '1';
  }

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
    if (!skipEmblem) {
      updateEmblem(emblem, progress, 'opening');
    }

    if (progress >= 0.45) {
      releasePendingReveal();
    }

    if (progress < 1) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
      isAnimating = false;
      isInitialIntroRunning = false;
      currentMode = 'idle';
      if (ctx) ctx.clearRect(0, 0, w, h);
      overlay.style.visibility = 'hidden';
      if (emblem) {
        emblem.style.opacity = '0';
        emblem.style.transform = 'translate3d(0,0,0) scale(1)';
      }
    }
  };

  rafId = requestAnimationFrame(tick);
}

const INTRO_LOADER_DURATION_MS = 2000;

function renderIntroWaveFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  progressRatio: number,
  isReady: boolean,
  ampScale = 1
): void {
  ctx.clearRect(0, 0, w, h);

  const midY = h / 2;
  const activeWidth = w * progressRatio;
  const baseAmp = isReady ? 5 : 4 + progressRatio * 7.5;
  const ampBase = baseAmp * ampScale;

  // 1. Clean 1px horizon baseline
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, midY);
  ctx.lineTo(w, midY);
  ctx.stroke();

  // 2. Monochrome crisp waveform (primary bone-white + subtle harmonic)
  const layers = [
    { amp: ampBase, freq: 0.036, speed: 3.6, color: 'rgba(248, 240, 245, 0.9)', width: 1.5 },
    { amp: ampBase * 0.45, freq: 0.058, speed: -4.4, color: 'rgba(255, 255, 255, 0.34)', width: 1.0 },
  ];

  for (const layer of layers) {
    ctx.strokeStyle = layer.color;
    ctx.lineWidth = layer.width;
    ctx.beginPath();

    const step = 3;
    const drawEnd = Math.max(6, activeWidth);
    for (let x = 0; x <= drawEnd; x += step) {
      const edgeFade = Math.sin(clamp01(x / Math.max(1, drawEnd)) * Math.PI);
      const env = Math.pow(edgeFade, 0.7);
      const y = midY + Math.sin(x * layer.freq + timeSec * layer.speed) * layer.amp * env;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 3. Single crisp accent tip marker while loading (< 100%)
  if (!isReady && progressRatio > 0.01 && progressRatio < 1) {
    ctx.fillStyle = '#FF6EB4';
    ctx.fillRect(activeWidth - 1.5, midY - 4, 3, 8);
  }
}

function runInitialIntroReveal(): void {
  const root = document.documentElement;
  if (!root.hasAttribute('data-intro-loading')) return;

  isInitialIntroRunning = true;
  const { overlay, canvas, emblem } = getElements();
  const progressWrap = document.getElementById('intro-progress-wrap');
  const textFill = document.getElementById('intro-text-fill');
  const waveCanvas = document.getElementById('intro-wave-canvas') as HTMLCanvasElement | null;
  const progressPct = document.getElementById('intro-progress-pct');
  const progressStatus = document.getElementById('intro-progress-status');
  const enterActions = document.getElementById('intro-enter-actions');
  const enterBtn = document.getElementById('intro-enter-btn');
  const enterLabel = document.getElementById('intro-enter-label');
  const skipBtn = document.getElementById('intro-skip-audio-btn');
  const skipLabel = document.getElementById('intro-skip-label');

  if (!overlay || !canvas) {
    isInitialIntroRunning = false;
    root.removeAttribute('data-intro-loading');
    root.removeAttribute('data-intro-fading');
    releasePendingReveal();
    return;
  }

  revealDispatched = false;
  setPendingReveal(true);
  currentMode = 'closed';
  overlay.style.visibility = 'visible';
  overlay.classList.remove('pointer-events-none');
  if (emblem) {
    emblem.style.opacity = '0';
  }
  if (progressWrap) {
    progressWrap.style.display = 'flex';
    progressWrap.style.opacity = '1';
    progressWrap.style.transform = 'translate3d(0,0,0)';
  }
  if (enterActions) {
    enterActions.style.opacity = '0';
    enterActions.style.pointerEvents = 'none';
    enterActions.style.transform = 'translate3d(0, 10px, 0)';
  }

  // Keep solid stage curtain under the monochrome loader (no spiral yet)
  const { ctx, w, h } = syncCanvasSize(canvas);
  if (ctx) {
    ctx.fillStyle = getShutterFill();
    ctx.fillRect(0, 0, w, h);
  }

  let waveCtx: CanvasRenderingContext2D | null = null;
  let waveW = 400;
  let waveH = 36;
  if (waveCanvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    waveW = waveCanvas.clientWidth || 360;
    waveH = waveCanvas.clientHeight || 36;
    waveCanvas.width = Math.floor(waveW * dpr);
    waveCanvas.height = Math.floor(waveH * dpr);
    waveCtx = waveCanvas.getContext('2d');
    if (waveCtx) waveCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const isEn = root.lang === 'en';
  const labels = isEn
    ? {
        s1: 'SYS.SOUNDCHECK',
        s2: 'CALIBRATING',
        s3: 'ARENA.SYNC',
        done: 'GATE.READY',
        enter: 'ENTER + AUDIO',
        skip: 'ENTER SILENT',
      }
    : {
        s1: 'SYS.SOUNDCHECK',
        s2: 'KALIBRASI',
        s3: 'SINKRON ARENA',
        done: 'GATE.READY',
        enter: 'MASUK + AUDIO',
        skip: 'MASUK HENING',
      };

  if (enterLabel) enterLabel.textContent = labels.enter;
  if (skipLabel) skipLabel.textContent = labels.skip;

  let currentProgress = 0;
  let assetsReady = false;
  let barDone = false;
  let introEntered = false;
  let waveRafId: number | null = null;
  let targetAmpScale = 1;
  let currentAmpScale = 1;

  const setLoaderProgress = (val: number) => {
    currentProgress = Math.max(currentProgress, Math.min(100, val));
    if (textFill) {
      textFill.style.clipPath = `inset(0 ${(100 - currentProgress).toFixed(2)}% 0 0)`;
    }
    if (progressPct) {
      progressPct.textContent = `${String(Math.round(currentProgress)).padStart(3, '0')}%`;
    }
    if (progressStatus) {
      if (currentProgress >= 99) progressStatus.textContent = labels.done;
      else if (currentProgress >= 70) progressStatus.textContent = labels.s3;
      else if (currentProgress >= 35) progressStatus.textContent = labels.s2;
      else progressStatus.textContent = labels.s1;
    }
  };

  setLoaderProgress(0);

  const pageReady = new Promise<void>((resolve) => {
    if (document.readyState === 'complete') {
      resolve();
    } else {
      window.addEventListener('load', () => resolve(), { once: true });
    }
  });
  const fontsReady = document.fonts?.ready ? document.fonts.ready.catch(() => undefined) : Promise.resolve();
  const maxWait = new Promise<void>((resolve) => setTimeout(resolve, 2600));
  const minHold = new Promise<void>((resolve) => setTimeout(resolve, INTRO_LOADER_DURATION_MS));

  Promise.all([minHold, Promise.race([Promise.all([pageReady, fontsReady]), maxWait])]).then(() => {
    assetsReady = true;
  });

  // Active cursor styling swaps between option 01 and 02 on hover like a classic game title menu
  const onEnterHover = () => {
    targetAmpScale = 1.65;
    enterBtn?.classList.add('is-default');
    skipBtn?.classList.remove('is-default');
  };
  const onSkipHover = () => {
    targetAmpScale = 0.2;
    skipBtn?.classList.add('is-default');
    enterBtn?.classList.remove('is-default');
  };
  const onLeaveHover = () => {
    targetAmpScale = 1.0;
  };
  enterBtn?.addEventListener('pointerenter', onEnterHover);
  enterBtn?.addEventListener('pointerleave', onLeaveHover);
  skipBtn?.addEventListener('pointerenter', onSkipHover);
  skipBtn?.addEventListener('pointerleave', onLeaveHover);

  const enterStage = (withAudio: boolean) => {
    if (introEntered) return;
    introEntered = true;

    window.removeEventListener('keydown', onIntroKey);
    enterBtn?.removeEventListener('pointerenter', onEnterHover);
    enterBtn?.removeEventListener('pointerleave', onLeaveHover);
    skipBtn?.removeEventListener('pointerenter', onSkipHover);
    skipBtn?.removeEventListener('pointerleave', onLeaveHover);

    window.dispatchEvent(new CustomEvent('afterglow:enter-stage', { detail: { audio: withAudio } }));

    if (enterActions) {
      enterActions.style.pointerEvents = 'none';
    }
    root.setAttribute('data-intro-fading', 'true');
    if (progressWrap) {
      progressWrap.style.opacity = '0';
      progressWrap.style.transform = 'translate3d(0, 6px, 0)';
    }

    window.setTimeout(() => {
      if (waveRafId !== null) {
        cancelAnimationFrame(waveRafId);
        waveRafId = null;
      }
      if (progressWrap) {
        progressWrap.style.display = 'none';
        progressWrap.style.opacity = '1';
        progressWrap.style.transform = 'translate3d(0,0,0)';
      }
      if (enterActions) {
        enterActions.style.opacity = '0';
      }
      try {
        sessionStorage.setItem('afterglow_intro_done', '1');
      } catch {}
      const synced = syncCanvasSize(canvas);
      if (synced.ctx) {
        renderSpiralIntroFrame(synced.ctx, synced.w, synced.h, 0, baseRotation);
      }
      root.removeAttribute('data-intro-loading');
      root.removeAttribute('data-intro-fading');
      playSpiralIntroOpen(true);
    }, 280);
  };

  const onEnterClick = () => enterStage(true);
  const onSkipClick = () => enterStage(false);
  const onIntroKey = (e: KeyboardEvent) => {
    if (!barDone || introEntered) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      enterStage(true);
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      enterStage(false);
    }
  };

  enterBtn?.addEventListener('click', onEnterClick, { once: true });
  skipBtn?.addEventListener('click', onSkipClick, { once: true });
  window.addEventListener('keydown', onIntroKey);

  const barStart = performance.now();
  let finishStart: number | null = null;
  let finishFrom = 0;

  const tickLoader = (now: number) => {
    if (introEntered) return;

    const timeSec = (now - barStart) / 1000;
    currentAmpScale += (targetAmpScale - currentAmpScale) * 0.12;

    if (!barDone) {
      if (!assetsReady) {
        const elapsed = now - barStart;
        const t = clamp01(elapsed / INTRO_LOADER_DURATION_MS);
        const eased = easeInOutCubic(t);
        const wave = Math.sin(t * Math.PI * 3) * 1.2;
        setLoaderProgress(Math.min(92, eased * 92 + wave));
      } else {
        if (finishStart === null) {
          finishStart = now;
          finishFrom = currentProgress;
        }
        const finishT = clamp01((now - finishStart) / 240);
        setLoaderProgress(finishFrom + (100 - finishFrom) * easeInOutCubic(finishT));

        if (finishT >= 1) {
          barDone = true;
          setLoaderProgress(100);
          if (enterActions) {
            enterActions.style.opacity = '1';
            enterActions.style.pointerEvents = 'auto';
            enterActions.style.transform = 'translate3d(0, 0, 0)';
          }
        }
      }
    }

    if (waveCtx) {
      renderIntroWaveFrame(waveCtx, waveW, waveH, timeSec, currentProgress / 100, barDone, currentAmpScale);
    }

    waveRafId = requestAnimationFrame(tickLoader);
  };

  waveRafId = requestAnimationFrame(tickLoader);
}

function swapBodyPreservingAudioPortal(newBody: HTMLElement, oldBody: HTMLElement): void {
  const portal = document.getElementById('hud-yt-portal');
  if (!portal || portal.parentElement !== oldBody) {
    swapFunctions.swapBodyElement(newBody, oldBody);
    return;
  }

  for (const attr of Array.from(oldBody.attributes)) {
    oldBody.removeAttribute(attr.name);
  }
  for (const attr of Array.from(newBody.attributes)) {
    oldBody.setAttribute(attr.name, attr.value);
  }

  const PERSIST_ATTR = 'data-astro-transition-persist';
  for (const el of oldBody.querySelectorAll(`[${PERSIST_ATTR}]`)) {
    const id = el.getAttribute(PERSIST_ATTR);
    const newEl = id ? newBody.querySelector(`[${PERSIST_ATTR}="${id}"]`) : null;
    if (newEl) {
      newEl.replaceWith(el);
    }
  }

  for (const child of Array.from(oldBody.childNodes)) {
    if (child !== portal) {
      child.remove();
    }
  }

  oldBody.append(...Array.from(newBody.childNodes));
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

  document.addEventListener('astro:before-swap', (ev: Event) => {
    const swapEv = ev as TransitionBeforeSwapEvent;
    if (!swapEv?.newDocument || typeof swapEv.swap !== 'function') return;
    if (!document.getElementById('hud-yt-portal')) return;

    swapEv.swap = () => {
      const doc = swapEv.newDocument;
      swapFunctions.deselectScripts(doc);
      swapFunctions.swapRootAttributes(doc);
      swapFunctions.swapHeadElements(doc);
      const restoreFocus = swapFunctions.saveFocus();
      swapBodyPreservingAudioPortal(doc.body, document.body);
      restoreFocus();
    };
  });

  document.addEventListener('astro:after-swap', () => {
    if (isInitialIntroRunning) return;
    if (currentMode === 'closed' || currentMode === 'closing') {
      playShutterOpen();
    }
  });

  document.addEventListener('astro:page-load', () => {
    if (isInitialIntroRunning) return;
    if (!isAnimating && currentMode === 'closed') {
      playShutterOpen();
    }
  });
}

initPageTransitions();
