import { escapeHtml } from './formatters';
import { enhanceSelect } from './customSelect';
import { translate } from '../scripts/i18n';

type QrFactory = typeof import('qrcode-generator');
let cachedQrFactory: QrFactory | null = null;

async function getQrFactory(): Promise<QrFactory> {
  if (!cachedQrFactory) {
    const mod = await import('qrcode-generator');
    cachedQrFactory = ((mod as unknown as { default?: QrFactory }).default || mod) as QrFactory;
  }
  return cachedQrFactory;
}

export type ToastVariant = 'ok' | 'err' | 'info' | 'warn';

export function showStudioToast(message: string, variant: ToastVariant = 'info', durationMs = 4000): void {
  const host = document.getElementById('studio-toast-host');
  if (!host) return;

  const toast = document.createElement('div');
  toast.className = `studio-toast studio-toast--${variant}`;
  toast.setAttribute('role', variant === 'err' ? 'alert' : 'status');
  toast.innerHTML = `
    <span class="studio-toast__dot" aria-hidden="true"></span>
    <span class="studio-toast__msg">${escapeHtml(message)}</span>
    <button type="button" class="studio-toast__close" aria-label="${escapeHtml(translate('organizerPage.dialogClose'))}">×</button>
  `;

  const remove = () => {
    toast.classList.add('is-leaving');
    window.setTimeout(() => toast.remove(), 180);
  };
  toast.querySelector('.studio-toast__close')?.addEventListener('click', remove);
  host.appendChild(toast);

  // Keep toast stack compact
  while (host.children.length > 4) {
    host.firstElementChild?.remove();
  }
  window.setTimeout(remove, durationMs);
}

export async function copyToClipboard(
  text: string,
  successMsg?: string,
  errorMsg?: string
): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    showStudioToast(successMsg || translate('organizerPage.copiedToast'), 'ok', 2800);
    return true;
  } catch {
    showStudioToast(errorMsg || translate('organizerPage.copyFailedToast'), 'warn', 3500);
    return false;
  }
}

export async function generateQrDataUrl(payload: string, cellSize = 5, margin = 2): Promise<string> {
  const qrcode = await getQrFactory();
  const qr = qrcode(0, 'M');
  qr.addData(payload);
  qr.make();
  return qr.createDataURL(cellSize, margin);
}

export async function downloadQrPng(payload: string, filename: string): Promise<void> {
  const qrcode = await getQrFactory();
  const qr = qrcode(0, 'M');
  qr.addData(payload);
  qr.make();
  const dataUrl = qr.createDataURL(10, 4);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function getDialogEl(): HTMLDialogElement | null {
  return document.getElementById('studio-confirm-dialog') as HTMLDialogElement | null;
}

export interface ConfirmDialogOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

export function confirmStudioDialog(opts: ConfirmDialogOptions): Promise<boolean> {
  const dlg = getDialogEl();
  if (!dlg) return Promise.resolve(false);

  const confirmText = opts.confirmLabel || translate('organizerPage.dialogConfirm');
  const cancelText = opts.cancelLabel || translate('organizerPage.dialogCancel');

  dlg.innerHTML = `
    <form method="dialog" class="studio-dialog__form">
      <div class="studio-dialog__body">
        <h3 class="studio-dialog__title">${escapeHtml(opts.title)}</h3>
        <p class="studio-dialog__desc">${escapeHtml(opts.description)}</p>
      </div>
      <div class="studio-dialog__actions">
        <button type="submit" value="cancel" class="studio-btn studio-btn-secondary">${escapeHtml(cancelText)}</button>
        <button type="submit" value="confirm" class="studio-btn ${opts.destructive ? 'studio-btn-danger-solid' : 'studio-btn-primary'}">${escapeHtml(confirmText)}</button>
      </div>
    </form>
  `;

  return new Promise((resolve) => {
    const onClose = () => {
      dlg.removeEventListener('close', onClose);
      resolve(dlg.returnValue === 'confirm');
    };
    dlg.addEventListener('close', onClose);
    dlg.showModal();
  });
}

export interface CancelConcertDialogOptions {
  title: string;
  description: string;
  reasonLabel: string;
  reasonPlaceholder: string;
  checkLabel: string;
  confirmLabel: string;
  cancelLabel: string;
}

export function promptCancelConcertDialog(opts: CancelConcertDialogOptions): Promise<string | null> {
  const dlg = getDialogEl();
  if (!dlg) return Promise.resolve(null);

  dlg.innerHTML = `
    <form method="dialog" class="studio-dialog__form">
      <div class="studio-dialog__body">
        <h3 class="studio-dialog__title">${escapeHtml(opts.title)}</h3>
        <p class="studio-dialog__desc">${escapeHtml(opts.description)}</p>
        <div class="studio-field" style="margin-top:12px;">
          <label for="studio-dlg-reason">${escapeHtml(opts.reasonLabel)}</label>
          <textarea id="studio-dlg-reason" rows="3" minlength="5" required placeholder="${escapeHtml(opts.reasonPlaceholder)}" class="studio-input"></textarea>
        </div>
        <label class="studio-dialog__check">
          <input type="checkbox" id="studio-dlg-check" />
          <span>${escapeHtml(opts.checkLabel)}</span>
        </label>
        <p id="studio-dlg-err" class="studio-field-error" hidden></p>
      </div>
      <div class="studio-dialog__actions">
        <button type="button" data-dlg-cancel class="studio-btn studio-btn-secondary">${escapeHtml(opts.cancelLabel)}</button>
        <button type="submit" value="confirm" id="studio-dlg-confirm" disabled class="studio-btn studio-btn-danger-solid">${escapeHtml(opts.confirmLabel)}</button>
      </div>
    </form>
  `;

  const reasonEl = dlg.querySelector<HTMLTextAreaElement>('#studio-dlg-reason')!;
  const checkEl = dlg.querySelector<HTMLInputElement>('#studio-dlg-check')!;
  const confirmBtn = dlg.querySelector<HTMLButtonElement>('#studio-dlg-confirm')!;
  const cancelBtn = dlg.querySelector<HTMLButtonElement>('[data-dlg-cancel]')!;
  const errEl = dlg.querySelector<HTMLElement>('#studio-dlg-err')!;

  const syncReady = () => {
    const valid = reasonEl.value.trim().length >= 5 && checkEl.checked;
    confirmBtn.disabled = !valid;
    errEl.hidden = true;
  };
  reasonEl.addEventListener('input', syncReady);
  checkEl.addEventListener('change', syncReady);
  cancelBtn.addEventListener('click', () => dlg.close('cancel'));

  return new Promise((resolve) => {
    const onClose = () => {
      dlg.removeEventListener('close', onClose);
      const val = reasonEl.value.trim();
      resolve(dlg.returnValue === 'confirm' && val.length >= 5 ? val : null);
    };
    dlg.addEventListener('close', onClose);
    dlg.showModal();
    reasonEl.focus();
  });
}

export function pickEventForExportDialog(opts: {
  title: string;
  description: string;
  events: Array<{ id: number; name: string }>;
  confirmLabel: string;
  cancelLabel: string;
}): Promise<number | null> {
  const dlg = getDialogEl();
  if (!dlg || opts.events.length === 0) return Promise.resolve(null);

  dlg.innerHTML = `
    <form method="dialog" class="studio-dialog__form">
      <div class="studio-dialog__body">
        <h3 class="studio-dialog__title">${escapeHtml(opts.title)}</h3>
        <p class="studio-dialog__desc">${escapeHtml(opts.description)}</p>
        <div class="studio-field" style="margin-top:12px;">
          <label for="studio-dlg-ev-pick">Konser</label>
          <select id="studio-dlg-ev-pick" class="studio-select">
            ${opts.events.map((ev) => `<option value="${ev.id}">#${ev.id} — ${escapeHtml(ev.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="studio-dialog__actions">
        <button type="submit" value="cancel" class="studio-btn studio-btn-secondary">${escapeHtml(opts.cancelLabel)}</button>
        <button type="submit" value="confirm" class="studio-btn studio-btn-primary">${escapeHtml(opts.confirmLabel)}</button>
      </div>
    </form>
  `;

  const sel = dlg.querySelector<HTMLSelectElement>('#studio-dlg-ev-pick')!;
  const csHandle = enhanceSelect(sel, { variant: 'studio', searchable: 'always' });
  return new Promise((resolve) => {
    const onClose = () => {
      dlg.removeEventListener('close', onClose);
      const id = Number(sel.value || 0);
      csHandle.destroy();
      resolve(dlg.returnValue === 'confirm' && id > 0 ? id : null);
    };
    dlg.addEventListener('close', onClose);
    dlg.showModal();
  });
}
