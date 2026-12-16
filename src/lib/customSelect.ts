import { EMPTY_STATE_ICONS } from '../components/ui/icons';
import { translate } from '../scripts/i18n';
import type { TranslationKey } from '../i18n/translations';

export type CustomSelectVariant = 'studio' | 'catalog' | 'scanner' | 'scanner-overlay';
export type CustomSelectSearchMode = 'auto' | 'always' | 'never';

export interface CustomSelectOptions {
  variant?: CustomSelectVariant;
  searchable?: CustomSelectSearchMode;
  searchPlaceholder?: string;
  searchPlaceholderKey?: string;
  emptyText?: string;
  prefix?: string;
  prefixKey?: string;
  mono?: boolean;
  minPopoverWidth?: number;
}

export interface CustomSelectHandle {
  sync: () => void;
  open: () => void;
  close: (returnFocus?: boolean) => void;
  destroy: () => void;
}

interface InternalOptionItem {
  kind: 'group' | 'option';
  label: string;
  value?: string;
  keywords?: string;
  disabled?: boolean;
  selected?: boolean;
  index?: number;
}

interface EnhancedRecord {
  select: HTMLSelectElement;
  wrapper: HTMLDivElement;
  trigger: HTMLButtonElement;
  prefixEl: HTMLSpanElement | null;
  valueEl: HTMLSpanElement;
  handle: CustomSelectHandle;
  opts: Required<Pick<CustomSelectOptions, 'variant' | 'searchable' | 'mono'>> &
    Omit<CustomSelectOptions, 'variant' | 'searchable' | 'mono'>;
  destroy: () => void;
  isOpen: () => boolean;
  close: (returnFocus?: boolean) => void;
}

const AUTO_SEARCH_THRESHOLD = 5;
const CHEVRON_SVG =
  '<svg class="ag-cs__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const SEARCH_SVG =
  '<svg class="ag-cs-popover__search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';
const CHECK_SVG =
  '<svg class="ag-cs__opt-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

const registry = new WeakMap<HTMLSelectElement, EnhancedRecord>();
const activeRecords = new Set<EnhancedRecord>();
let idCounter = 0;
let openRecord: EnhancedRecord | null = null;
let globalLangBound = false;

const nativeValueDesc =
  typeof HTMLSelectElement !== 'undefined'
    ? Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')
    : undefined;
const nativeSelectedIndexDesc =
  typeof HTMLSelectElement !== 'undefined'
    ? Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex')
    : undefined;

function ensureGlobalLangListener() {
  if (globalLangBound || typeof window === 'undefined') return;
  globalLangBound = true;
  window.addEventListener('afterglow:langchange', () => {
    activeRecords.forEach((rec) => rec.handle.sync());
  });
}

function getDefaultSearchPlaceholder(opts: EnhancedRecord['opts']): string {
  if (opts.searchPlaceholderKey) {
    const key = opts.searchPlaceholderKey as TranslationKey;
    const translated = translate(key);
    if (translated !== key) return translated;
  }
  if (opts.searchPlaceholder) return opts.searchPlaceholder;
  const fallback = translate('common.selectSearchPlaceholder');
  return fallback !== 'common.selectSearchPlaceholder' ? fallback : 'Cari opsi...';
}

function getDefaultEmptyText(opts: EnhancedRecord['opts']): string {
  if (opts.emptyText) return opts.emptyText;
  const fallback = translate('common.selectEmpty');
  return fallback !== 'common.selectEmpty' ? fallback : 'Tidak ada opsi yang cocok.';
}

function getClearText(): string {
  const fallback = translate('common.selectClear');
  return fallback !== 'common.selectClear' ? fallback : 'Reset cari';
}

function getNoOptionsText(): string {
  const fallback = translate('common.selectNoOptions');
  return fallback !== 'common.selectNoOptions' ? fallback : 'Belum ada opsi tersedia';
}

function readOptionsFromData(select: HTMLSelectElement, overrides?: CustomSelectOptions): EnhancedRecord['opts'] {
  const rawVariant = overrides?.variant || select.dataset.csVariant || 'studio';
  const variant: CustomSelectVariant =
    rawVariant === 'catalog' || rawVariant === 'scanner' || rawVariant === 'scanner-overlay'
      ? rawVariant
      : 'studio';

  const rawSearch = overrides?.searchable || select.dataset.csSearchable || 'auto';
  const searchable: CustomSelectSearchMode =
    rawSearch === 'always' || rawSearch === 'never' ? rawSearch : 'auto';

  const mono = overrides?.mono ?? select.dataset.csMono === 'true';
  const minPopoverWidthRaw = overrides?.minPopoverWidth ?? Number(select.dataset.csMinPopoverWidth || 0);

  return {
    variant,
    searchable,
    mono,
    searchPlaceholder: overrides?.searchPlaceholder ?? select.dataset.csSearchPlaceholder,
    searchPlaceholderKey: overrides?.searchPlaceholderKey ?? select.dataset.csSearchPlaceholderKey,
    emptyText: overrides?.emptyText ?? select.dataset.csEmptyText,
    prefix: overrides?.prefix ?? select.dataset.csPrefix,
    prefixKey: overrides?.prefixKey ?? select.dataset.csPrefixKey,
    minPopoverWidth: minPopoverWidthRaw > 0 ? minPopoverWidthRaw : undefined,
  };
}

function extractItems(select: HTMLSelectElement): { items: InternalOptionItem[]; totalOptions: number } {
  const items: InternalOptionItem[] = [];
  let totalOptions = 0;

  for (const child of Array.from(select.children)) {
    if (child instanceof HTMLOptGroupElement) {
      if (child.hidden) continue;
      const groupLabel = child.label || '';
      const groupDisabled = child.disabled;
      const groupOptions: InternalOptionItem[] = [];
      for (const opt of Array.from(child.children)) {
        if (opt instanceof HTMLOptionElement && !opt.hidden) {
          groupOptions.push({
            kind: 'option',
            label: (opt.textContent || opt.label || '').trim(),
            value: opt.value,
            keywords: `${opt.dataset.keywords || ''} ${groupLabel}`.trim(),
            disabled: groupDisabled || opt.disabled,
            selected: opt.selected,
            index: opt.index,
          });
          totalOptions += 1;
        }
      }
      if (groupOptions.length > 0) {
        items.push({ kind: 'group', label: groupLabel });
        items.push(...groupOptions);
      }
    } else if (child instanceof HTMLOptionElement && !child.hidden) {
      items.push({
        kind: 'option',
        label: (child.textContent || child.label || '').trim(),
        value: child.value,
        keywords: (child.dataset.keywords || '').trim(),
        disabled: child.disabled,
        selected: child.selected,
        index: child.index,
      });
      totalOptions += 1;
    }
  }

  return { items, totalOptions };
}

function matchesQuery(item: InternalOptionItem, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const hay = `${item.label} ${item.value || ''} ${item.keywords || ''}`.toLowerCase();
  return tokens.every((tok) => hay.includes(tok));
}

function isTouchLikeDevice(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
}

export function enhanceSelect(
  select: HTMLSelectElement,
  overrides?: CustomSelectOptions
): CustomSelectHandle {
  ensureGlobalLangListener();

  const existing = registry.get(select);
  if (existing) {
    existing.handle.sync();
    return existing.handle;
  }

  const opts = readOptionsFromData(select, overrides);
  const uid = `ag-cs-${++idCounter}`;
  const listboxId = `${uid}-listbox`;

  // Create wrapper (keep existing parent wrapper if rendered by Select.astro)
  const existingWrap =
    select.parentElement?.classList.contains('ag-cs') &&
    select.parentElement.dataset.agCsOwner === 'astro'
      ? (select.parentElement as HTMLDivElement)
      : null;

  const wrapper = existingWrap ?? document.createElement('div');
  if (!existingWrap) {
    wrapper.className = 'ag-cs';
    // Mirror explicit width layout classes / inline width when enhancing bare <select>
    const wrapClasses = Array.from(select.classList).filter((cls) =>
      /^(?:(?:sm|md|lg|xl|2xl):)?(?:w-|min-w-|max-w-|flex-|shrink|grow|self-|col-span-)/.test(cls)
    );
    if (wrapClasses.length > 0) wrapper.classList.add(...wrapClasses);
    if (select.style.width) wrapper.style.width = select.style.width;
    if (select.style.minWidth) wrapper.style.minWidth = select.style.minWidth;
    if (select.style.maxWidth) wrapper.style.maxWidth = select.style.maxWidth;
    if (select.style.flex) wrapper.style.flex = select.style.flex;
    select.parentNode?.insertBefore(wrapper, select);
    wrapper.appendChild(select);
  }

  wrapper.dataset.agCsVariant = opts.variant;
  wrapper.classList.toggle('is-mono', opts.mono || select.classList.contains('studio-mono'));

  select.classList.add('ag-cs__native');
  select.dataset.csEnhanced = '1';
  select.setAttribute('aria-hidden', 'true');
  const prevTabIndex = select.getAttribute('tabindex');
  select.tabIndex = -1;

  // Build trigger button
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'ag-cs__trigger';
  trigger.id = `${uid}-trigger`;
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', listboxId);

  const labelWrap = document.createElement('span');
  labelWrap.className = 'ag-cs__label-wrap';

  let prefixEl: HTMLSpanElement | null = null;
  if (opts.prefix || opts.prefixKey) {
    prefixEl = document.createElement('span');
    prefixEl.className = 'ag-cs__prefix';
    if (opts.prefixKey) {
      prefixEl.setAttribute('data-i18n', opts.prefixKey);
      const tVal = translate(opts.prefixKey as TranslationKey);
      prefixEl.textContent = tVal !== opts.prefixKey ? tVal : opts.prefix || '';
    } else {
      prefixEl.textContent = opts.prefix || '';
    }
    labelWrap.appendChild(prefixEl);
  }

  const valueEl = document.createElement('span');
  valueEl.className = 'ag-cs__value';
  labelWrap.appendChild(valueEl);

  trigger.appendChild(labelWrap);
  trigger.insertAdjacentHTML('beforeend', CHEVRON_SVG);
  wrapper.appendChild(trigger);

  // Copy accessible label from <label for="..."> or aria-label
  function syncAriaLabel() {
    const explicitAria = select.getAttribute('aria-label');
    if (explicitAria) {
      trigger.setAttribute('aria-label', explicitAria);
      return;
    }
    if (select.id) {
      const lbl = document.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(select.id)}"]`);
      const text = lbl?.textContent?.replace(/\s*\*+\s*$/, '').trim();
      if (text) {
        trigger.setAttribute('aria-label', text);
        return;
      }
    }
    if (opts.prefix) {
      trigger.setAttribute('aria-label', opts.prefix.replace(/:$/, '').trim());
    }
  }

  // Sync hidden / disabled / label
  function syncVisibilityAndDisabled() {
    const isHidden = select.hidden || select.classList.contains('hidden');
    wrapper.dataset.agCsHidden = isHidden ? 'true' : 'false';
    trigger.disabled = select.disabled;
    if (select.disabled && isMenuOpen) closeMenu(false);
    if (isHidden && isMenuOpen) closeMenu(false);
  }

  function syncTriggerLabel() {
    const selectedOpt = select.selectedOptions?.[0] ?? select.options[select.selectedIndex] ?? null;
    if (!selectedOpt) {
      valueEl.textContent = getNoOptionsText();
      valueEl.classList.add('is-placeholder');
      return;
    }
    const label = (selectedOpt.textContent || selectedOpt.label || '').trim();
    valueEl.textContent = label || selectedOpt.value || '—';
    valueEl.classList.toggle('is-placeholder', selectedOpt.disabled && !selectedOpt.value);
    if (select.value !== '') {
      wrapper.classList.remove('is-invalid');
      trigger.removeAttribute('aria-invalid');
    }
    if (prefixEl && opts.prefixKey) {
      const tVal = translate(opts.prefixKey as TranslationKey);
      if (tVal !== opts.prefixKey) prefixEl.textContent = tVal;
    }
  }

  // Popover state
  let isMenuOpen = false;
  let popover: HTMLDivElement | null = null;
  let searchInput: HTMLInputElement | null = null;
  let clearBtn: HTMLButtonElement | null = null;
  let listEl: HTMLDivElement | null = null;
  let menuAbort: AbortController | null = null;
  let activeOptionIdx = -1;
  let renderedOptionButtons: HTMLButtonElement[] = [];

  function shouldShowSearch(totalOptions: number): boolean {
    if (opts.searchable === 'always') return true;
    if (opts.searchable === 'never') return false;
    return totalOptions >= AUTO_SEARCH_THRESHOLD;
  }

  function setActiveOption(nextIdx: number, scroll = true) {
    if (renderedOptionButtons.length === 0) {
      activeOptionIdx = -1;
      searchInput?.removeAttribute('aria-activedescendant');
      trigger.removeAttribute('aria-activedescendant');
      return;
    }
    const clamped = ((nextIdx % renderedOptionButtons.length) + renderedOptionButtons.length) % renderedOptionButtons.length;
    renderedOptionButtons.forEach((btn, idx) => btn.classList.toggle('is-active', idx === clamped));
    activeOptionIdx = clamped;
    const activeBtn = renderedOptionButtons[clamped];
    if (activeBtn) {
      if (scroll) activeBtn.scrollIntoView({ block: 'nearest' });
      const activeTarget = searchInput || trigger;
      activeTarget.setAttribute('aria-activedescendant', activeBtn.id);
    }
  }

  function selectOptionByNativeIndex(nativeIdx: number) {
    const opt = select.options[nativeIdx];
    if (!opt || opt.disabled) return;
    const prevValue = nativeValueDesc ? nativeValueDesc.get!.call(select) : select.value;
    if (nativeValueDesc) nativeValueDesc.set!.call(select, opt.value);
    else select.value = opt.value;
    if (nativeSelectedIndexDesc) nativeSelectedIndexDesc.set!.call(select, nativeIdx);
    syncTriggerLabel();
    wrapper.classList.remove('is-invalid');
    trigger.removeAttribute('aria-invalid');
    closeMenu(true);
    if (prevValue !== opt.value) {
      select.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      select.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function renderOptionList(query: string) {
    if (!listEl) return;
    const { items } = extractItems(select);
    const trimmed = query.trim().toLowerCase();
    const tokens = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
    if (clearBtn) clearBtn.hidden = trimmed.length === 0;

    listEl.innerHTML = '';
    renderedOptionButtons = [];
    activeOptionIdx = -1;

    // Filter groups cleanly (only display group header if at least one child matches)
    const frag = document.createDocumentFragment();
    let pendingGroup: string | null = null;
    let totalMatched = 0;

    for (const item of items) {
      if (item.kind === 'group') {
        pendingGroup = item.label;
        continue;
      }
      if (!matchesQuery(item, tokens)) continue;

      if (pendingGroup !== null) {
        const gEl = document.createElement('div');
        gEl.className = 'ag-cs-popover__group';
        gEl.textContent = pendingGroup;
        frag.appendChild(gEl);
        pendingGroup = null;
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ag-cs__option';
      btn.id = `${uid}-opt-${item.index}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', item.selected ? 'true' : 'false');
      if (item.disabled) btn.setAttribute('aria-disabled', 'true');

      const textSpan = document.createElement('span');
      textSpan.className = 'ag-cs__opt-label';
      textSpan.textContent = item.label || item.value || '—';
      btn.appendChild(textSpan);
      btn.insertAdjacentHTML('beforeend', CHECK_SVG);

      const nativeIdx = item.index ?? -1;
      btn.addEventListener('pointerenter', () => {
        if (item.disabled) return;
        const pos = renderedOptionButtons.indexOf(btn);
        if (pos >= 0) setActiveOption(pos, false);
      });
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (item.disabled || nativeIdx < 0) return;
        selectOptionByNativeIndex(nativeIdx);
      });

      frag.appendChild(btn);
      if (!item.disabled) renderedOptionButtons.push(btn);
      totalMatched += 1;
    }

    if (totalMatched === 0) {
      const empty = document.createElement('div');
      empty.className = 'ag-cs-popover__empty';
      const iconWrap = document.createElement('span');
      iconWrap.className = 'ag-cs-popover__empty-icon';
      iconWrap.setAttribute('aria-hidden', 'true');
      iconWrap.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${trimmed ? EMPTY_STATE_ICONS.searchOff : EMPTY_STATE_ICONS.inbox}</svg>`;
      empty.appendChild(iconWrap);
      const titleEl = document.createElement('strong');
      titleEl.className = 'ag-cs-popover__empty-title';
      const titleKey = trimmed ? 'common.selectEmptyTitle' : 'common.selectNoOptionsTitle';
      const titleFallback = translate(titleKey);
      titleEl.textContent =
        titleFallback !== titleKey ? titleFallback : trimmed ? 'Tidak Ditemukan' : 'Belum Ada Opsi';
      empty.appendChild(titleEl);
      const msg = document.createElement('span');
      msg.className = 'ag-cs-popover__empty-desc';
      msg.textContent = trimmed ? getDefaultEmptyText(opts) : getNoOptionsText();
      empty.appendChild(msg);
      if (trimmed && searchInput) {
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'ag-cs-popover__reset-btn';
        resetBtn.textContent = getClearText();
        resetBtn.addEventListener('click', (e) => {
          e.preventDefault();
          if (searchInput) {
            searchInput.value = '';
            renderOptionList('');
            searchInput.focus();
          }
        });
        empty.appendChild(resetBtn);
      }
      frag.appendChild(empty);
    }

    listEl.appendChild(frag);

    // Highlight selected option (or first enabled option when filtering)
    if (renderedOptionButtons.length > 0) {
      if (trimmed) {
        setActiveOption(0, false);
      } else {
        const selPos = renderedOptionButtons.findIndex((b) => b.getAttribute('aria-selected') === 'true');
        setActiveOption(selPos >= 0 ? selPos : 0, true);
      }
    }
  }

  function positionPopover() {
    if (!popover || !isMenuOpen) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 6;
    const margin = 8;

    const minW = Math.max(rect.width, opts.minPopoverWidth || (opts.variant === 'scanner-overlay' ? 170 : 180));
    const maxAllowedW = Math.max(140, vw - margin * 2);
    const desiredW = Math.min(Math.max(minW, rect.width), maxAllowedW);

    popover.style.width = `${Math.round(desiredW)}px`;

    let left = rect.left;
    if (left + desiredW > vw - margin) {
      left = Math.max(margin, vw - margin - desiredW);
    }
    if (left < margin) left = margin;
    popover.style.left = `${Math.round(left)}px`;

    const spaceBelow = vh - rect.bottom - gap - margin;
    const spaceAbove = rect.top - gap - margin;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const availH = Math.max(140, Math.min(340, openUp ? spaceAbove : spaceBelow));

    popover.dataset.placement = openUp ? 'top' : 'bottom';
    popover.style.maxHeight = `${Math.round(availH)}px`;

    if (openUp) {
      popover.style.top = 'auto';
      popover.style.bottom = `${Math.round(vh - rect.top + gap)}px`;
    } else {
      popover.style.bottom = 'auto';
      popover.style.top = `${Math.round(rect.bottom + gap)}px`;
    }
  }

  function openMenu() {
    if (isMenuOpen || select.disabled || wrapper.dataset.agCsHidden === 'true') return;
    if (openRecord && openRecord !== record) {
      openRecord.close(false);
    }

    isMenuOpen = true;
    openRecord = record;
    wrapper.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');

    const { totalOptions } = extractItems(select);
    const showSearch = shouldShowSearch(totalOptions);

    popover = document.createElement('div');
    popover.className = `ag-cs-popover${opts.mono || select.classList.contains('studio-mono') ? ' is-mono' : ''}`;
    popover.dataset.agCsVariant = opts.variant;
    popover.dataset.agCsPortal = '1';

    if (showSearch) {
      const searchWrap = document.createElement('div');
      searchWrap.className = 'ag-cs-popover__search-wrap';
      searchWrap.insertAdjacentHTML('beforeend', SEARCH_SVG);

      searchInput = document.createElement('input');
      searchInput.type = 'text';
      searchInput.className = 'ag-cs-popover__search';
      searchInput.autocomplete = 'off';
      searchInput.spellcheck = false;
      searchInput.placeholder = getDefaultSearchPlaceholder(opts);
      searchInput.setAttribute('aria-label', getDefaultSearchPlaceholder(opts));
      searchInput.setAttribute('aria-controls', listboxId);

      clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'ag-cs-popover__clear';
      clearBtn.setAttribute('aria-label', getClearText());
      clearBtn.textContent = '×';
      clearBtn.hidden = true;
      clearBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (searchInput) {
          searchInput.value = '';
          renderOptionList('');
          searchInput.focus();
        }
      });

      searchWrap.appendChild(searchInput);
      searchWrap.appendChild(clearBtn);
      popover.appendChild(searchWrap);
    } else {
      searchInput = null;
      clearBtn = null;
    }

    listEl = document.createElement('div');
    listEl.className = 'ag-cs-popover__list';
    listEl.id = listboxId;
    listEl.setAttribute('role', 'listbox');
    listEl.setAttribute('aria-label', trigger.getAttribute('aria-label') || 'Options');
    popover.appendChild(listEl);

    // Mount inside nearest <dialog> so top-layer dialogs never hide the popover behind backdrop
    const portalHost = select.closest('dialog') || document.body;
    portalHost.appendChild(popover);

    renderOptionList('');
    positionPopover();
    requestAnimationFrame(() => popover?.classList.add('is-visible'));

    // Global & keyboard listeners scoped to this open session
    menuAbort = new AbortController();
    const { signal } = menuAbort;

    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (wrapper.contains(target) || popover?.contains(target)) return;
      closeMenu(false);
    };
    const handleKeydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
        return;
      }
      if (e.key === 'Tab') {
        closeMenu(false);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveOption(activeOptionIdx + 1, true);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveOption(activeOptionIdx - 1, true);
        return;
      }
      if (e.key === 'Home' && (!searchInput || document.activeElement !== searchInput)) {
        e.preventDefault();
        setActiveOption(0, true);
        return;
      }
      if (e.key === 'End' && (!searchInput || document.activeElement !== searchInput)) {
        e.preventDefault();
        setActiveOption(renderedOptionButtons.length - 1, true);
        return;
      }
      if (e.key === 'Enter') {
        if (activeOptionIdx >= 0 && renderedOptionButtons[activeOptionIdx]) {
          e.preventDefault();
          renderedOptionButtons[activeOptionIdx].click();
        }
      }
    };
    const handleScrollOrResize = (e: Event) => {
      if (popover && e.target instanceof Node && popover.contains(e.target)) return;
      positionPopover();
    };

    // Delay outside listener by one frame to avoid capturing the opening click
    window.setTimeout(() => {
      if (!isMenuOpen) return;
      document.addEventListener('pointerdown', handleOutsideClick, { capture: true, signal });
    }, 0);
    document.addEventListener('keydown', handleKeydown, { signal });
    window.addEventListener('resize', handleScrollOrResize, { passive: true, signal });
    window.addEventListener('scroll', handleScrollOrResize, { capture: true, passive: true, signal });

    if (searchInput) {
      searchInput.addEventListener(
        'input',
        () => {
          renderOptionList(searchInput?.value || '');
        },
        { signal }
      );
      if (!isTouchLikeDevice() || opts.searchable === 'always' || totalOptions > AUTO_SEARCH_THRESHOLD) {
        searchInput.focus({ preventScroll: true });
      }
    }
  }

  function closeMenu(returnFocus = false) {
    if (!isMenuOpen) return;
    isMenuOpen = false;
    if (openRecord === record) openRecord = null;
    menuAbort?.abort();
    menuAbort = null;

    wrapper.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');

    if (popover) {
      popover.remove();
      popover = null;
    }
    searchInput = null;
    clearBtn = null;
    listEl = null;
    renderedOptionButtons = [];
    activeOptionIdx = -1;

    if (returnFocus && !select.disabled) {
      trigger.focus({ preventScroll: true });
    }
  }

  // Coalesced sync for MutationObserver & property setter hooks
  let syncQueued = false;
  function queueSync() {
    if (syncQueued) return;
    syncQueued = true;
    queueMicrotask(() => {
      syncQueued = false;
      syncVisibilityAndDisabled();
      syncAriaLabel();
      syncTriggerLabel();
      if (isMenuOpen && searchInput) {
        searchInput.placeholder = getDefaultSearchPlaceholder(opts);
        renderOptionList(searchInput.value);
        positionPopover();
      } else if (isMenuOpen) {
        renderOptionList('');
        positionPopover();
      }
    });
  }

  // Event bindings on wrapper / trigger / native select
  const localAbort = new AbortController();
  const { signal: localSignal } = localAbort;

  trigger.addEventListener(
    'click',
    (e) => {
      e.preventDefault();
      if (isMenuOpen) closeMenu(false);
      else openMenu();
    },
    { signal: localSignal }
  );

  trigger.addEventListener(
    'keydown',
    (e) => {
      if (isMenuOpen) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        openMenu();
      }
    },
    { signal: localSignal }
  );

  select.addEventListener('change', () => queueSync(), { signal: localSignal });
  select.addEventListener('focus', () => trigger.focus({ preventScroll: true }), { signal: localSignal });
  select.addEventListener(
    'invalid',
    (e) => {
      e.preventDefault();
      wrapper.classList.add('is-invalid');
      trigger.setAttribute('aria-invalid', 'true');
      trigger.scrollIntoView({ behavior: 'smooth', block: 'center' });
      trigger.focus({ preventScroll: true });
      openMenu();
    },
    { signal: localSignal }
  );

  // Sync programmatic select.value / select.selectedIndex updates
  if (nativeValueDesc?.get && nativeValueDesc?.set) {
    Object.defineProperty(select, 'value', {
      configurable: true,
      get() {
        return nativeValueDesc.get!.call(this);
      },
      set(val: string) {
        nativeValueDesc.set!.call(this, val);
        queueSync();
      },
    });
  }
  if (nativeSelectedIndexDesc?.get && nativeSelectedIndexDesc?.set) {
    Object.defineProperty(select, 'selectedIndex', {
      configurable: true,
      get() {
        return nativeSelectedIndexDesc.get!.call(this);
      },
      set(idx: number) {
        nativeSelectedIndexDesc.set!.call(this, idx);
        queueSync();
      },
    });
  }

  // Observe dynamic option replacement (innerHTML), i18n text updates, hidden/disabled changes
  const observer = new MutationObserver(() => queueSync());
  observer.observe(select, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['disabled', 'hidden', 'class', 'selected', 'aria-label'],
  });

  function destroy() {
    closeMenu(false);
    observer.disconnect();
    localAbort.abort();
    Reflect.deleteProperty(select, 'value');
    Reflect.deleteProperty(select, 'selectedIndex');
    delete select.dataset.csEnhanced;
    select.classList.remove('ag-cs__native');
    select.removeAttribute('aria-hidden');
    if (prevTabIndex === null) select.removeAttribute('tabindex');
    else select.setAttribute('tabindex', prevTabIndex);
    trigger.remove();
    if (!existingWrap) {
      wrapper.parentNode?.insertBefore(select, wrapper);
      wrapper.remove();
    }
    registry.delete(select);
    activeRecords.delete(record);
  }

  const handle: CustomSelectHandle = {
    sync: () => {
      syncVisibilityAndDisabled();
      syncAriaLabel();
      syncTriggerLabel();
      if (isMenuOpen) {
        renderOptionList(searchInput?.value || '');
        positionPopover();
      }
    },
    open: openMenu,
    close: closeMenu,
    destroy,
  };

  const record: EnhancedRecord = {
    select,
    wrapper,
    trigger,
    prefixEl,
    valueEl,
    handle,
    opts,
    destroy,
    isOpen: () => isMenuOpen,
    close: closeMenu,
  };

  registry.set(select, record);
  activeRecords.add(record);

  // Initial paint
  syncVisibilityAndDisabled();
  syncAriaLabel();
  syncTriggerLabel();

  return handle;
}

export function syncCustomSelect(target: HTMLSelectElement | string | null | undefined): void {
  const el =
    typeof target === 'string'
      ? (document.getElementById(target) as HTMLSelectElement | null)
      : target ?? null;
  if (!el) return;
  registry.get(el)?.handle.sync();
}

export function mountCustomSelects(root: ParentNode = document): () => void {
  const handles: CustomSelectHandle[] = [];
  root.querySelectorAll<HTMLSelectElement>('select[data-custom-select]').forEach((sel) => {
    if (sel.dataset.csEnhanced === '1') {
      registry.get(sel)?.handle.sync();
      return;
    }
    handles.push(enhanceSelect(sel));
  });
  return () => {
    handles.forEach((h) => h.destroy());
  };
}

export function destroyCustomSelects(): void {
  Array.from(activeRecords).forEach((rec) => rec.destroy());
  document.querySelectorAll('[data-ag-cs-portal="1"]').forEach((el) => el.remove());
  openRecord = null;
}
