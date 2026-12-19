// Central HTTP API Client for YellaRide Web Dashboard (Admin, Operations, Support)
// Connects to Java Spring Boot (STS) Backend when VITE_API_BASE_URL is set in .env.
// Automatically stays in safe Demo Mode when VITE_API_BASE_URL is empty.

const RAW_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const FORCE_MOCK = String(import.meta.env.VITE_USE_MOCK || '').toLowerCase() === 'true';

export const API_BASE_URL = RAW_BASE_URL;
export const TOKEN_KEY = 'yellaride_access_token';
export const SESSION_KEY = 'yellaride_user';

export function isLiveApiEnabled() {
  return Boolean(API_BASE_URL) && !FORCE_MOCK;
}

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token, persist = true) {
  try {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    if (!token) return;
    (persist ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function clearAuthToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export function buildQuery(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'All') {
      query.set(key, String(val));
    }
  });
  const str = query.toString();
  return str ? `?${str}` : '';
}

export async function apiRequest(path, options = {}) {
  if (!isLiveApiEnabled()) {
    throw new Error('LIVE_API_DISABLED');
  }

  const {
    method = 'GET',
    body,
    headers = {},
    timeoutMs = 15000,
    isFormData = false
  } = options;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const token = getAuthToken();
  const finalHeaders = {
    Accept: 'application/json',
    ...(!isFormData && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers
  };

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: finalHeaders,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? body
            : JSON.stringify(body),
      signal: controller.signal
    });

    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : await response.text().catch(() => '');

    if (!response.ok) {
      if (response.status === 401) {
        clearAuthToken();
        window.dispatchEvent(new CustomEvent('yellaride:unauthorized'));
      }
      const message =
        (payload && typeof payload === 'object' && (payload.message || payload.error)) ||
        `Request failed (${response.status})`;
      const err = new Error(message);
      err.status = response.status;
      err.payload = payload;
      throw err;
    }

    // Support both raw responses and standard Java wrapper { data: ..., success: true }
    if (payload && typeof payload === 'object' && 'data' in payload && 'success' in payload) {
      return payload.data;
    }
    return payload;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Server request timed out. Please check your connection.', { cause: err });
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Helper for gradual page-by-page migration:
 * Calls the Java Spring Boot API when VITE_API_BASE_URL is configured,
 * and seamlessly falls back to local demo data when in demo mode.
 */
export async function withDemoFallback(apiCall, demoFallback) {
  if (!isLiveApiEnabled()) {
    return typeof demoFallback === 'function' ? demoFallback() : demoFallback;
  }
  return apiCall();
}
