import { navigate } from 'astro:transitions/client';
import { API_BASE_URL, api } from './api';
import { getStoredUser, isAdmin, isAuthenticated, logout, redirectToLogin } from './auth';
import { escapeHtml } from './formatters';
import { translate } from '../scripts/i18n';
import type { TranslationKey } from '../i18n/translations';

export type AdminTab =
  | 'pulse'
  | 'organizers'
  | 'events'
  | 'refunds'
  | 'escrow'
  | 'orders'
  | 'users'
  | 'radar'
  | 'audit';

export const ADMIN_ROUTES: Record<AdminTab, string> = {
  pulse: '/admin',
  organizers: '/admin/organizers',
  events: '/admin/events',
  refunds: '/admin/refunds',
  escrow: '/admin/escrow',
  orders: '/admin/orders',
  users: '/admin/users',
  radar: '/admin/radar',
  audit: '/admin/audit',
};

export type AdminBadgeId =
  | 'adm-badge-organizers'
  | 'adm-badge-events'
  | 'adm-badge-refunds'
  | 'adm-badge-escrow';

export type TagTone = 'ok' | 'warn' | 'danger' | 'info' | 'accent' | '';

const BADGE_CACHE_KEY = 'afterglow_admin_badges_v1';

export function normalizeAdminTab(tab: string | null | undefined): AdminTab {
  if (
    tab === 'organizers' ||
    tab === 'events' ||
    tab === 'refunds' ||
    tab === 'escrow' ||
    tab === 'orders' ||
    tab === 'users' ||
    tab === 'radar' ||
    tab === 'audit'
  ) {
    return tab;
  }
  return 'pulse';
}

export function buildAdminUrl(tab: AdminTab, opts: { status?: string } = {}): string {
  const base = ADMIN_ROUTES[tab] || '/admin';
  const params = new URLSearchParams();
  if (opts.status) params.set('status', opts.status);
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function navigateAdminRoute(tab: AdminTab | string, opts: { status?: string } = {}): void {
  const target = buildAdminUrl(normalizeAdminTab(tab), opts);
  try {
    void navigate(target);
  } catch {
    window.location.href = target;
  }
}

export function fmtAdminStatus(rawStatus: unknown): string {
  const norm = String(rawStatus || '').trim().toLowerCase();
  const key = `adminPage.status.${norm}` as TranslationKey;
  const translated = translate(key);
  return translated !== key ? translated : String(rawStatus || '-');
}

export function evStatusTone(status: unknown): TagTone {
  const s = String(status || '').toLowerCase();
  if (s === 'published' || s === 'ongoing' || s === 'verified' || s === 'completed' || s === 'paid' || s === 'sent') return 'ok';
  if (s === 'pending') return 'warn';
  if (s === 'rejected' || s === 'dibatalkan' || s === 'failed') return 'danger';
  if (s === 'refunded') return 'info';
  return '';
}

export const renderStatusTag = (text: string, tone: TagTone = ''): string =>
  `<span class="studio-status-tag${tone ? ` studio-status-tag--${tone}` : ''}">${escapeHtml(text)}</span>`;

export const renderRowNum = (idx: number, wide = false): string =>
  `<span class="studio-row-num${wide ? ' is-wide' : ''}">${String(idx).padStart(2, '0')}</span>`;

export const renderStatDE = (k: {
  tag: string;
  accent: string;
  tagInk?: string;
  metaInk?: string;
  icon: string;
  label: string;
  val: string;
  sub: string;
  meta: string;
  hero?: boolean;
  compact?: boolean;
}): string => `
  <article class="studio-stat-de${k.compact ? ' is-compact' : ''}${k.hero ? ' is-hero' : ''}" style="--st-accent:${k.accent};--st-tag-ink:${k.tagInk || '#fff'};--st-meta-ink:${k.metaInk || 'var(--accent)'};">
    <div class="studio-stat-de__glow" aria-hidden="true"></div>
    <svg class="studio-stat-de__watermark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${k.icon}"/></svg>
    <div class="studio-stat-de__top">
      <span class="studio-stat-de__tag">${escapeHtml(k.tag)}</span>
      <span class="studio-stat-de__label">${escapeHtml(k.label)}</span>
    </div>
    <strong class="studio-stat-de__val">${escapeHtml(k.val)}</strong>
    <div class="studio-stat-de__foot">
      <span title="${escapeHtml(k.sub)}">${escapeHtml(k.sub)}</span>
      <em class="studio-stat-de__meta">${escapeHtml(k.meta)}</em>
    </div>
  </article>
`;

export function renderSymmetricalGrid<T>(
  container: HTMLElement,
  items: T[],
  renderCard: (item: T, spanClass: string) => string,
  emptyHtml: string
): void {
  if (items.length === 0) {
    container.className = 'grid grid-cols-1 gap-3.5';
    container.innerHTML = emptyHtml;
    return;
  }
  const twoCols = items.length > 1;
  container.className = twoCols ? 'grid grid-cols-1 xl:grid-cols-2 gap-3.5' : 'grid grid-cols-1 gap-3.5';
  const hasOddTail = twoCols && items.length % 2 === 1;
  container.innerHTML = items
    .map((item, idx) => renderCard(item, hasOddTail && idx === items.length - 1 ? 'xl:col-span-2' : ''))
    .join('');
}

export function setAdminBadge(id: AdminBadgeId, count: number): void {
  const n = Math.max(0, Number(count || 0));
  const el = document.getElementById(id);
  if (el) {
    el.textContent = n > 99 ? '99+' : String(n);
    el.classList.toggle('hidden', n <= 0);
  }
  try {
    const raw = sessionStorage.getItem(BADGE_CACHE_KEY);
    const data = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    data[id] = n;
    sessionStorage.setItem(BADGE_CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function restoreAdminBadges(): void {
  try {
    const raw = sessionStorage.getItem(BADGE_CACHE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw) as Record<string, number>;
    (['adm-badge-organizers', 'adm-badge-events', 'adm-badge-refunds', 'adm-badge-escrow'] as AdminBadgeId[]).forEach((id) => {
      const n = Number(data[id] || 0);
      const el = document.getElementById(id);
      if (el) {
        el.textContent = n > 99 ? '99+' : String(n);
        el.classList.toggle('hidden', n <= 0);
      }
    });
  } catch {
    // ignore
  }
}

export function syncUnderlineTabsForSelect(selectId: string): void {
  const sel = document.getElementById(selectId) as HTMLSelectElement | null;
  if (!sel) return;
  document.querySelectorAll<HTMLElement>(`.studio-underline-tabs[data-sync-select="${selectId}"] button`).forEach((btn) => {
    btn.setAttribute('aria-pressed', String((btn.dataset.tabVal ?? '') === sel.value));
  });
}

export function bindUnderlineTabs(): void {
  document.querySelectorAll<HTMLElement>('.studio-underline-tabs[data-sync-select]').forEach((bar) => {
    if (bar.dataset.bound === '1') return;
    bar.dataset.bound = '1';
    const selectId = bar.dataset.syncSelect || '';
    const sel = document.getElementById(selectId) as HTMLSelectElement | null;
    if (!sel) return;
    bar.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button[data-tab-val]') as HTMLButtonElement | null;
      if (!btn) return;
      sel.value = btn.dataset.tabVal ?? '';
      syncUnderlineTabsForSelect(selectId);
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    sel.addEventListener('change', () => syncUnderlineTabsForSelect(selectId));
  });
}

let toastTimer: number | undefined;
export function showAdminToast(msg: string, isErr = false): void {
  const toastEl = document.getElementById('admin-toast');
  if (!toastEl) return;
  toastEl.className = `studio-toast ${isErr ? 'studio-toast--err' : 'studio-toast--ok'}`;
  toastEl.innerHTML = `<span class="studio-toast__dot" aria-hidden="true"></span><span class="studio-toast__msg">${escapeHtml(msg)}</span>`;
  toastEl.classList.remove('hidden');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 5000);
}

let pendingReasonHandler: ((reason: string) => Promise<void>) | null = null;
export function openAdminReasonPrompt(
  title: string,
  desc: string,
  onConfirm: (reason: string) => Promise<void>,
  maxLen = 200
): void {
  const reasonModal = document.getElementById('admin-reason-modal');
  const reasonTitle = document.getElementById('adm-reason-title');
  const reasonDesc = document.getElementById('adm-reason-desc');
  const reasonInput = document.getElementById('adm-reason-input') as HTMLTextAreaElement | null;
  const reasonCharHint = document.getElementById('adm-reason-char-hint');

  if (reasonTitle) reasonTitle.textContent = title;
  if (reasonDesc) reasonDesc.textContent = desc;
  if (reasonInput) {
    reasonInput.maxLength = maxLen;
    reasonInput.value = '';
  }
  if (reasonCharHint && reasonInput) {
    reasonCharHint.textContent = `0 / ${reasonInput.maxLength || 200}`;
  }
  pendingReasonHandler = onConfirm;
  reasonModal?.classList.remove('hidden');
  reasonModal?.classList.add('flex');
  reasonInput?.focus();
}

export interface AdminShellContext {
  isDisposed: () => boolean;
}

export interface MountAdminShellOptions {
  activeTab: AdminTab;
  onRefresh: () => void | Promise<void>;
  onLangChange?: () => void;
  fetchBadgesOnMount?: boolean;
}

export function mountAdminShell(options: MountAdminShellOptions): () => void {
  const accessGuard = document.getElementById('admin-access-guard');
  const guardTitle = document.getElementById('admin-guard-title');
  const guardDesc = document.getElementById('admin-guard-desc');
  const loginBtn = document.getElementById('admin-login-btn');
  const workspace = document.getElementById('admin-workspace');
  const operatorBadge = document.getElementById('admin-operator-badge');
  const breadcrumbEl = document.getElementById('adm-active-breadcrumb');
  const refreshBtn = document.getElementById('admin-refresh-current-btn');
  const logoutBtn = document.getElementById('admin-logout-btn');
  const healthRefreshBtn = document.getElementById('adm-health-refresh-btn');

  const reasonModal = document.getElementById('admin-reason-modal');
  const reasonForm = document.getElementById('adm-reason-form') as HTMLFormElement | null;
  const reasonInput = document.getElementById('adm-reason-input') as HTMLTextAreaElement | null;
  const reasonCancel = document.getElementById('adm-reason-cancel');
  const reasonCharHint = document.getElementById('adm-reason-char-hint');

  let disposed = false;
  let cachedHealth: { state: 'ready' | 'degraded' | 'offline'; dbOk: boolean; redisOk: boolean } | null = null;
  const controller = new AbortController();
  const { signal } = controller;

  bindUnderlineTabs();
  restoreAdminBadges();

  const syncReasonCount = () => {
    if (reasonCharHint && reasonInput) {
      reasonCharHint.textContent = `${reasonInput.value.length} / ${reasonInput.maxLength || 200}`;
    }
  };
  reasonInput?.addEventListener('input', syncReasonCount, { signal });
  reasonCancel?.addEventListener('click', () => {
    pendingReasonHandler = null;
    reasonModal?.classList.add('hidden');
    reasonModal?.classList.remove('flex');
  }, { signal });
  reasonForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = reasonInput?.value.trim() || '';
    if (val.length < 5 || !pendingReasonHandler) return;
    const handler = pendingReasonHandler;
    pendingReasonHandler = null;
    reasonModal?.classList.add('hidden');
    reasonModal?.classList.remove('flex');
    await handler(val);
  }, { signal });

  const syncBreadcrumb = () => {
    const tabKey = `adminPage.tab.${options.activeTab}` as TranslationKey;
    const translated = translate(tabKey);
    if (breadcrumbEl) breadcrumbEl.textContent = translated !== tabKey ? translated.toUpperCase() : options.activeTab.toUpperCase();
  };

  const paintHealthReady = (state: 'checking' | 'ready' | 'degraded' | 'offline', dbOk = false, redisOk = false) => {
    const btn = document.getElementById('adm-health-refresh-btn');
    const dot = document.getElementById('adm-health-dot');
    const label = document.getElementById('adm-health-label');
    const dbBadge = document.getElementById('adm-health-db');
    const redisBadge = document.getElementById('adm-health-redis');
    if (!btn || !dot || !label) return;

    if (state === 'checking') {
      btn.style.color = 'var(--warn)';
      dot.style.background = 'var(--warn)';
      label.textContent = translate('adminPage.healthChecking');
      return;
    }
    if (state === 'ready') {
      btn.style.color = 'var(--ok)';
      dot.style.background = 'var(--ok)';
      label.textContent = translate('adminPage.healthReady');
    } else if (state === 'degraded') {
      btn.style.color = 'var(--warn)';
      dot.style.background = 'var(--warn)';
      label.textContent = translate('adminPage.healthDegraded');
    } else {
      btn.style.color = 'var(--danger)';
      dot.style.background = 'var(--danger)';
      label.textContent = translate('adminPage.healthOffline');
    }
    if (dbBadge) {
      dbBadge.textContent = `DB: ${dbOk ? 'OK' : 'ERR'}`;
      dbBadge.className = `studio-status-tag ${dbOk ? 'studio-status-tag--ok' : 'studio-status-tag--danger'}`;
      dbBadge.style.cssText = 'font-size: 10px; padding: 2px 6px;';
    }
    if (redisBadge) {
      redisBadge.textContent = `REDIS: ${redisOk ? 'OK' : 'WARN'}`;
      redisBadge.className = `studio-status-tag ${redisOk ? 'studio-status-tag--ok' : 'studio-status-tag--warn'}`;
      redisBadge.style.cssText = 'font-size: 10px; padding: 2px 6px;';
    }
  };

  const checkHealthReady = async () => {
    paintHealthReady('checking');
    try {
      const res = await fetch(`${API_BASE_URL}/health/ready`, { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (disposed) return;
      const dbOk = json?.checks?.database === 'ok';
      const redisOk = json?.checks?.redis === 'ok';
      const state: 'ready' | 'degraded' = res.ok && dbOk && redisOk ? 'ready' : 'degraded';
      cachedHealth = { state, dbOk, redisOk };
      paintHealthReady(state, dbOk, redisOk);
    } catch {
      if (disposed) return;
      cachedHealth = { state: 'offline', dbOk: false, redisOk: false };
      paintHealthReady('offline', false, false);
    }
  };

  const refreshQueueBadges = async () => {
    try {
      const dash = await api.get<any>('/admin/dashboard');
      if (disposed) return;
      const ac = dash?.action_center || {};
      setAdminBadge('adm-badge-organizers', ac.pending_organizers || 0);
      setAdminBadge('adm-badge-events', ac.pending_events || 0);
      setAdminBadge('adm-badge-escrow', ac.pending_payouts || 0);
      setAdminBadge('adm-badge-refunds', ac.pending_refunds || 0);
    } catch {
      // silent background badge sync
    }
  };

  const syncGuardCopy = () => {
    const loggedIn = isAuthenticated();
    if (loggedIn) {
      if (guardTitle) guardTitle.textContent = translate('adminPage.guard.deniedTitle');
      if (guardDesc) guardDesc.textContent = translate('adminPage.guard.deniedDesc');
      loginBtn?.classList.add('hidden');
    } else {
      if (guardTitle) guardTitle.textContent = translate('adminPage.guard.loginTitle');
      if (guardDesc) guardDesc.textContent = translate('adminPage.guard.loginDesc');
      loginBtn?.classList.remove('hidden');
    }
  };

  const syncAdminAccess = () => {
    const loggedIn = isAuthenticated();
    const adminOk = loggedIn && isAdmin();
    if (!adminOk) {
      workspace?.classList.add('hidden');
      workspace?.classList.remove('flex');
      accessGuard?.classList.remove('hidden');
      accessGuard?.classList.add('flex');
      syncGuardCopy();
      return;
    }
    accessGuard?.classList.add('hidden');
    accessGuard?.classList.remove('flex');
    workspace?.classList.remove('hidden');
    workspace?.classList.add('flex');
    const user = getStoredUser();
    if (operatorBadge && user) operatorBadge.textContent = translate('adminPage.operatorPrefix', { email: user.email });
    const sidebarOp = document.getElementById('adm-sidebar-operator');
    if (sidebarOp && user) sidebarOp.textContent = user.email;
    syncBreadcrumb();
    void options.onRefresh();
    void checkHealthReady();
    if (options.fetchBadgesOnMount !== false) void refreshQueueBadges();
  };

  loginBtn?.addEventListener('click', () => redirectToLogin(), { signal });
  logoutBtn?.addEventListener('click', async () => {
    await logout();
    syncAdminAccess();
  }, { signal });
  refreshBtn?.addEventListener('click', () => void options.onRefresh(), { signal });
  healthRefreshBtn?.addEventListener('click', () => void checkHealthReady(), { signal });

  const healthTimer = window.setInterval(() => {
    if (!disposed && isAdmin()) void checkHealthReady();
  }, 45000);

  window.addEventListener('afterglow-auth-changed', syncAdminAccess, { signal });
  window.addEventListener('afterglow:langchange', () => {
    document.title = translate('adminPage.pageTitle');
    syncGuardCopy();
    syncBreadcrumb();
    if (cachedHealth) paintHealthReady(cachedHealth.state, cachedHealth.dbOk, cachedHealth.redisOk);
    const user = getStoredUser();
    if (operatorBadge && user) operatorBadge.textContent = translate('adminPage.operatorPrefix', { email: user.email });
    options.onLangChange?.();
  }, { signal });

  syncAdminAccess();

  return () => {
    disposed = true;
    controller.abort();
    window.clearInterval(healthTimer);
  };
}

export function registerAdminPage(mount: () => (() => void) | undefined): void {
  let cleanup: (() => void) | undefined;
  const runCleanup = () => {
    if (cleanup) {
      cleanup();
      cleanup = undefined;
    }
  };
  document.addEventListener('astro:before-swap', runCleanup);
  document.addEventListener('astro:page-load', () => {
    runCleanup();
    cleanup = mount();
  });
}

export { refreshBadgesAfterMutation };
async function refreshBadgesAfterMutation(): Promise<void> {
  try {
    const dash = await api.get<any>('/admin/dashboard');
    const ac = dash?.action_center || {};
    setAdminBadge('adm-badge-organizers', ac.pending_organizers || 0);
    setAdminBadge('adm-badge-events', ac.pending_events || 0);
    setAdminBadge('adm-badge-escrow', ac.pending_payouts || 0);
    setAdminBadge('adm-badge-refunds', ac.pending_refunds || 0);
  } catch {
    // ignore
  }
}
