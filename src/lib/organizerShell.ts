import { navigate } from 'astro:transitions/client';
import { api } from './api';
import { fetchCurrentUser, isAdmin, isAuthenticated, logout, redirectToLogin } from './auth';
import { escapeHtml } from './formatters';
import { localizeApiError, translate } from '../scripts/i18n';
import { initScrollObserver } from '../scripts/scrollObserver';

export type StudioTab = 'overview' | 'events' | 'promos' | 'sales' | 'gate' | 'finance';

export const STUDIO_ROUTES: Record<StudioTab, string> = {
  overview: '/organizer',
  events: '/organizer/events',
  promos: '/organizer/promos',
  sales: '/organizer/sales',
  gate: '/organizer/gate',
  finance: '/organizer/finance',
};

const PROFILE_CACHE_KEY = 'afterglow_org_profile_cache_v1';
const PROFILE_CACHE_TTL_MS = 30_000;
const BADGE_CACHE_KEY = 'afterglow_org_badges_v1';

interface CachedProfileEntry {
  profile: any;
  savedAt: number;
}

export function normalizeStudioTab(tab: string | null | undefined): StudioTab {
  if (tab === 'orders') return 'sales';
  if (tab === 'events' || tab === 'promos' || tab === 'sales' || tab === 'gate' || tab === 'finance') return tab;
  return 'overview';
}

export function buildStudioUrl(
  tab: StudioTab,
  opts: { eventId?: number; create?: boolean; editEventId?: number } = {}
): string {
  const base = STUDIO_ROUTES[tab] || '/organizer';
  const params = new URLSearchParams();
  if (opts.eventId) params.set('event_id', String(opts.eventId));
  if (tab === 'events' && opts.create) params.set('create', '1');
  if (tab === 'events' && opts.editEventId) params.set('edit', String(opts.editEventId));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function navigateStudioRoute(
  tab: StudioTab | string,
  opts: { eventId?: number; create?: boolean; editEventId?: number } = {}
): void {
  const target = buildStudioUrl(normalizeStudioTab(tab), opts);
  try {
    void navigate(target);
  } catch {
    window.location.href = target;
  }
}

export function getCachedOrganizerProfile(): any | null {
  try {
    const raw = sessionStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedProfileEntry;
    if (!parsed || typeof parsed.savedAt !== 'number') return null;
    if (Date.now() - parsed.savedAt > PROFILE_CACHE_TTL_MS) return null;
    return parsed.profile ?? null;
  } catch {
    return null;
  }
}

export function setCachedOrganizerProfile(profile: any): void {
  try {
    sessionStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify({ profile, savedAt: Date.now() }));
  } catch {
    // ignore quota errors
  }
}

export function clearCachedOrganizerProfile(): void {
  try {
    sessionStorage.removeItem(PROFILE_CACHE_KEY);
    sessionStorage.removeItem(BADGE_CACHE_KEY);
  } catch {
    // ignore
  }
}

export function setStudioBadge(badgeId: 'org-badge-events' | 'org-badge-promos', count: number): void {
  const safeCount = Math.max(0, Number(count || 0));
  const el = document.getElementById(badgeId);
  if (el) {
    el.textContent = String(safeCount);
    el.classList.toggle('hidden', safeCount <= 0);
  }
  try {
    const raw = sessionStorage.getItem(BADGE_CACHE_KEY);
    const data = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    data[badgeId] = safeCount;
    sessionStorage.setItem(BADGE_CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function restoreStudioBadges(): void {
  try {
    const raw = sessionStorage.getItem(BADGE_CACHE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw) as Record<string, number>;
    (['org-badge-events', 'org-badge-promos'] as const).forEach((id) => {
      if (typeof data[id] === 'number' && data[id] > 0) {
        const el = document.getElementById(id);
        if (el) {
          el.textContent = String(data[id]);
          el.classList.remove('hidden');
        }
      }
    });
  } catch {
    // ignore
  }
}

const ROW_NUM_NOTCH_PATH =
  'M 5 0.5 H 23 A 4.5 4.5 0 0 1 27.5 5 V 8 A 3 3 0 0 0 27.5 14 V 17 A 4.5 4.5 0 0 1 23 21.5 H 5 A 4.5 4.5 0 0 1 0.5 17 V 14 A 3 3 0 0 0 0.5 8 V 5 A 4.5 4.5 0 0 1 5 0.5 Z';

/**
 * Render a quiet, zero-padded Mini-Notch table index badge (01, 02, ...).
 * Echoes the ticket-stub aesthetic without stealing focus from primary table data.
 */
export function renderRowNumBadge(index: number): string {
  const safe = Math.max(1, Math.floor(Number(index) || 1));
  const num = String(safe).padStart(2, '0');
  const wideCls = safe >= 100 ? ' is-wide' : '';
  return `<span class="studio-row-num${wideCls}" aria-hidden="true"><svg viewBox="0 0 28 22" preserveAspectRatio="none"><path d="${ROW_NUM_NOTCH_PATH}"/></svg><span>${num}</span></span>`;
}

export function fmtEvStatus(status?: string): string {
  const raw = String(status || '').toLowerCase();
  const map: Record<string, string> = {
    draft: 'organizerPage.evStatus.draft',
    pending: 'organizerPage.evStatus.pending',
    published: 'organizerPage.evStatus.published',
    ongoing: 'organizerPage.evStatus.ongoing',
    selesai: 'organizerPage.evStatus.selesai',
    rejected: 'organizerPage.evStatus.rejected',
    dibatalkan: 'organizerPage.evStatus.dibatalkan',
  };
  return map[raw] ? translate(map[raw] as any) : raw;
}

export function toLocalInputValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function showInlineMsg(el: HTMLElement | null, msg: string, isErr = false): void {
  if (!el) return;
  el.textContent = msg;
  el.className = `p-3 rounded-xl border text-xs font-mono ${
    isErr
      ? 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300'
      : 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
  }`;
  el.classList.remove('hidden');
}

export function openStudioDrawer(title: string, html: string): void {
  const host = document.getElementById('studio-drawer-host');
  const titleEl = document.getElementById('studio-drawer-title');
  const bodyEl = document.getElementById('studio-drawer-body');
  if (!host || !titleEl || !bodyEl) return;
  titleEl.textContent = title;
  bodyEl.innerHTML = html;
  host.hidden = false;
}

export function closeStudioDrawer(): void {
  const host = document.getElementById('studio-drawer-host');
  if (host) host.hidden = true;
}

export function syncIdentityChrome(profile: any): void {
  if (!profile) return;
  const orgName = profile.organization_name || translate('organizerPage.title');
  const titleEl = document.getElementById('studio-org-title');
  const idBadge = document.getElementById('studio-org-id-badge');
  const pubLink = document.getElementById('studio-public-link') as HTMLAnchorElement | null;
  if (titleEl) titleEl.textContent = orgName;
  if (idBadge) idBadge.textContent = `ORGANIZER #${profile.id}`;
  if (pubLink && profile.id) {
    pubLink.href = `/organizers/${profile.id}`;
    pubLink.classList.remove('hidden');
  }

  const sideOrg = document.getElementById('studio-sidebar-org-name');
  const sideBadge = document.getElementById('studio-sidebar-id-badge');
  const sideBank = document.getElementById('studio-sidebar-bank-info');
  const sidePubLink = document.getElementById('studio-sidebar-public-link') as HTMLAnchorElement | null;
  const mobileOrg = document.getElementById('studio-mobile-org-name');
  const mobilePub = document.getElementById('studio-mobile-public-link') as HTMLAnchorElement | null;
  if (sideOrg) sideOrg.textContent = orgName;
  if (mobileOrg) mobileOrg.textContent = orgName;
  if (sideBadge) sideBadge.textContent = `ORG #${profile.id}`;
  if (sideBank) {
    const accNum = String(profile.account_number || '');
    const maskedAcc = accNum.length > 4 ? `•••• ${accNum.slice(-4)}` : accNum;
    sideBank.textContent = `${profile.bank_account || 'Bank'}: ${maskedAcc}`;
  }
  if (sidePubLink && profile.id) sidePubLink.href = `/organizers/${profile.id}`;
  if (mobilePub && profile.id) mobilePub.href = `/organizers/${profile.id}`;
}

export interface OrganizerShellContext {
  profile: any;
  isDisposed: () => boolean;
  updateProfile: (next: any) => void;
}

export interface MountOrganizerShellOptions {
  activeTab: StudioTab;
  rootPanelId: string;
  isRootLanding?: boolean;
  onVerified: (ctx: OrganizerShellContext) => void | Promise<void>;
  onRefresh?: (ctx: OrganizerShellContext) => void | Promise<void>;
  onLangChange?: (ctx: OrganizerShellContext) => void;
  onDispose?: () => void;
}

export function mountOrganizerShell(opts: MountOrganizerShellOptions): (() => void) | undefined {
  const workspace = document.getElementById('org-studio-workspace');
  const siteNavigation = document.getElementById('org-site-navigation');
  const rootPanel = document.getElementById(opts.rootPanelId);
  if (!workspace || !siteNavigation || !rootPanel) return undefined;

  const authGuard = document.getElementById('org-auth-guard');
  const gatekeeperContainer = document.getElementById('org-gatekeeper-container');
  const adminNotice = document.getElementById('org-admin-notice');
  const loadingEl = document.getElementById('org-loading');
  const applyState = document.getElementById('org-apply-state');
  const statusState = document.getElementById('org-status-state');
  const applyForm = document.getElementById('org-apply-form') as HTMLFormElement | null;
  const resubmitForm = document.getElementById('org-resubmit-form') as HTMLFormElement | null;
  const statusRefreshBtn = document.getElementById('status-refresh-btn');
  const breadcrumbEl = document.getElementById('org-active-breadcrumb');
  const tabLinks = document.querySelectorAll<HTMLAnchorElement>('.org-tab-link');

  let myProfile: any = null;
  let isDisposed = false;
  let verifiedBooted = false;
  let bootstrapVersion = 0;

  const ctx: OrganizerShellContext = {
    get profile() {
      return myProfile;
    },
    isDisposed: () => isDisposed,
    updateProfile: (next: any) => {
      myProfile = next;
      setCachedOrganizerProfile(next);
      syncIdentityChrome(next);
    },
  };

  function updateBreadcrumb() {
    const activeLink = Array.from(tabLinks).find((a) => a.dataset.tab === opts.activeTab);
    if (breadcrumbEl && activeLink) {
      breadcrumbEl.textContent = translate((activeLink.dataset.labelKey || '') as any) || activeLink.dataset.label || opts.activeTab;
    }
  }

  function hideAllRootStates() {
    siteNavigation?.removeAttribute('hidden');
    authGuard?.classList.add('hidden');
    adminNotice?.classList.add('hidden');
    loadingEl?.classList.add('hidden');
    applyState?.classList.add('hidden');
    statusState?.classList.add('hidden');
    workspace?.classList.add('hidden');
    workspace?.classList.remove('flex');
    if (gatekeeperContainer) gatekeeperContainer.classList.remove('hidden');
  }

  function renderPendingOrRejectedState(profile: any) {
    statusState?.classList.remove('hidden');
    const badge = document.getElementById('status-pill-badge');
    const headline = document.getElementById('status-headline');
    const rejBox = document.getElementById('status-rejection-box');
    const pendingInfo = document.getElementById('status-pending-info');
    const pendingTracker = document.getElementById('status-pending-tracker');

    if (profile.verification_status === 'rejected') {
      if (badge) {
        badge.className = 'studio-eyebrow';
        badge.style.color = 'var(--danger)';
        badge.textContent = translate('organizerPage.statusRejectedBadge');
      }
      if (headline) headline.textContent = translate('organizerPage.statusRejectedHeadline');
      if (rejBox) {
        rejBox.textContent = translate('organizerPage.statusRejectedReason', {
          reason: profile.rejection_reason || translate('organizerPage.statusRejectedFallbackReason'),
        });
        rejBox.classList.remove('hidden');
      }
      pendingTracker?.classList.add('hidden');
      pendingInfo?.classList.add('hidden');
      resubmitForm?.classList.remove('hidden');
      (document.getElementById('resubmit-org-name') as HTMLInputElement).value = profile.organization_name || '';
      (document.getElementById('resubmit-bank-name') as HTMLInputElement).value = profile.bank_account || '';
      (document.getElementById('resubmit-acc-number') as HTMLInputElement).value = profile.account_number || '';
    } else {
      if (badge) {
        badge.className = 'studio-eyebrow';
        badge.style.color = 'var(--warn)';
        badge.textContent = translate('organizerPage.statusPendingBadge');
      }
      if (headline) headline.textContent = translate('organizerPage.statusPendingHeadline');
      rejBox?.classList.add('hidden');
      resubmitForm?.classList.add('hidden');
      pendingTracker?.classList.remove('hidden');
      pendingInfo?.classList.remove('hidden');
      const pName = document.getElementById('pending-org-name');
      const pBank = document.getElementById('pending-bank-name');
      const pAcc = document.getElementById('pending-acc-num');
      const rawAcc = String(profile.account_number || '');
      const masked = rawAcc.length > 4 ? `•••• ${rawAcc.slice(-4)}` : rawAcc || '-';
      if (pName) pName.textContent = profile.organization_name || '-';
      if (pBank) pBank.textContent = profile.bank_account || '-';
      if (pAcc) pAcc.textContent = masked;
    }
  }

  function revealVerifiedWorkspace(profile: any) {
    hideAllRootStates();
    if (gatekeeperContainer) gatekeeperContainer.classList.add('hidden');
    siteNavigation?.setAttribute('hidden', '');
    workspace?.classList.remove('hidden');
    workspace?.classList.add('flex');
    syncIdentityChrome(profile);
    restoreStudioBadges();
    updateBreadcrumb();
  }

  async function bootstrapOrganizer() {
    const version = ++bootstrapVersion;
    if (!isAuthenticated()) {
      myProfile = null;
      clearCachedOrganizerProfile();
      if (!opts.isRootLanding) {
        window.location.href = '/organizer';
        return;
      }
      hideAllRootStates();
      if (gatekeeperContainer) gatekeeperContainer.classList.add('hidden');
      authGuard?.classList.remove('hidden');
      requestAnimationFrame(() => initScrollObserver());
      return;
    }

    if (isAdmin()) {
      clearCachedOrganizerProfile();
      hideAllRootStates();
      adminNotice?.classList.remove('hidden');
      return;
    }

    // Instant paint from short-TTL session cache during inter-route navigation
    const cached = getCachedOrganizerProfile();
    if (cached && cached.verification_status === 'verified' && !verifiedBooted) {
      myProfile = cached;
      verifiedBooted = true;
      revealVerifiedWorkspace(cached);
      void opts.onVerified(ctx);
    }

    const workspaceAlreadyOpen = Boolean(myProfile && workspace && !workspace.classList.contains('hidden'));
    if (!workspaceAlreadyOpen) {
      hideAllRootStates();
      loadingEl?.classList.remove('hidden');
    }

    try {
      const profile = await api.get<any>('/organizer/me');
      if (isDisposed || version !== bootstrapVersion) return;
      myProfile = profile;
      setCachedOrganizerProfile(profile);
      loadingEl?.classList.add('hidden');

      if (!myProfile) {
        verifiedBooted = false;
        hideAllRootStates();
        applyState?.classList.remove('hidden');
        return;
      }

      if (myProfile.verification_status === 'verified') {
        fetchCurrentUser().catch(() => {});
        if (!verifiedBooted) {
          verifiedBooted = true;
          revealVerifiedWorkspace(myProfile);
          void opts.onVerified(ctx);
        } else {
          syncIdentityChrome(myProfile);
        }
      } else {
        verifiedBooted = false;
        hideAllRootStates();
        renderPendingOrRejectedState(myProfile);
      }
    } catch (err: any) {
      if (isDisposed || version !== bootstrapVersion) return;
      loadingEl?.classList.add('hidden');
      if (workspaceAlreadyOpen) return;
      hideAllRootStates();
      if (loadingEl) {
        loadingEl.classList.remove('hidden');
        loadingEl.innerHTML = `
          <div class="max-w-lg mx-auto my-12 studio-card p-8 text-center space-y-4" style="border-color: color-mix(in srgb, var(--danger) 40%, var(--rule));">
            <p class="studio-eyebrow" style="color: var(--danger);">${escapeHtml(translate('organizerPage.bootstrapErrTitle'))}</p>
            <p class="text-sm" style="color: var(--ink);">${escapeHtml(localizeApiError(err?.message, 'organizerPage.profileCheckErr'))}</p>
            <button type="button" id="org-bootstrap-retry-btn" class="studio-btn studio-btn-primary">${escapeHtml(translate('organizerPage.retryBtn'))}</button>
          </div>
        `;
        document.getElementById('org-bootstrap-retry-btn')?.addEventListener('click', () => void bootstrapOrganizer());
      } else {
        applyState?.classList.remove('hidden');
        showInlineMsg(document.getElementById('apply-feedback'), localizeApiError(err?.message, 'organizerPage.profileCheckErr'), true);
      }
    }
  }

  // Drawer close & outside overflow menu click handlers
  document.querySelectorAll('[data-drawer-close]').forEach((el) => el.addEventListener('click', closeStudioDrawer));

  const onOutsideMenuClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('details.studio-menu')) return;
    document.querySelectorAll<HTMLDetailsElement>('details.studio-menu[open]').forEach((d) => {
      d.open = false;
    });
  };
  document.addEventListener('click', onOutsideMenuClick);

  const onDrawerEsc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    const host = document.getElementById('studio-drawer-host');
    if (host && !host.hidden) closeStudioDrawer();
  };
  document.addEventListener('keydown', onDrawerEsc);

  // Login triggers (landing CTA)
  document.querySelectorAll<HTMLElement>('[data-org-login-trigger], #org-login-btn').forEach((btn) => {
    if (btn.dataset.orgLoginBound === '1') return;
    btn.dataset.orgLoginBound = '1';
    btn.addEventListener('click', () => redirectToLogin());
  });

  // Topbar actions
  document.getElementById('org-refresh-btn')?.addEventListener('click', () => {
    const btn = document.getElementById('org-refresh-btn') as HTMLButtonElement | null;
    if (!opts.onRefresh) return;
    if (btn) btn.disabled = true;
    Promise.resolve(opts.onRefresh(ctx)).finally(() => {
      if (btn) btn.disabled = false;
    });
  });

  document.getElementById('org-logout-btn')?.addEventListener('click', async () => {
    clearCachedOrganizerProfile();
    await logout();
    window.location.href = '/organizer';
  });

  // Gatekeeper forms
  statusRefreshBtn?.addEventListener('click', async () => {
    clearCachedOrganizerProfile();
    await fetchCurrentUser();
    await bootstrapOrganizer();
  });

  applyForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('apply-submit-btn') as HTMLButtonElement | null;
    const fb = document.getElementById('apply-feedback');
    if (btn) btn.disabled = true;
    try {
      await api.post('/create-organizer', {
        organization_name: (document.getElementById('apply-org-name') as HTMLInputElement).value.trim(),
        bank_account: (document.getElementById('apply-bank-name') as HTMLInputElement).value.trim(),
        account_number: (document.getElementById('apply-acc-number') as HTMLInputElement).value.trim(),
      });
      clearCachedOrganizerProfile();
      await bootstrapOrganizer();
    } catch (err: any) {
      showInlineMsg(fb, localizeApiError(err?.message, 'organizerPage.applySubmitErr'), true);
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  resubmitForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('resubmit-submit-btn') as HTMLButtonElement | null;
    const fb = document.getElementById('resubmit-feedback');
    if (btn) btn.disabled = true;
    try {
      await api.patch('/organizer/me', {
        organization_name: (document.getElementById('resubmit-org-name') as HTMLInputElement).value.trim(),
        bank_account: (document.getElementById('resubmit-bank-name') as HTMLInputElement).value.trim(),
        account_number: (document.getElementById('resubmit-acc-number') as HTMLInputElement).value.trim(),
        resubmit: true,
      });
      clearCachedOrganizerProfile();
      await bootstrapOrganizer();
    } catch (err: any) {
      showInlineMsg(fb, localizeApiError(err?.message, 'organizerPage.resubmitErr'), true);
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  const onLangChanged = () => {
    updateBreadcrumb();
    if (myProfile && myProfile.verification_status !== 'verified') {
      renderPendingOrRejectedState(myProfile);
    }
    opts.onLangChange?.(ctx);
  };

  const onAuthChanged = () => {
    clearCachedOrganizerProfile();
    verifiedBooted = false;
    void bootstrapOrganizer();
  };

  window.addEventListener('afterglow-auth-changed', onAuthChanged);
  window.addEventListener('afterglow:langchange', onLangChanged);
  updateBreadcrumb();
  void bootstrapOrganizer();

  return () => {
    isDisposed = true;
    window.removeEventListener('afterglow-auth-changed', onAuthChanged);
    window.removeEventListener('afterglow:langchange', onLangChanged);
    document.removeEventListener('click', onOutsideMenuClick);
    document.removeEventListener('keydown', onDrawerEsc);
    opts.onDispose?.();
  };
}

export function registerOrganizerPage(mount: () => (() => void) | undefined): void {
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
