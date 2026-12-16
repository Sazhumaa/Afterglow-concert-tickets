import { api, resolveAssetUrl } from './api';
import { escapeHtml, formatDateIndo, formatRupiah } from './formatters';
import { closeStudioDrawer, fmtEvStatus, showInlineMsg, toLocalInputValue } from './organizerShell';
import { confirmStudioDialog, copyToClipboard } from './studioDialogs';
import { buildModalCategorySkeleton, buildModalVoucherSkeleton } from './studioSkeletons';
import { renderMiniZoneMapSvg } from './studioZoneSvg';
import { renderEmptyState } from './ui';
import { getStoredLanguage, localizeApiError, translate } from '../scripts/i18n';
import type { VenueMapPickerController } from '../scripts/venueMapPicker';

export interface EventStudioWizardDeps {
  onEventsChanged: () => void | Promise<void>;
}

export interface EventStudioWizardController {
  openEventModal: (eventId: number | null) => Promise<void>;
  onLangChange: () => void;
  destroy: () => void;
}

export function createEventStudioWizard(deps: EventStudioWizardDeps): EventStudioWizardController | null {
  const evModal = document.getElementById('event-studio-modal');
  if (!evModal) return null;

  const openCreateBtn = document.getElementById('open-create-event-btn');
  const closeEvModalBtn = document.getElementById('close-ev-modal-btn');
  const cancelEvModalBtn = document.getElementById('cancel-ev-modal-btn') as HTMLButtonElement | null;
  const evModalTitle = document.getElementById('ev-modal-title');
  const evModalSubtabs = document.getElementById('ev-modal-subtabs');
  const evModalScrollBody = document.getElementById('ev-modal-scroll-body');
  const evModalFooter = document.getElementById('ev-modal-footer');
  const evSubtabBtns = document.querySelectorAll<HTMLButtonElement>('.ev-subtab-btn');
  const evSubpanels = document.querySelectorAll<HTMLElement>('.ev-subpanel');
  const evWizardToast = document.getElementById('ev-wizard-toast');
  const evWizardToastMsg = document.getElementById('ev-wizard-toast-msg');
  const evWizardToastBack = document.getElementById('ev-wizard-toast-back') as HTMLButtonElement | null;
  const evWizardToastClose = document.getElementById('ev-wizard-toast-close') as HTMLButtonElement | null;
  const evFooterCoordWrap = document.getElementById('ev-footer-coord-wrap');
  const evFooterStepHint = document.getElementById('ev-footer-step-hint');
  const evInfoSaveStayBtn = document.getElementById('ev-info-save-stay-btn') as HTMLButtonElement | null;
  const evInfoSaveBtn = document.getElementById('ev-info-save-btn') as HTMLButtonElement | null;
  const evGotoStep3Btn = document.getElementById('ev-goto-step3-btn') as HTMLButtonElement | null;
  const evFinishBtn = document.getElementById('ev-finish-btn') as HTMLButtonElement | null;
  const posterBox = document.getElementById('ev-poster-upload-box');
  const posterPreview = document.getElementById('ev-poster-preview') as HTMLImageElement | null;
  const posterFileInput = document.getElementById('ev-poster-file-input') as HTMLInputElement | null;
  const posterUploadBtn = document.getElementById('ev-poster-upload-btn') as HTMLButtonElement | null;
  const evInfoForm = document.getElementById('ev-info-form') as HTMLFormElement | null;
  const evSubmitReviewBtn = document.getElementById('ev-submit-review-btn') as HTMLButtonElement | null;
  const evLineupRowsEl = document.getElementById('ev-lineup-rows');
  const evAddLineupBtn = document.getElementById('ev-add-lineup-btn');
  const evRundownRowsEl = document.getElementById('ev-rundown-rows');
  const evAddRundownBtn = document.getElementById('ev-add-rundown-btn');
  const evCategoriesList = document.getElementById('ev-categories-list');
  const evEditCatForm = document.getElementById('ev-edit-cat-form') as HTMLFormElement | null;
  const evAddCatForm = document.getElementById('ev-add-cat-form') as HTMLFormElement | null;
  const evVouchersList = document.getElementById('ev-vouchers-list');
  const evEditVoucherForm = document.getElementById('ev-edit-voucher-form') as HTMLFormElement | null;
  const evAddVoucherForm = document.getElementById('ev-add-voucher-form') as HTMLFormElement | null;

  let isDisposed = false;
  let editingEventId: number | null = null;
  let editingEventDetail: any = null;
  let editingCategoryId: number | null = null;
  let editingVoucherId: number | null = null;
  let activeModalSubtab: 'info' | 'categories' | 'vouchers' = 'info';
  let previousAutoSubtab: 'info' | 'categories' | 'vouchers' | null = null;
  let venueMap: VenueMapPickerController | null = null;
  let venueMapPromise: Promise<VenueMapPickerController | null> | null = null;

  function ensureVenueMap(): Promise<VenueMapPickerController | null> {
    if (venueMap) return Promise.resolve(venueMap);
    if (!venueMapPromise) {
      venueMapPromise = import('../scripts/venueMapPicker')
        .then(({ mountVenueMapPicker }) => {
          if (isDisposed) return null;
          venueMap = mountVenueMapPicker();
          return venueMap;
        })
        .catch((err) => {
          console.warn('[AFTERGLOW] Gagal memuat VenueMapPicker:', err);
          venueMapPromise = null;
          return null;
        });
    }
    return venueMapPromise;
  }

  // MODAL MANAGEMENT
  function parseJsonArrayField(val: any): any[] {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string' && val.trim()) {
      try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  }

  function appendLineupRow(item: any = { name: '', role: '', time: '' }) {
    if (!evLineupRowsEl) return;
    const row = document.createElement('div');
    row.className = 'lineup-item-row grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center';
    row.innerHTML = `
      <input type="text" data-f="name" value="${escapeHtml(item.name || '')}" placeholder="${escapeHtml(translate('organizerPage.fLineupArtistPh'))}" data-i18n-placeholder="organizerPage.fLineupArtistPh" class="sm:col-span-5 px-2.5 py-1.5 rounded-lg bg-neutral-50 dark:bg-void-black border border-neutral-300 dark:border-white/15 text-xs text-neutral-950 dark:text-soft-white" />
      <input type="text" data-f="role" value="${escapeHtml(item.role || '')}" placeholder="${escapeHtml(translate('organizerPage.fLineupRolePh'))}" data-i18n-placeholder="organizerPage.fLineupRolePh" class="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-neutral-50 dark:bg-void-black border border-neutral-300 dark:border-white/15 text-xs text-neutral-950 dark:text-soft-white" />
      <div class="flex items-center gap-1.5 sm:col-span-3">
        <input type="text" data-f="time" value="${escapeHtml(item.time || '')}" placeholder="21:00" class="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-neutral-50 dark:bg-void-black border border-neutral-300 dark:border-white/15 text-xs font-mono text-neutral-950 dark:text-soft-white" />
        <button type="button" class="remove-dyn-row w-8 h-8 shrink-0 rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-300 text-xs font-bold" aria-label="Hapus baris">✕</button>
      </div>
    `;
    row.querySelector('.remove-dyn-row')?.addEventListener('click', () => row.remove());
    evLineupRowsEl.appendChild(row);
  }

  function appendRundownRow(item: any = { time: '', title: '', description: '' }) {
    if (!evRundownRowsEl) return;
    const row = document.createElement('div');
    row.className = 'rundown-item-row grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center';
    row.innerHTML = `
      <input type="text" data-f="time" value="${escapeHtml(item.time || '')}" placeholder="19:00" class="sm:col-span-3 px-2 py-1.5 rounded-lg bg-neutral-50 dark:bg-void-black border border-neutral-300 dark:border-white/15 text-xs font-mono text-neutral-950 dark:text-soft-white" />
      <input type="text" data-f="title" value="${escapeHtml(item.title || '')}" placeholder="${escapeHtml(translate('organizerPage.fRundownTitlePh'))}" data-i18n-placeholder="organizerPage.fRundownTitlePh" class="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-neutral-50 dark:bg-void-black border border-neutral-300 dark:border-white/15 text-xs text-neutral-950 dark:text-soft-white" />
      <div class="flex items-center gap-1.5 sm:col-span-5">
        <input type="text" data-f="description" value="${escapeHtml(item.description || '')}" placeholder="${escapeHtml(translate('organizerPage.fRundownDescPh'))}" data-i18n-placeholder="organizerPage.fRundownDescPh" class="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-neutral-50 dark:bg-void-black border border-neutral-300 dark:border-white/15 text-xs text-neutral-950 dark:text-soft-white" />
        <button type="button" class="remove-dyn-row w-8 h-8 shrink-0 rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-300 text-xs font-bold" aria-label="Hapus baris">✕</button>
      </div>
    `;
    row.querySelector('.remove-dyn-row')?.addEventListener('click', () => row.remove());
    evRundownRowsEl.appendChild(row);
  }

  function readLineupRows() {
    if (!evLineupRowsEl) return [];
    return Array.from(evLineupRowsEl.querySelectorAll<HTMLElement>('.lineup-item-row'))
      .map((row) => ({
        name: (row.querySelector('[data-f="name"]') as HTMLInputElement)?.value.trim() || '',
        role: (row.querySelector('[data-f="role"]') as HTMLInputElement)?.value.trim() || 'Guest Performer',
        time: (row.querySelector('[data-f="time"]') as HTMLInputElement)?.value.trim() || '-',
      }))
      .filter((x) => x.name.length > 0);
  }

  function readRundownRows() {
    if (!evRundownRowsEl) return [];
    return Array.from(evRundownRowsEl.querySelectorAll<HTMLElement>('.rundown-item-row'))
      .map((row) => ({
        time: (row.querySelector('[data-f="time"]') as HTMLInputElement)?.value.trim() || '-',
        title: (row.querySelector('[data-f="title"]') as HTMLInputElement)?.value.trim() || '',
        description: (row.querySelector('[data-f="description"]') as HTMLInputElement)?.value.trim() || '',
      }))
      .filter((x) => x.title.length > 0);
  }

  evAddLineupBtn?.addEventListener('click', () => { appendLineupRow(); syncOptionalSummary(); });
  evAddRundownBtn?.addEventListener('click', () => { appendRundownRow(); syncOptionalSummary(); });

  let modalVouchersCache: any[] = [];

  function hideWizardToast() {
    evWizardToast?.classList.add('hidden');
    evWizardToastBack?.classList.add('hidden');
    previousAutoSubtab = null;
  }

  function showWizardToast(msg: string, backToSubtab: 'info' | 'categories' | 'vouchers' | null = null) {
    if (!evWizardToast || !evWizardToastMsg) return;
    evWizardToastMsg.textContent = msg;
    previousAutoSubtab = backToSubtab;
    if (evWizardToastBack) {
      if (backToSubtab) {
        const backLabel = backToSubtab === 'info' ? translate('organizerPage.wizardBackStep1') : translate('organizerPage.wizardBackStep2');
        evWizardToastBack.textContent = backLabel;
        evWizardToastBack.classList.remove('hidden');
      } else {
        evWizardToastBack.classList.add('hidden');
      }
    }
    evWizardToast.classList.remove('hidden');
  }

  let isWizardDirty = false;
  const posterControls = document.getElementById('ev-poster-controls');
  const posterFileLabel = document.getElementById('ev-poster-file-label');
  const modalStatusBadge = document.getElementById('ev-modal-status-badge');
  const optionalDetailsEl = document.getElementById('ev-optional-details') as HTMLDetailsElement | null;

  function syncQuickChips() {
    const genreVal = ((document.getElementById('ev-f-genre') as HTMLInputElement | null)?.value || '').trim().toLowerCase();
    document.querySelectorAll<HTMLButtonElement>('[data-pick-genre]').forEach((btn) => {
      btn.classList.toggle('is-on', (btn.dataset.pickGenre || '').toLowerCase() === genreVal);
    });
    const kotaVal = ((document.getElementById('ev-f-kota') as HTMLInputElement | null)?.value || '').trim().toLowerCase();
    document.querySelectorAll<HTMLButtonElement>('[data-pick-kota]').forEach((btn) => {
      btn.classList.toggle('is-on', (btn.dataset.pickKota || '').toLowerCase() === kotaVal);
    });
  }

  function syncOptionalSummary() {
    const noteEl = document.getElementById('ev-optional-summary-note');
    if (!noteEl) return;
    const lineupCount = readLineupRows().length;
    const rundownCount = readRundownRows().length;
    const facCount = ((document.getElementById('ev-f-facilities') as HTMLTextAreaElement | null)?.value || '')
      .split('\n').map((s) => s.trim()).filter(Boolean).length;
    const ruleCount = ((document.getElementById('ev-f-rules') as HTMLTextAreaElement | null)?.value || '')
      .split('\n').map((s) => s.trim()).filter(Boolean).length;
    const parts = [
      lineupCount > 0 ? `${lineupCount} lineup` : '',
      rundownCount > 0 ? `${rundownCount} sesi` : '',
      facCount > 0 ? `${facCount} fasilitas` : '',
      ruleCount > 0 ? `${ruleCount} syarat` : '',
    ].filter(Boolean);
    noteEl.textContent = parts.length > 0 ? parts.join(' · ') : 'Lineup · Rundown · Fasilitas · Syarat';
  }

  function syncStep1LivePreview() {
    const nameIn = document.getElementById('ev-f-name') as HTMLInputElement | null;
    const artistIn = document.getElementById('ev-f-artis') as HTMLInputElement | null;
    const genreIn = document.getElementById('ev-f-genre') as HTMLInputElement | null;
    const kotaIn = document.getElementById('ev-f-kota') as HTMLInputElement | null;
    const descIn = document.getElementById('ev-f-desc') as HTMLTextAreaElement | null;
    const addrIn = document.getElementById('ev-f-alamat') as HTMLInputElement | null;
    const startIn = document.getElementById('ev-f-start') as HTMLInputElement | null;
    const endIn = document.getElementById('ev-f-end') as HTMLInputElement | null;
    const capIn = document.getElementById('ev-f-cap') as HTMLInputElement | null;

    const name = (nameIn?.value || '').trim();
    const artist = (artistIn?.value || '').trim();
    const genre = (genreIn?.value || '').trim();
    const kota = (kotaIn?.value || '').trim();
    const desc = (descIn?.value || '').trim();
    const addr = (addrIn?.value || '').trim();
    const cap = Math.max(0, Number(capIn?.value || 0));
    const isEn = getStoredLanguage() === 'en';
    const numLocale = isEn ? 'en-US' : 'id-ID';

    const pvName = document.getElementById('ev-pv-name');
    const pvArtist = document.getElementById('ev-pv-artist');
    const pvCity = document.getElementById('ev-pv-city');
    const pvGenre = document.getElementById('ev-pv-genre');
    const pvCap = document.getElementById('ev-pv-cap');
    const pvTime = document.getElementById('ev-pv-time');
    const descCounter = document.getElementById('ev-desc-counter');
    const durationEl = document.getElementById('ev-duration-readout');

    if (pvName) pvName.textContent = name || 'Nama konser kamu';
    if (pvArtist) pvArtist.textContent = artist || 'Headliner / pengisi acara';
    if (pvCity) pvCity.textContent = (kota || 'KOTA').toUpperCase();
    if (pvGenre) pvGenre.textContent = (genre || 'KONSER').toUpperCase();
    if (pvCap) pvCap.textContent = `${cap.toLocaleString(numLocale)} kursi`;
    if (descCounter) descCounter.textContent = `${desc.length} / 2000`;

    const sMs = Date.parse(startIn?.value || '');
    const eMs = Date.parse(endIn?.value || '');
    const hasStart = Number.isFinite(sMs);
    const validSchedule = hasStart && Number.isFinite(eMs) && eMs > sMs;
    if (hasStart) {
      const d = new Date(sMs);
      const monStr = d.toLocaleDateString(numLocale, { month: 'short' }).replace('.', '').toUpperCase().slice(0, 3);
      const dayStr = String(d.getDate()).padStart(2, '0');
      ['ev-pv-mon', 'ev-pv-mon-pre'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = monStr;
      });
      ['ev-pv-day', 'ev-pv-day-pre'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = dayStr;
      });
      if (pvTime) pvTime.textContent = formatDateIndo(startIn?.value || '', { showTime: false });
    } else if (pvTime) {
      pvTime.textContent = 'Jadwal belum diatur';
    }

    if (durationEl) {
      if (validSchedule) {
        const hrs = Math.round(((eMs - sMs) / 3600000) * 10) / 10;
        const hrsStr = String(hrs).replace('.', ',');
        durationEl.textContent = `Durasi ${hrsStr} jam`;
        durationEl.style.color = 'var(--ok)';
      } else if (hasStart && Number.isFinite(eMs)) {
        durationEl.textContent = 'Selesai harus > mulai';
        durationEl.style.color = 'var(--danger)';
      } else {
        durationEl.textContent = '';
      }
    }

    const checks: Array<{ label: string; ok: boolean }> = [
      { label: 'Nama & Headliner', ok: name.length >= 3 && artist.length > 0 },
      { label: 'Lokasi & Alamat', ok: addr.length > 0 },
      { label: 'Jadwal valid', ok: validSchedule },
      { label: 'Deskripsi konser', ok: desc.length > 0 },
    ];
    const done = checks.filter((c) => c.ok).length;
    const pct = Math.round((done / checks.length) * 100);
    const pctEl = document.getElementById('ev-draft-pct');
    const barEl = document.getElementById('ev-draft-bar');
    const checksEl = document.getElementById('ev-draft-checks');
    const footerStatusEl = document.getElementById('ev-footer-live-status');
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barEl) {
      barEl.style.width = `${pct}%`;
      barEl.className = pct >= 100 ? 'is-ok' : '';
    }
    if (checksEl) {
      checksEl.innerHTML = checks
        .map(
          (c) => `<li class="flex items-center gap-2 ${c.ok ? '' : 'opacity-70'}" style="color: ${c.ok ? 'var(--ink)' : 'var(--subtle)'};">
            <span class="ev-wiz-check-dot${c.ok ? ' is-done' : ''}">${c.ok ? '✓' : '·'}</span>
            <span>${escapeHtml(c.label)}</span>
          </li>`
        )
        .join('');
    }
    if (footerStatusEl) {
      footerStatusEl.textContent =
        done === checks.length
          ? editingEventId
            ? 'Detail wajib lengkap.'
            : 'Semua field wajib lengkap — siap simpan draft.'
          : `${done}/${checks.length} info wajib terisi.`;
    }
    syncQuickChips();
    syncOptionalSummary();
  }

  evInfoForm?.addEventListener('input', () => {
    isWizardDirty = true;
    syncStep1LivePreview();
  });
  evInfoForm?.addEventListener('change', () => {
    isWizardDirty = true;
    syncStep1LivePreview();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-pick-genre]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById('ev-f-genre') as HTMLInputElement | null;
      if (!input || input.disabled) return;
      input.value = btn.dataset.pickGenre || '';
      isWizardDirty = true;
      syncStep1LivePreview();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-pick-kota]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById('ev-f-kota') as HTMLInputElement | null;
      if (!input || input.disabled) return;
      input.value = btn.dataset.pickKota || '';
      isWizardDirty = true;
      syncStep1LivePreview();
    });
  });
  document.getElementById('ev-pin-gen-btn')?.addEventListener('click', () => {
    const input = document.getElementById('ev-f-pin') as HTMLInputElement | null;
    if (!input || input.disabled) return;
    input.value = String(Math.floor(100000 + Math.random() * 900000));
    isWizardDirty = true;
  });
  posterFileInput?.addEventListener('change', () => {
    const file = posterFileInput.files?.[0];
    if (posterFileLabel) {
      posterFileLabel.textContent = file ? `${file.name} (${Math.round(file.size / 1024)} KB)` : 'JPG, PNG, atau WEBP · maks 2MB';
    }
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && posterPreview) {
          posterPreview.src = reader.result;
          posterPreview.hidden = false;
          const emptyLbl = document.getElementById('ev-poster-empty-label');
          if (emptyLbl) emptyLbl.hidden = true;
        }
      };
      reader.readAsDataURL(file);
    }
  });

  function setModalPosterPreview(posterUrl?: string | null) {
    const emptyLbl = document.getElementById('ev-poster-empty-label');
    if (!posterPreview) return;
    if (posterUrl && String(posterUrl).trim()) {
      posterPreview.src = resolveAssetUrl(posterUrl, '');
      posterPreview.hidden = false;
      posterPreview.onerror = () => {
        posterPreview.hidden = true;
        if (emptyLbl) emptyLbl.hidden = false;
      };
      if (emptyLbl) emptyLbl.hidden = true;
    } else {
      posterPreview.removeAttribute('src');
      posterPreview.hidden = true;
      if (emptyLbl) emptyLbl.hidden = false;
    }
  }

  function syncZonePreview() {
    const wrap = document.getElementById('cat-zone-preview-svg');
    const codeEl = document.getElementById('cat-zone-preview-code');
    if (!wrap) return;
    const preset = editingEventDetail?.venue_layout_preset || 'festival_standing';
    const activeZone =
      (!evEditCatForm?.classList.contains('hidden')
        ? (document.getElementById('edit-cat-f-zone') as HTMLSelectElement | null)?.value
        : (document.getElementById('cat-f-zone') as HTMLSelectElement | null)?.value) || '';
    if (codeEl) codeEl.textContent = activeZone || preset;
    const cats = Array.isArray(editingEventDetail?.categories) ? editingEventDetail.categories : [];
    wrap.innerHTML = renderMiniZoneMapSvg(preset, { highlightCode: activeZone || null, categories: cats });
  }
  document.getElementById('cat-f-zone')?.addEventListener('change', syncZonePreview);
  document.getElementById('edit-cat-f-zone')?.addEventListener('change', syncZonePreview);

  function syncLivePublicCardPreview() {
    const box = document.getElementById('ev-live-public-preview');
    if (!box) return;
    const name = editingEventDetail?.nama_event || (document.getElementById('ev-f-name') as HTMLInputElement | null)?.value || 'Konser Baru';
    const kota = editingEventDetail?.kota || (document.getElementById('ev-f-kota') as HTMLInputElement | null)?.value || editingEventDetail?.genre || 'AFTERGLOW';
    const start = editingEventDetail?.tanggal_mulai || (document.getElementById('ev-f-start') as HTMLInputElement | null)?.value || '';
    const cats = Array.isArray(editingEventDetail?.categories) ? editingEventDetail.categories : [];
    const minPrice = cats.length > 0 ? Math.min(...cats.map((c: any) => Number(c.harga || 0))) : 0;
    const posterHtml = editingEventDetail?.poster_url
      ? `<img src="${escapeHtml(resolveAssetUrl(editingEventDetail.poster_url, ''))}" alt="${escapeHtml(name)}" onerror="this.remove();" />`
      : `<span>${escapeHtml(translate('organizerPage.evNoPoster'))}</span>`;
    box.innerHTML = `
      <div class="studio-public-preview__img">${posterHtml}</div>
      <div class="studio-public-preview__body">
        <span class="studio-eyebrow">${escapeHtml(kota)}</span>
        <strong style="font-size:14px;color:var(--ink);">${escapeHtml(name)}</strong>
        <span class="text-xs" style="color:var(--subtle);">${escapeHtml(start ? formatDateIndo(start) : '-')}</span>
        <span class="text-xs font-bold mt-1" style="color:var(--accent);">Mulai ${escapeHtml(formatRupiah(minPrice))}</span>
      </div>
    `;
  }

  function syncModalVchTypeVisibility() {
    const t = (document.getElementById('vch-f-type') as HTMLSelectElement | null)?.value || 'persen';
    const w = document.getElementById('vch-max-disc-wrap');
    if (w) w.style.display = t === 'nominal' ? 'none' : '';
  }

  function refreshLivePricePreviews() {
    const addPrice = Number((document.getElementById('cat-f-price') as HTMLInputElement | null)?.value || 0);
    const addPreview = document.getElementById('cat-price-preview');
    if (addPreview) addPreview.textContent = formatRupiah(Math.max(0, addPrice));

    const editPrice = Number((document.getElementById('edit-cat-f-price') as HTMLInputElement | null)?.value || 0);
    const editPreview = document.getElementById('edit-cat-price-preview');
    if (editPreview) editPreview.textContent = formatRupiah(Math.max(0, editPrice));

    const vchType = (document.getElementById('vch-f-type') as HTMLSelectElement | null)?.value || 'persen';
    const vchVal = Number((document.getElementById('vch-f-val') as HTMLInputElement | null)?.value || 0);
    const vchPreview = document.getElementById('vch-val-preview');
    if (vchPreview) {
      vchPreview.textContent = vchType === 'persen' ? `${Math.max(0, vchVal)}% OFF` : `${formatRupiah(Math.max(0, vchVal))} OFF`;
    }
    syncModalVchTypeVisibility();
  }

  document.getElementById('cat-f-price')?.addEventListener('input', refreshLivePricePreviews);
  document.getElementById('edit-cat-f-price')?.addEventListener('input', refreshLivePricePreviews);
  document.getElementById('vch-f-val')?.addEventListener('input', refreshLivePricePreviews);
  document.getElementById('vch-f-type')?.addEventListener('change', refreshLivePricePreviews);

  function applyDefaultVoucherDates() {
    const startEl = document.getElementById('vch-f-start') as HTMLInputElement | null;
    const endEl = document.getElementById('vch-f-end') as HTMLInputElement | null;
    if (startEl && !startEl.value) {
      startEl.value = toLocalInputValue(new Date().toISOString());
    }
    if (endEl && !endEl.value) {
      const fallbackEnd = editingEventDetail?.tanggal_mulai || new Date(Date.now() + 14 * 86400000).toISOString();
      endEl.value = toLocalInputValue(fallbackEnd);
    }
  }

  function setChecklistItem(prefix: string, done: boolean, noteText: string, optional = false) {
    const iconEl = document.getElementById(`ev-ready-${prefix}-icon`);
    const noteEl = document.getElementById(`ev-ready-${prefix}-note`);
    if (iconEl) {
      iconEl.textContent = done ? '✓' : '○';
      iconEl.className = done
        ? 'w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0'
        : optional
          ? 'w-5 h-5 rounded-full bg-neutral-200 dark:bg-white/10 text-neutral-500 dark:text-muted-gray font-mono text-[11px] font-bold flex items-center justify-center shrink-0'
          : 'w-5 h-5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0';
    }
    if (noteEl) noteEl.textContent = noteText;
  }

  function syncWizardChrome() {
    const hasDraft = Boolean(editingEventId);
    const hasPoster = Boolean(editingEventDetail?.poster_url);
    const catsList = Array.isArray(editingEventDetail?.categories) ? editingEventDetail.categories : [];
    const hasCategories = catsList.length > 0;
    const vchCount = modalVouchersCache.length;
    const canSubmit = Boolean(editingEventDetail && (editingEventDetail.status === 'draft' || editingEventDetail.status === 'rejected'));

    // 1. Always-visible 3-step hairline stepper (steps 2 & 3 locked before draft exists)
    const stepConfigs: Array<{ key: 'info' | 'categories' | 'vouchers'; dotId: string; subId: string; num: string; done: boolean; locked: boolean; subIdle: string; subActive: string; subDone: string }> = [
      { key: 'info', dotId: 'ev-step-dot-1', subId: 'ev-step-sub-1', num: '1', done: hasDraft && hasPoster, locked: false, subIdle: 'Lengkapi detail', subActive: 'Sedang diisi', subDone: 'Poster siap' },
      { key: 'categories', dotId: 'ev-step-dot-2', subId: 'ev-step-sub-2', num: '2', done: hasCategories, locked: !hasDraft, subIdle: hasDraft ? 'Atur harga & kuota' : 'Setelah draft', subActive: 'Atur tier tiket', subDone: `${catsList.length} tier aktif` },
      { key: 'vouchers', dotId: 'ev-step-dot-3', subId: 'ev-step-sub-3', num: '3', done: vchCount > 0, locked: !hasDraft, subIdle: hasDraft ? 'Opsional & ajukan' : 'Setelah draft', subActive: 'Cek & ajukan', subDone: `${vchCount} voucher` },
    ];
    evSubtabBtns.forEach((b) => {
      const key = (b.dataset.subtab || 'info') as 'info' | 'categories' | 'vouchers';
      const isActive = key === activeModalSubtab;
      const cfg = stepConfigs.find((s) => s.key === key);
      if (!cfg) return;
      b.disabled = cfg.locked;
      b.classList.toggle('is-active', isActive);
      b.classList.toggle('is-done', !isActive && cfg.done);
      b.classList.toggle('is-locked', cfg.locked);
      const dotEl = document.getElementById(cfg.dotId);
      if (dotEl) dotEl.textContent = cfg.done && !isActive ? '✓' : cfg.num;
      const subEl = document.getElementById(cfg.subId);
      if (subEl) subEl.textContent = isActive ? cfg.subActive : cfg.done ? cfg.subDone : cfg.subIdle;
    });
    if (modalStatusBadge) {
      if (editingEventDetail?.status) {
        const s = String(editingEventDetail.status).toLowerCase();
        modalStatusBadge.textContent = fmtEvStatus(editingEventDetail.status);
        modalStatusBadge.className = `studio-status-tag ${
          s === 'published' || s === 'ongoing'
            ? 'studio-status-tag--ok'
            : s === 'pending'
            ? 'studio-status-tag--warn'
            : s === 'rejected' || s === 'dibatalkan'
            ? 'studio-status-tag--danger'
            : ''
        }`;
      } else {
        modalStatusBadge.classList.add('hidden');
      }
    }
    syncStep1LivePreview();

    // 2. Venue capacity stacked strip (Public vs Complimentary) in Step 2
    const capTotal = Number(editingEventDetail?.kapasitas_venue || (document.getElementById('ev-f-cap') as HTMLInputElement | null)?.value || 0);
    const capUsed = catsList.reduce((acc: number, c: any) => acc + Number(c.kuota_total || 0), 0);
    const capComp = catsList.reduce((acc: number, c: any) => acc + Number(c.kuota_komplimen || 0), 0);
    const capPub = Math.max(0, capUsed - capComp);
    const capUsedEl = document.getElementById('ev-cap-used');
    const capTotalEl = document.getElementById('ev-cap-total');
    const catBadgeEl = document.getElementById('ev-cat-count-badge');
    const capBarEl = document.getElementById('ev-cap-bar');
    const capBarCompEl = document.getElementById('ev-cap-bar-comp');
    const capPubNumEl = document.getElementById('ev-cap-pub-num');
    const capCompNumEl = document.getElementById('ev-cap-comp-num');
    const numLocale = getStoredLanguage() === 'en' ? 'en-US' : 'id-ID';
    if (capUsedEl) capUsedEl.textContent = capUsed.toLocaleString(numLocale);
    if (capTotalEl) capTotalEl.textContent = capTotal.toLocaleString(numLocale);
    if (capPubNumEl) capPubNumEl.textContent = capPub.toLocaleString(numLocale);
    if (capCompNumEl) capCompNumEl.textContent = capComp.toLocaleString(numLocale);
    if (catBadgeEl) catBadgeEl.textContent = translate('organizerPage.capActiveTiers', { count: catsList.length });
    if (capBarEl) {
      const pubPct = capTotal > 0 ? Math.min(100, (capPub / capTotal) * 100) : 0;
      const compPct = capTotal > 0 ? Math.min(100 - pubPct, (capComp / capTotal) * 100) : 0;
      const over = capTotal > 0 && capUsed > capTotal;
      capBarEl.style.width = `${pubPct}%`;
      capBarEl.className = over ? 'studio-bar-over' : 'studio-bar-sold';
      if (capBarCompEl) capBarCompEl.style.width = `${compPct}%`;
    }
    syncZonePreview();
    syncLivePublicCardPreview();

    // 3. Publish readiness checklist in Step 3
    setChecklistItem('info', hasDraft, hasDraft ? translate('organizerPage.readyInfoOk') : translate('organizerPage.readyNotSaved'));
    setChecklistItem('poster', hasPoster, hasPoster ? translate('organizerPage.readyPosterOk') : translate('organizerPage.readyPosterMissing'));
    setChecklistItem('cats', hasCategories, hasCategories ? translate('organizerPage.readyCatsOk', { count: catsList.length }) : translate('organizerPage.readyCatsMissing'));
    setChecklistItem('vch', vchCount > 0, vchCount > 0 ? translate('organizerPage.readyVchOk', { count: vchCount }) : translate('organizerPage.readyVchOptional'), true);
    const readySummaryBadge = document.getElementById('ev-ready-summary-badge');
    if (readySummaryBadge) {
      const isReady = hasDraft && hasPoster && hasCategories;
      readySummaryBadge.textContent = isReady ? translate('organizerPage.readySummaryReady') : translate('organizerPage.readySummaryIncomplete');
      readySummaryBadge.className = isReady
        ? 'studio-status-tag studio-status-tag--ok'
        : 'studio-status-tag studio-status-tag--warn';
    }

    // 4. Unified persistent sticky footer buttons
    evModalFooter?.classList.remove('hidden');
    if (cancelEvModalBtn) {
      cancelEvModalBtn.textContent =
        activeModalSubtab === 'categories'
          ? translate('organizerPage.footerBackStep1')
          : activeModalSubtab === 'vouchers'
            ? translate('organizerPage.footerBackStep2')
            : translate('organizerPage.footerClose');
    }
    if (evFooterCoordWrap && evFooterStepHint) {
      if (activeModalSubtab === 'info') {
        evFooterCoordWrap.classList.remove('hidden');
        evFooterCoordWrap.classList.add('sm:inline-flex');
        evFooterStepHint.classList.add('hidden');
      } else {
        evFooterCoordWrap.classList.add('hidden');
        evFooterCoordWrap.classList.remove('sm:inline-flex');
        evFooterStepHint.classList.remove('hidden');
        evFooterStepHint.textContent =
          activeModalSubtab === 'categories'
            ? hasCategories
              ? translate('organizerPage.footerHintCatReady', { count: catsList.length })
              : translate('organizerPage.footerHintCatEmpty')
            : vchCount > 0
              ? translate('organizerPage.footerHintVchReady', { count: vchCount })
              : translate('organizerPage.footerHintVchEmpty');
      }
    }
    evInfoSaveStayBtn?.classList.toggle('hidden', !(activeModalSubtab === 'info' && hasDraft));
    evInfoSaveBtn?.classList.toggle('hidden', activeModalSubtab !== 'info');
    if (evInfoSaveBtn) {
      evInfoSaveBtn.textContent = hasDraft ? translate('organizerPage.footerSaveNext') : 'Buat Draft & Lanjut →';
    }
    evGotoStep3Btn?.classList.toggle('hidden', !(hasDraft && activeModalSubtab === 'categories'));
    evFinishBtn?.classList.toggle('hidden', !(hasDraft && activeModalSubtab === 'vouchers'));
    evSubmitReviewBtn?.classList.toggle('hidden', !(hasDraft && canSubmit && (activeModalSubtab === 'vouchers' || (hasPoster && hasCategories))));
  }

  function activateModalSubtab(
    subtab: 'info' | 'categories' | 'vouchers',
    opts: { scrollTop?: boolean; autoToastFrom?: 'info' | 'categories' | 'vouchers'; toastMsg?: string } = {}
  ) {
    const hasDraft = Boolean(editingEventId);
    const targetSubtab = !hasDraft && subtab !== 'info' ? 'info' : subtab;
    activeModalSubtab = targetSubtab;
    evSubpanels.forEach((p) => p.classList.toggle('hidden', p.id !== `ev-subpanel-${targetSubtab}`));
    syncWizardChrome();
    if (targetSubtab === 'info' && evModal && !evModal.classList.contains('hidden')) {
      void ensureVenueMap().then((m) => m?.resize());
    }
    if (targetSubtab === 'vouchers') applyDefaultVoucherDates();
    if (opts.scrollTop !== false && evModalScrollBody) {
      evModalScrollBody.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (opts.autoToastFrom) {
      showWizardToast(opts.toastMsg || translate('organizerPage.wizardSavedDefault'), opts.autoToastFrom);
    }
  }

  evSubtabBtns.forEach((b) =>
    b.addEventListener('click', () => {
      if (b.disabled || (!editingEventId && b.dataset.subtab !== 'info')) return;
      hideWizardToast();
      activateModalSubtab((b.dataset.subtab as 'info' | 'categories' | 'vouchers') || 'info');
    })
  );
  document.querySelectorAll<HTMLButtonElement>('[data-jump-subtab]').forEach((b) =>
    b.addEventListener('click', () => {
      hideWizardToast();
      activateModalSubtab((b.dataset.jumpSubtab as 'info' | 'categories' | 'vouchers') || 'info');
    })
  );
  evWizardToastBack?.addEventListener('click', () => {
    const target = previousAutoSubtab || 'info';
    hideWizardToast();
    activateModalSubtab(target);
  });
  evWizardToastClose?.addEventListener('click', hideWizardToast);
  evGotoStep3Btn?.addEventListener('click', () => {
    hideWizardToast();
    activateModalSubtab('vouchers');
  });

  async function closeEventModal(force = false) {
    if (!force && isWizardDirty && evModal && !evModal.classList.contains('hidden')) {
      const ok = await confirmStudioDialog({
        title: translate('organizerPage.unsavedTitle'),
        description: translate('organizerPage.unsavedDesc'),
        confirmLabel: translate('organizerPage.unsavedConfirm'),
        destructive: true,
      });
      if (!ok) return;
    }
    isWizardDirty = false;
    evModal?.classList.add('hidden');
    evModal?.classList.remove('flex');
    editingCategoryId = null;
    editingVoucherId = null;
    hideWizardToast();
    evEditCatForm?.classList.add('hidden');
    evEditVoucherForm?.classList.add('hidden');
  }
  evFinishBtn?.addEventListener('click', () => void closeEventModal(true));
  closeEvModalBtn?.addEventListener('click', () => void closeEventModal(false));
  cancelEvModalBtn?.addEventListener('click', () => {
    hideWizardToast();
    if (activeModalSubtab === 'categories') {
      activateModalSubtab('info');
      return;
    }
    if (activeModalSubtab === 'vouchers') {
      activateModalSubtab('categories');
      return;
    }
    void closeEventModal(false);
  });
  evModal?.addEventListener('click', (e) => {
    if (e.target === evModal) void closeEventModal(false);
  });

  const onEscClose = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    const drawer = document.getElementById('studio-drawer-host');
    if (drawer && !drawer.hidden) {
      closeStudioDrawer();
      return;
    }
    if (evModal && !evModal.classList.contains('hidden')) {
      closeEventModal();
    }
  };
  document.addEventListener('keydown', onEscClose);

  openCreateBtn?.addEventListener('click', () => openEventModal(null));

  async function openEventModal(evId: number | null) {
    editingEventId = evId;
    editingEventDetail = null;
    editingCategoryId = null;
    editingVoucherId = null;
    modalVouchersCache = [];
    hideWizardToast();
    evEditCatForm?.classList.add('hidden');
    evEditVoucherForm?.classList.add('hidden');
    evModal?.classList.remove('hidden');
    evModal?.classList.add('flex');
    document.getElementById('ev-info-feedback')?.classList.add('hidden');
    document.getElementById('ev-poster-msg')?.classList.add('hidden');
    document.getElementById('cat-feedback')?.classList.add('hidden');
    document.getElementById('vch-feedback')?.classList.add('hidden');
    activateModalSubtab('info', { scrollTop: false });
    if (evModalScrollBody) evModalScrollBody.scrollTop = 0;

    if (!evId) {
      isWizardDirty = false;
      if (evModalTitle) evModalTitle.textContent = 'Buat Konser Baru';
      evModalSubtabs?.classList.remove('hidden');
      posterBox?.classList.add('hidden');
      posterControls?.classList.add('hidden');
      if (posterFileLabel) posterFileLabel.textContent = 'JPG, PNG, atau WEBP · maks 2MB';
      document.getElementById('ev-poster-predraft-hint')?.classList.remove('hidden');
      if (optionalDetailsEl) optionalDetailsEl.open = false;
      setModalPosterPreview(null);
      evInfoForm?.reset();
      ['ev-f-name', 'ev-f-artis', 'ev-f-genre', 'ev-f-kota', 'ev-f-alamat', 'ev-f-lokasi', 'ev-f-start', 'ev-f-end', 'ev-f-cap', 'ev-f-pin', 'ev-f-desc', 'ev-f-facilities', 'ev-f-rules'].forEach((fid) => {
        const el = document.getElementById(fid) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
        if (el) el.disabled = false;
      });
      const pinGenBtn = document.getElementById('ev-pin-gen-btn') as HTMLButtonElement | null;
      if (pinGenBtn) pinGenBtn.disabled = false;
      if (evInfoSaveBtn) evInfoSaveBtn.disabled = false;
      if (evInfoSaveStayBtn) evInfoSaveStayBtn.disabled = false;
      if (evLineupRowsEl) evLineupRowsEl.innerHTML = '';
      if (evRundownRowsEl) evRundownRowsEl.innerHTML = '';
      appendLineupRow();
      appendRundownRow({
        time: '18:00 WIB',
        title: translate('organizerPage.defaultRundownTitle'),
        description: translate('organizerPage.defaultRundownDesc'),
      });
      (document.getElementById('ev-f-lokasi') as HTMLInputElement).value = '-6.2186,106.8026';
      (document.getElementById('ev-f-cap') as HTMLInputElement).value = '5000';
      const d1 = new Date(Date.now() + 14 * 86400000);
      const d2 = new Date(d1.getTime() + 4 * 3600000);
      (document.getElementById('ev-f-start') as HTMLInputElement).value = toLocalInputValue(d1.toISOString());
      (document.getElementById('ev-f-end') as HTMLInputElement).value = toLocalInputValue(d2.toISOString());
      void ensureVenueMap().then((m) => {
        m?.syncFromInput(false);
        m?.resize();
      });
      refreshLivePricePreviews();
      syncWizardChrome();
      return;
    }

    isWizardDirty = false;
    if (evModalTitle) evModalTitle.textContent = translate('organizerPage.modalEditTitle', { id: evId });
    evModalSubtabs?.classList.remove('hidden');
    document.getElementById('ev-poster-predraft-hint')?.classList.add('hidden');
    posterBox?.classList.remove('hidden');
    posterControls?.classList.remove('hidden');
    if (posterFileLabel) posterFileLabel.textContent = 'JPG, PNG, atau WEBP · maks 2MB';
    void ensureVenueMap().then((m) => m?.resize());
    await hydrateModalEventDetail(evId);
    refreshLivePricePreviews();
  }

  async function hydrateModalEventDetail(evId: number) {
    evModalScrollBody?.setAttribute('aria-busy', 'true');
    if (evCategoriesList) evCategoriesList.innerHTML = buildModalCategorySkeleton(3);
    if (evVouchersList) evVouchersList.innerHTML = buildModalVoucherSkeleton(3);
    try {
      const detail = await api.get<any>(`/events/${evId}`);
      editingEventDetail = detail;
      if (evModalTitle) evModalTitle.textContent = String(detail.nama_event || `Konser #${evId}`);
      setModalPosterPreview(detail.poster_url);
      isWizardDirty = false;
      (document.getElementById('ev-f-name') as HTMLInputElement).value = detail.nama_event || '';
      (document.getElementById('ev-f-artis') as HTMLInputElement).value = detail.artis || '';
      (document.getElementById('ev-f-genre') as HTMLInputElement).value = detail.genre || '';
      (document.getElementById('ev-f-kota') as HTMLInputElement).value = detail.kota || '';
      (document.getElementById('ev-f-alamat') as HTMLInputElement).value = detail.alamat || '';
      (document.getElementById('ev-f-lokasi') as HTMLInputElement).value = detail.lat && detail.lng ? `${detail.lat},${detail.lng}` : '-6.2186,106.8026';
      void ensureVenueMap().then((m) => m?.syncFromInput(true));
      (document.getElementById('ev-f-start') as HTMLInputElement).value = toLocalInputValue(detail.tanggal_mulai);
      (document.getElementById('ev-f-end') as HTMLInputElement).value = toLocalInputValue(detail.tanggal_selesai);
      (document.getElementById('ev-f-cap') as HTMLInputElement).value = String(detail.kapasitas_venue || 5000);
      (document.getElementById('ev-f-pin') as HTMLInputElement).value = detail.scanner_pin || '';
      (document.getElementById('ev-f-desc') as HTMLTextAreaElement).value = detail.deskripsi || '';
      const facList = parseJsonArrayField(detail.facilities);
      const ruleList = parseJsonArrayField(detail.rules);
      (document.getElementById('ev-f-facilities') as HTMLTextAreaElement).value = facList.join('\n');
      (document.getElementById('ev-f-rules') as HTMLTextAreaElement).value = ruleList.join('\n');

      const lineups = parseJsonArrayField(detail.lineup);
      if (evLineupRowsEl) {
        evLineupRowsEl.innerHTML = '';
        if (lineups.length > 0) lineups.forEach((l: any) => appendLineupRow(l));
        else appendLineupRow();
      }
      const rundowns = parseJsonArrayField(detail.rundown);
      if (evRundownRowsEl) {
        evRundownRowsEl.innerHTML = '';
        if (rundowns.length > 0) rundowns.forEach((r: any) => appendRundownRow(r));
        else appendRundownRow();
      }
      if (optionalDetailsEl) {
        optionalDetailsEl.open = lineups.length > 0 || rundowns.length > 1 || facList.length > 0 || ruleList.length > 0;
      }

      renderModalCategories(detail);
      await loadModalVouchers(evId);

      const st = String(detail.status || '');
      const isLockedFinal = st === 'selesai' || st === 'dibatalkan';
      const isLiveLocked = st === 'published' || st === 'ongoing';
      ['ev-f-name', 'ev-f-alamat', 'ev-f-lokasi', 'ev-f-start', 'ev-f-end'].forEach((fid) => {
        const el = document.getElementById(fid) as HTMLInputElement | null;
        if (el) el.disabled = isLockedFinal || isLiveLocked;
      });
      ['ev-f-artis', 'ev-f-genre', 'ev-f-kota', 'ev-f-cap', 'ev-f-pin', 'ev-f-desc', 'ev-f-facilities', 'ev-f-rules'].forEach((fid) => {
        const el = document.getElementById(fid) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
        if (el) el.disabled = isLockedFinal;
      });
      const pinGenBtn = document.getElementById('ev-pin-gen-btn') as HTMLButtonElement | null;
      if (pinGenBtn) pinGenBtn.disabled = isLockedFinal;
      if (evInfoSaveBtn) evInfoSaveBtn.disabled = isLockedFinal;
      if (evInfoSaveStayBtn) evInfoSaveStayBtn.disabled = isLockedFinal;
      if (isLockedFinal) {
        showInlineMsg(document.getElementById('ev-info-feedback'), `Event berstatus "${fmtEvStatus(st)}" sudah terkunci dan bersifat read-only.`);
      } else if (isLiveLocked) {
        showInlineMsg(document.getElementById('ev-info-feedback'), `Event sedang ${fmtEvStatus(st)}: judul, jadwal, alamat, dan titik peta dikunci. Kamu masih bisa memperbarui deskripsi, lineup, rundown, fasilitas, aturan, genre, kota, kapasitas, dan PIN scanner.`);
      }
      syncWizardChrome();
    } catch (err: any) {
      if (evCategoriesList) evCategoriesList.innerHTML = '';
      if (evVouchersList) evVouchersList.innerHTML = '';
      showInlineMsg(document.getElementById('ev-info-feedback'), localizeApiError(err?.message, 'organizerPage.loadDetailErr'), true);
    } finally {
      evModalScrollBody?.removeAttribute('aria-busy');
    }
  }

  evInfoForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitter = (e as SubmitEvent).submitter as HTMLButtonElement | null;
    const saveMode = submitter?.dataset.evSaveMode || 'next';
    const fb = document.getElementById('ev-info-feedback');
    const startVal = (document.getElementById('ev-f-start') as HTMLInputElement).value;
    const endVal = (document.getElementById('ev-f-end') as HTMLInputElement).value;
    const pinVal = (document.getElementById('ev-f-pin') as HTMLInputElement).value.trim();

    const startMs = Date.parse(startVal);
    const endMs = Date.parse(endVal);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs) {
      showInlineMsg(fb, translate('organizerPage.endBeforeStartErr'), true);
      (document.getElementById('ev-f-end') as HTMLInputElement | null)?.focus();
      return;
    }

    const facilities = (document.getElementById('ev-f-facilities') as HTMLTextAreaElement).value
      .split('\n').map((s) => s.trim()).filter(Boolean);
    const rules = (document.getElementById('ev-f-rules') as HTMLTextAreaElement).value
      .split('\n').map((s) => s.trim()).filter(Boolean);
    const lineup = readLineupRows();
    const rundown = readRundownRows();

    const genreVal = (document.getElementById('ev-f-genre') as HTMLInputElement | null)?.value.trim() || '';
    const kotaVal = (document.getElementById('ev-f-kota') as HTMLInputElement | null)?.value.trim() || '';

    const currentStatus = String(editingEventDetail?.status || '');
    if (editingEventId && (currentStatus === 'selesai' || currentStatus === 'dibatalkan')) {
      showInlineMsg(fb, `Event berstatus "${fmtEvStatus(currentStatus)}" sudah terkunci dan tidak dapat diubah.`, true);
      return;
    }
    const isLiveEvent = Boolean(editingEventId && (currentStatus === 'published' || currentStatus === 'ongoing'));

    const payload: any = {
      ...(isLiveEvent
        ? {}
        : {
            nama_event: (document.getElementById('ev-f-name') as HTMLInputElement).value.trim(),
            alamat: (document.getElementById('ev-f-alamat') as HTMLInputElement).value.trim(),
            lokasi: (document.getElementById('ev-f-lokasi') as HTMLInputElement).value.trim(),
            tanggal_mulai: new Date(startVal).toISOString(),
            tanggal_selesai: new Date(endVal).toISOString(),
          }),
      artis: (document.getElementById('ev-f-artis') as HTMLInputElement).value.trim(),
      ...(genreVal ? { genre: genreVal } : {}),
      ...(kotaVal ? { kota: kotaVal } : {}),
      kapasitas_venue: Number((document.getElementById('ev-f-cap') as HTMLInputElement).value || 5000),
      deskripsi: (document.getElementById('ev-f-desc') as HTMLTextAreaElement).value.trim(),
      ...(pinVal ? { scanner_pin: pinVal } : {}),
      ...(editingEventId || lineup.length > 0 ? { lineup } : {}),
      ...(editingEventId || rundown.length > 0 ? { rundown } : {}),
      ...(editingEventId || facilities.length > 0 ? { facilities } : {}),
      ...(editingEventId || rules.length > 0 ? { rules } : {}),
    };

    if (evInfoSaveBtn) evInfoSaveBtn.disabled = true;
    if (evInfoSaveStayBtn) evInfoSaveStayBtn.disabled = true;
    try {
      if (!editingEventId) {
        const created = await api.post<any>('/create/event', payload);
        const newId = Number(created.id || created.event_id);
        editingEventId = newId;
        isWizardDirty = false;
        evModalSubtabs?.classList.remove('hidden');
        document.getElementById('ev-poster-predraft-hint')?.classList.add('hidden');
        posterBox?.classList.remove('hidden');
        posterControls?.classList.remove('hidden');
        await hydrateModalEventDetail(newId);
        showInlineMsg(fb, translate('organizerPage.draftCreatedMsg'));
        showWizardToast(translate('organizerPage.draftCreatedToast'), null);
        evModalScrollBody?.scrollTo({ top: 0, behavior: 'smooth' });
        await deps.onEventsChanged();
      } else {
        await api.patch(`/events/${editingEventId}`, payload);
        await hydrateModalEventDetail(editingEventId);
        await deps.onEventsChanged();
        if (saveMode === 'next') {
          activateModalSubtab('categories', {
            autoToastFrom: 'info',
            toastMsg: translate('organizerPage.detailSavedNextToast'),
          });
        } else {
          showInlineMsg(fb, translate('organizerPage.detailUpdatedMsg'));
          showWizardToast(translate('organizerPage.detailUpdatedToast'), null);
        }
      }
    } catch (err: any) {
      showInlineMsg(fb, localizeApiError(err?.message, 'organizerPage.saveEventErr'), true);
    } finally {
      if (evInfoSaveBtn) evInfoSaveBtn.disabled = false;
      if (evInfoSaveStayBtn) evInfoSaveStayBtn.disabled = false;
    }
  });

  async function uploadPosterFile(file: File) {
    if (!editingEventId) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showInlineMsg(document.getElementById('ev-poster-msg'), translate('organizerPage.posterBadTypeErr'), true);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showInlineMsg(document.getElementById('ev-poster-msg'), translate('organizerPage.posterTooBigErr'), true);
      return;
    }
    const fd = new FormData();
    fd.append('poster', file);
    if (posterUploadBtn) {
      posterUploadBtn.disabled = true;
      posterUploadBtn.textContent = translate('organizerPage.posterUploadingBtn');
    }
    try {
      const res = await api.upload<any>(`/events/${editingEventId}/poster`, fd);
      if (res?.poster_url) {
        setModalPosterPreview(res.poster_url);
        if (editingEventDetail) editingEventDetail.poster_url = res.poster_url;
      }
      showInlineMsg(document.getElementById('ev-poster-msg'), translate('organizerPage.posterUploadedMsg'));
      await deps.onEventsChanged();
      const noCatsYet = !Array.isArray(editingEventDetail?.categories) || editingEventDetail.categories.length === 0;
      if (noCatsYet) {
        activateModalSubtab('categories', {
          autoToastFrom: 'info',
          toastMsg: translate('organizerPage.posterNextToast'),
        });
      } else {
        syncWizardChrome();
        showWizardToast(translate('organizerPage.posterUpdatedToast'), null);
      }
    } catch (err: any) {
      showInlineMsg(document.getElementById('ev-poster-msg'), localizeApiError(err?.message, 'organizerPage.posterUploadErr'), true);
    } finally {
      if (posterUploadBtn) {
        posterUploadBtn.disabled = false;
        posterUploadBtn.textContent = translate('organizerPage.posterUploadBtn');
      }
    }
  }

  posterUploadBtn?.addEventListener('click', async () => {
    if (!editingEventId || !posterFileInput?.files?.[0]) {
      showInlineMsg(document.getElementById('ev-poster-msg'), translate('organizerPage.posterSelectErr'), true);
      return;
    }
    await uploadPosterFile(posterFileInput.files[0]);
  });

  posterBox?.addEventListener('click', () => {
    if (editingEventId) posterFileInput?.click();
  });
  posterBox?.addEventListener('dragover', (e) => {
    e.preventDefault();
    posterBox.classList.add('is-dragover');
  });
  posterBox?.addEventListener('dragleave', () => posterBox.classList.remove('is-dragover'));
  posterBox?.addEventListener('drop', (e) => {
    e.preventDefault();
    posterBox.classList.remove('is-dragover');
    const file = (e as DragEvent).dataTransfer?.files?.[0];
    if (file) void uploadPosterFile(file);
  });

  evSubmitReviewBtn?.addEventListener('click', async () => {
    if (!editingEventId) return;
    evSubmitReviewBtn.disabled = true;
    try {
      await api.patch(`/events/${editingEventId}/submit`, {});
      showInlineMsg(document.getElementById('ev-info-feedback'), translate('organizerPage.reviewSubmittedMsg'));
      showWizardToast(translate('organizerPage.reviewSubmittedToast'), null);
      await hydrateModalEventDetail(editingEventId);
      await deps.onEventsChanged();
    } catch (err: any) {
      const errMsg = localizeApiError(err?.message, 'organizerPage.reviewSubmitErr');
      showInlineMsg(document.getElementById('ev-info-feedback'), errMsg, true);
      showWizardToast(translate('organizerPage.reviewSubmitToastErr', { msg: errMsg }), null);
    } finally {
      evSubmitReviewBtn.disabled = false;
    }
  });

  function renderModalCategories(detail: any) {
    if (!evCategoriesList) return;
    const cats = Array.isArray(detail.categories) ? detail.categories : [];
    if (cats.length === 0) {
      evCategoriesList.innerHTML = renderEmptyState({
        icon: 'ticketLayers',
        title: translate('organizerPage.catEmptyTitle'),
        description: translate('organizerPage.catEmpty'),
        density: 'inline',
      });
      return;
    }
    evCategoriesList.innerHTML = cats
      .map(
        (c: any) => `
        <div class="studio-subcard flex flex-wrap items-center justify-between gap-3 text-xs">
          <div class="space-y-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <strong class="text-sm" style="color:var(--ink);">${escapeHtml(c.nama_kategori)}</strong>
              ${c.zone_code ? `<span class="studio-status-tag studio-status-tag--accent studio-mono">${escapeHtml(c.zone_code)}</span>` : ''}
              ${Number(c.kuota_tersedia) <= 0 ? `<span class="studio-status-tag studio-status-tag--danger">Habis</span>` : ''}
            </div>
            <span class="block" style="color:var(--subtle);">
              ${escapeHtml(translate('organizerPage.catLine', { price: formatRupiah(c.harga), avail: Number(c.kuota_tersedia), total: Number(c.kuota_total), comp: Number(c.kuota_komplimen || 0), max: Number(c.max_per_transaksi ?? 4) }))}
            </span>
            ${(c.sales_start_at || c.sales_end_at) ? `<span class="block text-[11px]" style="color:var(--subtle);">Presale: ${escapeHtml(c.sales_start_at ? formatDateIndo(c.sales_start_at) : 'Sekarang')} – ${escapeHtml(c.sales_end_at ? formatDateIndo(c.sales_end_at) : 'Selesai')}</span>` : ''}
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" data-edit-cat="${c.id}" class="studio-btn studio-btn-secondary studio-btn-sm">
              ${escapeHtml(translate('organizerPage.catEditBtn'))}
            </button>
            <button type="button" data-del-cat="${c.id}" class="studio-btn studio-btn-danger studio-btn-sm">
              ${escapeHtml(translate('organizerPage.catDeleteBtn'))}
            </button>
          </div>
        </div>
      `
      )
      .join('');
  }

  document.getElementById('edit-cat-cancel-btn')?.addEventListener('click', () => {
    editingCategoryId = null;
    evEditCatForm?.classList.add('hidden');
  });

  evCategoriesList?.addEventListener('click', async (e) => {
    const target = e.target as HTMLElement;
    const editBtn = target.closest('[data-edit-cat]') as HTMLButtonElement | null;
    if (editBtn && editingEventDetail) {
      const catId = Number(editBtn.dataset.editCat);
      const cat = (editingEventDetail.categories || []).find((x: any) => Number(x.id) === catId);
      if (!cat) return;
      editingCategoryId = catId;
      const label = document.getElementById('edit-cat-id-label');
      if (label) label.textContent = String(catId);
      (document.getElementById('edit-cat-f-name') as HTMLInputElement).value = cat.nama_kategori || '';
      const priceEl = document.getElementById('edit-cat-f-price') as HTMLInputElement;
      priceEl.value = String(Number(cat.harga || 0));
      const priceLocked = editingEventDetail.status !== 'draft' && editingEventDetail.status !== 'rejected';
      priceEl.disabled = priceLocked;
      document.getElementById('edit-cat-price-lock-note')?.classList.toggle('hidden', !priceLocked);
      (document.getElementById('edit-cat-f-quota') as HTMLInputElement).value = String(Number(cat.kuota_total || 1));
      (document.getElementById('edit-cat-f-compliment') as HTMLInputElement).value = String(Number(cat.kuota_komplimen || 0));
      (document.getElementById('edit-cat-f-max') as HTMLInputElement).value = String(Number(cat.max_per_transaksi ?? 4));
      const toLocalInput = (iso?: string | null) => {
        if (!iso) return '';
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '';
        const offset = d.getTimezoneOffset() * 60000;
        return new Date(d.getTime() - offset).toISOString().slice(0, 16);
      };
      const editStartEl = document.getElementById('edit-cat-f-sale-start') as HTMLInputElement | null;
      const editEndEl = document.getElementById('edit-cat-f-sale-end') as HTMLInputElement | null;
      const editZoneEl = document.getElementById('edit-cat-f-zone') as HTMLSelectElement | null;
      if (editStartEl) editStartEl.value = toLocalInput(cat.sales_start_at);
      if (editEndEl) editEndEl.value = toLocalInput(cat.sales_end_at);
      if (editZoneEl) editZoneEl.value = cat.zone_code || '';
      refreshLivePricePreviews();
      evEditCatForm?.classList.remove('hidden');
      syncZonePreview();
      evEditCatForm?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      (document.getElementById('edit-cat-f-name') as HTMLInputElement | null)?.focus();
      return;
    }

    const btn = target.closest('[data-del-cat]') as HTMLButtonElement | null;
    if (!btn || !editingEventId) return;
    const catId = Number(btn.dataset.delCat);
    const ok = await confirmStudioDialog({
      title: translate('organizerPage.catDeleteModalTitle'),
      description: translate('organizerPage.catDeleteConfirm'),
      confirmLabel: translate('organizerPage.catDeleteBtn'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/events/${editingEventId}/categories/${catId}`);
      await hydrateModalEventDetail(editingEventId);
      await deps.onEventsChanged();
    } catch (err: any) {
      showInlineMsg(document.getElementById('cat-feedback'), localizeApiError(err?.message, 'organizerPage.catDeleteErr'), true);
    }
  });

  evEditCatForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!editingEventId || !editingCategoryId) return;
    const fb = document.getElementById('cat-feedback');
    const priceEl = document.getElementById('edit-cat-f-price') as HTMLInputElement;
    const payload: any = {
      nama_kategori: (document.getElementById('edit-cat-f-name') as HTMLInputElement).value.trim(),
      kuota_total: Number((document.getElementById('edit-cat-f-quota') as HTMLInputElement).value),
      kuota_komplimen: Number((document.getElementById('edit-cat-f-compliment') as HTMLInputElement).value || 0),
      max_per_transaksi: Number((document.getElementById('edit-cat-f-max') as HTMLInputElement).value || 4),
      sales_start_at: (document.getElementById('edit-cat-f-sale-start') as HTMLInputElement | null)?.value
        ? new Date((document.getElementById('edit-cat-f-sale-start') as HTMLInputElement).value).toISOString()
        : null,
      sales_end_at: (document.getElementById('edit-cat-f-sale-end') as HTMLInputElement | null)?.value
        ? new Date((document.getElementById('edit-cat-f-sale-end') as HTMLInputElement).value).toISOString()
        : null,
      zone_code: (document.getElementById('edit-cat-f-zone') as HTMLSelectElement | null)?.value || null,
    };
    if (!priceEl.disabled) {
      payload.harga = Number(priceEl.value);
    }
    try {
      await api.patch(`/events/${editingEventId}/categories/${editingCategoryId}`, payload);
      editingCategoryId = null;
      evEditCatForm.classList.add('hidden');
      showInlineMsg(fb, translate('organizerPage.catUpdateSuccess'));
      await hydrateModalEventDetail(editingEventId);
      await deps.onEventsChanged();
    } catch (err: any) {
      showInlineMsg(fb, localizeApiError(err?.message, 'organizerPage.catUpdateErr'), true);
    }
  });

  evAddCatForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!editingEventId) return;
    const submitter = (e as SubmitEvent).submitter as HTMLButtonElement | null;
    const mode = submitter?.dataset.catMode || 'stay';
    const stayBtn = document.getElementById('cat-add-stay-btn') as HTMLButtonElement | null;
    const nextBtn = document.getElementById('cat-add-next-btn') as HTMLButtonElement | null;
    const fb = document.getElementById('cat-feedback');
    const catName = (document.getElementById('cat-f-name') as HTMLInputElement).value.trim();
    if (stayBtn) stayBtn.disabled = true;
    if (nextBtn) nextBtn.disabled = true;
    try {
      await api.post(`/events/${editingEventId}/categories`, {
        nama_kategori: catName,
        harga: Number((document.getElementById('cat-f-price') as HTMLInputElement).value),
        kuota_total: Number((document.getElementById('cat-f-quota') as HTMLInputElement).value),
        kuota_komplimen: Number((document.getElementById('cat-f-compliment') as HTMLInputElement).value || 0),
        max_per_transaksi: Number((document.getElementById('cat-f-max') as HTMLInputElement).value || 4),
        sales_start_at: (document.getElementById('cat-f-sale-start') as HTMLInputElement | null)?.value
          ? new Date((document.getElementById('cat-f-sale-start') as HTMLInputElement).value).toISOString()
          : null,
        sales_end_at: (document.getElementById('cat-f-sale-end') as HTMLInputElement | null)?.value
          ? new Date((document.getElementById('cat-f-sale-end') as HTMLInputElement).value).toISOString()
          : null,
        zone_code: (document.getElementById('cat-f-zone') as HTMLSelectElement | null)?.value || null,
      });
      evAddCatForm.reset();
      (document.getElementById('cat-f-compliment') as HTMLInputElement).value = '0';
      (document.getElementById('cat-f-max') as HTMLInputElement).value = '4';
      refreshLivePricePreviews();
      await hydrateModalEventDetail(editingEventId);
      await deps.onEventsChanged();
      if (mode === 'next') {
        activateModalSubtab('vouchers', {
          autoToastFrom: 'categories',
          toastMsg: translate('organizerPage.catAddNextToast', { name: catName }),
        });
      } else {
        showInlineMsg(fb, translate('organizerPage.catAddStayMsg', { name: catName }));
        showWizardToast(translate('organizerPage.catAddStayToast', { name: catName }), null);
      }
    } catch (err: any) {
      showInlineMsg(fb, localizeApiError(err?.message, 'organizerPage.catAddErr'), true);
    } finally {
      if (stayBtn) stayBtn.disabled = false;
      if (nextBtn) nextBtn.disabled = false;
    }
  });

  function paintModalVouchers() {
    if (!evVouchersList) return;
    const rows = modalVouchersCache;
    if (rows.length === 0) {
      evVouchersList.innerHTML = renderEmptyState({
        icon: 'promoTag',
        title: translate('organizerPage.vchEmptyTitle'),
        description: translate('organizerPage.vchEmpty'),
        density: 'inline',
      });
      syncWizardChrome();
      return;
    }
    evVouchersList.innerHTML = rows
      .map((v) => {
        const discText = v.diskon_persen ? `${v.diskon_persen}%` : formatRupiah(v.diskon_nominal || 0);
        const maxCap = Number(v.max_diskon || 0) > 0 ? translate('organizerPage.vchMaxCap', { amount: formatRupiah(v.max_diskon) }) : '';
        const isExpired = Boolean(v.berlaku_sampai && new Date(v.berlaku_sampai).getTime() < Date.now());
        const statusLabel = isExpired ? translate('organizerPage.vchExpired') : v.is_active ? translate('organizerPage.vchActive') : translate('organizerPage.vchInactive');
        const statusClass = isExpired
          ? 'studio-status-tag--danger'
          : v.is_active
            ? 'studio-status-tag--ok'
            : '';
        return `
          <div class="studio-subcard flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <strong class="studio-mono text-sm" style="color:var(--accent);">${escapeHtml(v.kode_voucher)}</strong>
                <span class="studio-status-tag ${statusClass}">${escapeHtml(statusLabel)}</span>
              </div>
              <span class="block mt-1" style="color:var(--subtle);">
                ${escapeHtml(translate('organizerPage.vchMetaLine', { disc: discText, maxCap, used: Number(v.kuota_terpakai || 0), total: Number(v.kuota_total), date: formatDateIndo(v.berlaku_sampai, { showTime: false }) }))}
              </span>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" data-copy-vch="${escapeHtml(v.kode_voucher)}" class="studio-btn studio-btn-ghost studio-btn-sm">
                ${escapeHtml(translate('organizerPage.promosCopyCode'))}
              </button>
              <button type="button" data-edit-vch="${v.id}" class="studio-btn studio-btn-secondary studio-btn-sm">
                ${escapeHtml(translate('organizerPage.catEditBtn'))}
              </button>
              <button type="button" data-toggle-vch="${v.id}" data-active="${v.is_active ? '1' : '0'}" class="studio-btn studio-btn-secondary studio-btn-sm">
                ${escapeHtml(v.is_active ? translate('organizerPage.vchDisableBtn') : translate('organizerPage.vchEnableBtn'))}
              </button>
              <button type="button" data-del-vch="${v.id}" class="studio-btn studio-btn-danger studio-btn-sm">
                ${escapeHtml(translate('organizerPage.catDeleteBtn'))}
              </button>
            </div>
          </div>
        `;
      })
      .join('');
    syncWizardChrome();
  }

  async function loadModalVouchers(evId: number) {
    if (!evVouchersList) return;
    evVouchersList.innerHTML = buildModalVoucherSkeleton(3);
    try {
      const list = await api.get<any[]>(`/events/${evId}/vouchers`);
      modalVouchersCache = Array.isArray(list) ? list : [];
      paintModalVouchers();
    } catch (err: any) {
      evVouchersList.innerHTML = `<div class="studio-subcard text-xs flex items-center justify-between gap-2" style="color:var(--danger);">
        <span>${escapeHtml(localizeApiError(err?.message, 'organizerPage.vchLoadErr'))}</span>
        <button type="button" id="modal-vch-retry-btn" class="studio-btn studio-btn-secondary studio-btn-sm">${escapeHtml(translate('organizerPage.retryBtn'))}</button>
      </div>`;
      document.getElementById('modal-vch-retry-btn')?.addEventListener('click', () => void loadModalVouchers(evId));
    }
  }

  document.getElementById('edit-vch-cancel-btn')?.addEventListener('click', () => {
    editingVoucherId = null;
    evEditVoucherForm?.classList.add('hidden');
  });

  evVouchersList?.addEventListener('click', async (e) => {
    if (!editingEventId) return;
    const target = e.target as HTMLElement;
    const copyVch = target.closest('[data-copy-vch]') as HTMLElement | null;
    if (copyVch) {
      void copyToClipboard(copyVch.dataset.copyVch || '');
      return;
    }
    const editBtn = target.closest('[data-edit-vch]') as HTMLButtonElement | null;
    if (editBtn) {
      const vid = Number(editBtn.dataset.editVch);
      const v = modalVouchersCache.find((item) => Number(item.id) === vid);
      if (!v) return;
      editingVoucherId = vid;
      const lbl = document.getElementById('edit-vch-code-label');
      if (lbl) lbl.textContent = String(v.kode_voucher || '');
      (document.getElementById('edit-vch-f-quota') as HTMLInputElement).value = String(Number(v.kuota_total || 1));
      (document.getElementById('edit-vch-f-min') as HTMLInputElement).value = String(Number(v.min_transaksi || 0));
      (document.getElementById('edit-vch-f-max-disc') as HTMLInputElement).value = String(Number(v.max_diskon || 0));
      (document.getElementById('edit-vch-f-end') as HTMLInputElement).value = toLocalInputValue(v.berlaku_sampai);
      evEditVoucherForm?.classList.remove('hidden');
      return;
    }

    const toggleBtn = target.closest('[data-toggle-vch]') as HTMLButtonElement | null;
    if (toggleBtn) {
      const vid = Number(toggleBtn.dataset.toggleVch);
      const curActive = toggleBtn.dataset.active === '1';
      try {
        await api.patch(`/events/${editingEventId}/vouchers/${vid}`, { is_active: !curActive });
        await loadModalVouchers(editingEventId);
      } catch (err: any) {
        showInlineMsg(document.getElementById('vch-feedback'), localizeApiError(err?.message, 'organizerPage.vchUpdateErr'), true);
      }
      return;
    }

    const delBtn = target.closest('[data-del-vch]') as HTMLButtonElement | null;
    if (delBtn) {
      const vid = Number(delBtn.dataset.delVch);
      const ok = await confirmStudioDialog({
        title: translate('organizerPage.vchDeleteModalTitle'),
        description: translate('organizerPage.vchDeleteConfirm'),
        confirmLabel: translate('organizerPage.catDeleteBtn'),
        destructive: true,
      });
      if (!ok) return;
      try {
        await api.delete(`/events/${editingEventId}/vouchers/${vid}`);
        await loadModalVouchers(editingEventId);
      } catch (err: any) {
        showInlineMsg(document.getElementById('vch-feedback'), localizeApiError(err?.message, 'organizerPage.vchDeleteErr'), true);
      }
    }
  });

  evEditVoucherForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!editingEventId || !editingVoucherId) return;
    const fb = document.getElementById('vch-feedback');
    const endVal = (document.getElementById('edit-vch-f-end') as HTMLInputElement).value;
    try {
      await api.patch(`/events/${editingEventId}/vouchers/${editingVoucherId}`, {
        kuota_total: Number((document.getElementById('edit-vch-f-quota') as HTMLInputElement).value),
        min_transaksi: Number((document.getElementById('edit-vch-f-min') as HTMLInputElement).value || 0),
        max_diskon: Number((document.getElementById('edit-vch-f-max-disc') as HTMLInputElement).value || 0),
        berlaku_sampai: new Date(endVal).toISOString(),
      });
      editingVoucherId = null;
      evEditVoucherForm.classList.add('hidden');
      showInlineMsg(fb, translate('organizerPage.vchUpdateSuccess'));
      await loadModalVouchers(editingEventId);
    } catch (err: any) {
      showInlineMsg(fb, localizeApiError(err?.message, 'organizerPage.vchUpdateFail'), true);
    }
  });

  evAddVoucherForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!editingEventId) return;
    const fb = document.getElementById('vch-feedback');
    const vType = (document.getElementById('vch-f-type') as HTMLSelectElement).value;
    const vVal = Number((document.getElementById('vch-f-val') as HTMLInputElement).value);
    const maxDiscVal = Number((document.getElementById('vch-f-max-disc') as HTMLInputElement).value || 0);
    const startVal = (document.getElementById('vch-f-start') as HTMLInputElement).value;
    const endVal = (document.getElementById('vch-f-end') as HTMLInputElement).value;

    try {
      await api.post(`/events/${editingEventId}/vouchers`, {
        kode_voucher: (document.getElementById('vch-f-code') as HTMLInputElement).value.trim().toUpperCase(),
        ...(vType === 'persen' ? { diskon_persen: vVal } : { diskon_nominal: vVal }),
        kuota_total: Number((document.getElementById('vch-f-quota') as HTMLInputElement).value),
        min_transaksi: Number((document.getElementById('vch-f-min') as HTMLInputElement).value || 0),
        ...(maxDiscVal > 0 ? { max_diskon: maxDiscVal } : {}),
        berlaku_mulai: new Date(startVal).toISOString(),
        berlaku_sampai: new Date(endVal).toISOString(),
      });
      evAddVoucherForm.reset();
      (document.getElementById('vch-f-quota') as HTMLInputElement).value = '50';
      (document.getElementById('vch-f-min') as HTMLInputElement).value = '0';
      applyDefaultVoucherDates();
      refreshLivePricePreviews();
      showInlineMsg(fb, translate('organizerPage.vchCreateSuccess'));
      await loadModalVouchers(editingEventId);
      showWizardToast(translate('organizerPage.vchCreateToast'), null);
    } catch (err: any) {
      showInlineMsg(fb, localizeApiError(err?.message, 'organizerPage.vchCreateErr'), true);
    }
  });

  return {
    openEventModal: (id) => openEventModal(id),
    onLangChange: () => {
      if (!evModal.classList.contains('hidden')) {
        syncWizardChrome();
        refreshLivePricePreviews();
        if (editingEventDetail) {
          if (evModalTitle && editingEventId) {
            evModalTitle.textContent = String(editingEventDetail.nama_event || `Konser #${editingEventId}`);
          }
          renderModalCategories(editingEventDetail);
          paintModalVouchers();
        } else if (evModalTitle) {
          evModalTitle.textContent = translate('organizerPage.modalNewTitle');
        }
      }
    },
    destroy: () => {
      isDisposed = true;
      document.removeEventListener('keydown', onEscClose);
      venueMap?.destroy();
    },
  };
}
