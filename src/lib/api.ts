/**
 * AFTERGLOW Central API Client
 * Built-in JWT interceptor, auto-refresh token, standardized error envelope.
 */

import { localizeApiError, translate } from '../scripts/i18n';

export const API_BASE_URL = (import.meta.env.PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '');
const INTERNAL_API_URL = (
  import.meta.env.INTERNAL_API_URL ||
  (typeof process !== 'undefined' ? process.env?.INTERNAL_API_URL : '') ||
  API_BASE_URL
).replace(/\/$/, '');

function getFetchBaseUrl(): string {
  return typeof window === 'undefined' ? INTERNAL_API_URL : API_BASE_URL;
}

export function resolveAssetUrl(
  path?: string | null,
  fallback = 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80'
): string {
  if (!path || !String(path).trim()) return fallback;
  const trimmed = String(path).trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  return `${API_BASE_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public errorCode: string,
    message: string,
    public details?: any,
    public requestId?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data: T;
  session?: string;
  tokens?: {
    access_token: string;
    refresh_token: string;
  };
  error_code?: string;
  request_id?: string;
  details?: any;
}

export interface RequestOptions extends RequestInit {
  token?: string;
  idempotencyKey?: string;
  skipAuthRefresh?: boolean;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 15000;

function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  if (refreshPromise) return refreshPromise;

  const refreshToken = localStorage.getItem('afterglow_refresh_token');
  if (!refreshToken) {
    clearAuthTokens();
    return null;
  }

  refreshPromise = (async () => {
    try {
      const refreshRes = await fetchWithTimeout(`${getFetchBaseUrl()}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Request-Id': generateRequestId() },
        body: JSON.stringify({ refresh_token: refreshToken }),
      }, DEFAULT_TIMEOUT_MS);

      const refreshJson: ApiResponse = await refreshRes.json().catch(() => ({ success: false } as any));

      if (refreshRes.ok && refreshJson.success && refreshJson.data?.access_token) {
        localStorage.setItem('afterglow_access_token', refreshJson.data.access_token);
        if (refreshJson.data.refresh_token) {
          localStorage.setItem('afterglow_refresh_token', refreshJson.data.refresh_token);
        }
        return refreshJson.data.access_token as string;
      }

      clearAuthTokens();
      return null;
    } catch {
      clearAuthTokens();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Low-level HTTP requester with automatic token refresh on 401
 */
export async function request<T = any>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { token, idempotencyKey, skipAuthRefresh = false, timeoutMs = DEFAULT_TIMEOUT_MS, ...fetchOpts } = options;

  const url = endpoint.startsWith('http')
    ? endpoint
    : `${getFetchBaseUrl()}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  const headers = new Headers(fetchOpts.headers || {});
  const requestId = headers.get('X-Request-Id') || generateRequestId();
  headers.set('X-Request-Id', requestId);

  // Set default Content-Type if body is not FormData
  if (!(fetchOpts.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  // Inject Authorization Token
  const activeToken = token || (typeof window !== 'undefined' ? localStorage.getItem('afterglow_access_token') : null);
  if (activeToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${activeToken}`);
  }

  // Inject Idempotency-Key if provided
  if (idempotencyKey) {
    headers.set('Idempotency-Key', idempotencyKey);
  }

  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let response: Response;
  try {
    response = await fetchWithTimeout(
      url,
      {
        ...fetchOpts,
        headers,
      },
      timeoutMs
    );
  } catch (err: any) {
    const isTimeout = err?.name === 'AbortError';
    if (typeof window !== 'undefined') {
      console.warn(`[API ${isTimeout ? 'TIMEOUT' : 'NETWORK_ERR'}] [req:${requestId.slice(0, 8)}] ${fetchOpts.method || 'GET'} ${endpoint}`, err?.message);
    }
    if (isTimeout) {
      throw new ApiError(
        408,
        'REQUEST_TIMEOUT',
        `Permintaan ke server melebihi batas waktu (${Math.round(timeoutMs / 1000)} detik). Silakan coba muat ulang.`,
        err?.message,
        requestId
      );
    }
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      translate('common.networkError'),
      err?.message,
      requestId
    );
  }

  // Handle Token Expiry & Automatic Refresh (Status 401) with single-flight lock
  if (response.status === 401 && !skipAuthRefresh && typeof window !== 'undefined') {
    const latestToken = localStorage.getItem('afterglow_access_token');
    const nextToken =
      latestToken && activeToken && latestToken !== activeToken
        ? latestToken
        : await refreshAccessTokenSingleFlight();

    if (nextToken) {
      headers.set('Authorization', `Bearer ${nextToken}`);
      const retryRes = await fetchWithTimeout(url, { ...fetchOpts, headers }, timeoutMs);
      return parseResponse<T>(retryRes, endpoint, requestId, startedAt);
    }
  }

  return parseResponse<T>(response, endpoint, requestId, startedAt);
}

async function parseResponse<T>(
  response: Response,
  endpoint = '',
  fallbackRequestId = '',
  startedAt?: number
): Promise<T> {
  const serverRequestId = response.headers.get('X-Request-Id') || fallbackRequestId;
  const elapsedMs =
    startedAt !== undefined && typeof performance !== 'undefined'
      ? Math.round(performance.now() - startedAt)
      : undefined;

  const json: ApiResponse<T> = await response.json().catch(() => ({
    success: false,
    error_code: 'INVALID_JSON_RESPONSE',
    message: `${translate('common.invalidResponse')} (${response.status} ${response.statusText})`,
  } as any));

  if (!response.ok || json.success === false) {
    const message = localizeApiError(json.message, 'common.errorGeneric');
    const errorCode = json.error_code || `HTTP_${response.status}`;
    const finalReqId = json.request_id || serverRequestId;
    if (typeof window !== 'undefined') {
      console.warn(
        `[API ${response.status}] [req:${String(finalReqId).slice(0, 8)}] ${endpoint} (${elapsedMs ?? '?'}ms) -> ${errorCode}: ${message}`
      );
    }
    throw new ApiError(response.status, errorCode, message, json.details, finalReqId);
  }

  if (typeof window !== 'undefined' && elapsedMs !== undefined && elapsedMs >= 1500) {
    console.warn(
      `[API SLOW] [req:${String(serverRequestId).slice(0, 8)}] ${endpoint} took ${elapsedMs}ms (server: ${response.headers.get('X-Response-Time') || 'n/a'})`
    );
  }

  return (json.data !== undefined ? json.data : (json as any)) as T;
}

function clearAuthTokens() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('afterglow_access_token');
  localStorage.removeItem('afterglow_refresh_token');
  localStorage.removeItem('afterglow_user');
  window.dispatchEvent(new CustomEvent('afterglow-auth-changed', { detail: { user: null } }));
}

/**
 * Convenient REST API methods
 */
export const api = {
  get: <T = any>(endpoint: string, options?: RequestOptions) =>
    request<T>(endpoint, { method: 'GET', ...options }),

  post: <T = any>(endpoint: string, body?: any, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
      ...options,
    }),

  patch: <T = any>(endpoint: string, body?: any, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: 'PATCH',
      body: body instanceof FormData ? body : JSON.stringify(body),
      ...options,
    }),

  put: <T = any>(endpoint: string, body?: any, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: 'PUT',
      body: body instanceof FormData ? body : JSON.stringify(body),
      ...options,
    }),

  delete: <T = any>(endpoint: string, options?: RequestOptions) =>
    request<T>(endpoint, { method: 'DELETE', ...options }),

  upload: <T = any>(endpoint: string, formData: FormData, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: 'POST',
      body: formData,
      ...options,
    }),

  /**
   * Download authenticated binary/CSV file with auto-refresh token fallback
   */
  downloadBlob: async (endpoint: string, fallbackFilename = 'export.csv'): Promise<void> => {
    const url = endpoint.startsWith('http')
      ? endpoint
      : `${getFetchBaseUrl()}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
    const execute = (tokenOverride?: string | null) => {
      const headers = new Headers();
      const token = tokenOverride || (typeof window !== 'undefined' ? localStorage.getItem('afterglow_access_token') : null);
      if (token) headers.set('Authorization', `Bearer ${token}`);
      return fetch(url, { method: 'GET', headers });
    };

    const initialToken = typeof window !== 'undefined' ? localStorage.getItem('afterglow_access_token') : null;
    let res = await execute(initialToken);
    if (res.status === 401 && typeof window !== 'undefined') {
      const latestToken = localStorage.getItem('afterglow_access_token');
      const nextToken =
        latestToken && initialToken && latestToken !== initialToken
          ? latestToken
          : await refreshAccessTokenSingleFlight();
      if (nextToken) {
        res = await execute(nextToken);
      }
    }

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new ApiError(res.status, errJson.error_code || `HTTP_${res.status}`, localizeApiError(errJson.message, 'common.downloadFailed'));
    }

    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] || fallbackFilename;

    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
  },
};
