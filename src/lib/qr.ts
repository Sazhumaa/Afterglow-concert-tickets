/**
 * Lightweight QR Code SVG Generator & Native Camera Scanner Utility
 * Uses qrcode-generator (~19KB) + native browser BarcodeDetector API.
 */
import qrcode from 'qrcode-generator';

/**
 * Generate crisp scannable SVG markup for a ticket QR payload (e.g. "TKT-XXX|SECRET")
 */
export function generateQrSvg(payload: string, cellSize = 6, margin = 2): string {
  const safePayload = (payload || '').trim() || 'INVALID-QR';
  const qr = qrcode(0, 'M');
  qr.addData(safePayload);
  qr.make();
  return qr.createSvgTag({ cellSize, margin, scalable: true });
}

/**
 * Check whether browser supports native zero-bloat BarcodeDetector for QR codes
 */
export async function isNativeQrDetectorSupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !('BarcodeDetector' in window)) return false;
  try {
    const Detector = (window as any).BarcodeDetector;
    if (typeof Detector.getSupportedFormats === 'function') {
      const formats: string[] = await Detector.getSupportedFormats();
      return formats.includes('qr_code');
    }
    return true;
  } catch {
    return false;
  }
}

type JsQrOptions = {
  inversionAttempts?: 'dontInvert' | 'onlyInvert' | 'attemptBoth' | 'invertFirst';
};

type JsQrFn = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options?: JsQrOptions
) => { data?: string } | null;

let cachedJsQr: JsQrFn | null = null;

export interface ParsedQrPayload {
  code: string;
  secret?: string;
  totpToken?: string;
  format: 'totp' | 'legacy_pipe' | 'plain';
}

/**
 * Parse scanned payload supporting:
 * 1) AFTERGLOW:<ticket_code>:<12-char TOTP>
 * 2) <ticket_code>|<raw_secret>
 * 3) <ticket_code>
 */
export function parseQrPayload(raw: string): ParsedQrPayload {
  const trimmed = (raw || '').trim();
  if (trimmed.toUpperCase().startsWith('AFTERGLOW:')) {
    const parts = trimmed.split(':');
    const code = (parts[1] || '').trim();
    const token = (parts[2] || '').trim();
    return {
      code,
      totpToken: token || undefined,
      format: 'totp',
    };
  }
  if (trimmed.includes('|')) {
    const [codePart, secretPart] = trimmed.split('|');
    return {
      code: (codePart || '').trim(),
      secret: (secretPart || '').trim() || undefined,
      format: 'legacy_pipe',
    };
  }
  return { code: trimmed, format: 'plain' };
}

/**
 * Compute HMAC-SHA256 30s TOTP token natively using Web Crypto API (Zero dependency).
 */
export async function computeWebCryptoTotp(
  ticketCode: string,
  qrSecret: string,
  windowIndex: number = Math.floor(Date.now() / 30000)
): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(qrSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${ticketCode.trim()}:${windowIndex}`));
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return hex.slice(0, 12);
}

export async function verifyWebCryptoTotpOrSecret(
  ticketCode: string,
  expectedSecret: string,
  submittedCredential: string,
  nowMs: number = Date.now()
): Promise<boolean> {
  const clean = (submittedCredential || '').trim();
  if (!clean || !expectedSecret) return false;
  if (clean === expectedSecret) return true;
  const upper = clean.toUpperCase();
  const win = Math.floor(nowMs / 30000);
  for (const offset of [0, -1, 1]) {
    const expectedToken = await computeWebCryptoTotp(ticketCode, expectedSecret, win + offset);
    if (upper === expectedToken) return true;
  }
  return false;
}

/**
 * Lazy-load lightweight Canvas 2D QR decoder fallback (~45KB) when BarcodeDetector is unavailable
 */
export async function getJsQrDecoder(): Promise<JsQrFn> {
  if (!cachedJsQr) {
    const mod = await import('jsqr');
    cachedJsQr = mod.default as unknown as JsQrFn;
  }
  return cachedJsQr!;
}

/**
 * Decode a QR frame via jsQR using bounded resolution + dual-polarity inversion
 * so both dark-on-light and light-on-dark glowing phone screens decode reliably.
 */
export function decodeQrFromCanvas(
  source: HTMLVideoElement | ImageBitmap,
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  jsQR: JsQrFn,
  maxDimension = 640
): string {
  const srcWidth = 'videoWidth' in source ? source.videoWidth : source.width;
  const srcHeight = 'videoHeight' in source ? source.videoHeight : source.height;
  if (!srcWidth || !srcHeight) return '';

  const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  if (canvas.width !== targetWidth) canvas.width = targetWidth;
  if (canvas.height !== targetHeight) canvas.height = targetHeight;

  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
  const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
  const decoded = jsQR(imgData.data, targetWidth, targetHeight, {
    inversionAttempts: 'attemptBoth',
  });
  return decoded?.data ? String(decoded.data).trim() : '';
}
