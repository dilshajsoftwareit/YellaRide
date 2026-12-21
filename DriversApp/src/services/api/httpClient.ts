import { AuthTokens } from '../../types';
import { secureStorage } from '../storage/secureStorage';

const TOKEN_STORAGE_KEY = 'yellaride_auth_tokens';

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  timeoutMs?: number;
  retries?: number;
  skipAuth?: boolean;
}

export class HttpClient {
  private baseUrl: string;
  private refreshPromise: Promise<AuthTokens | null> | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  async getStoredTokens(): Promise<AuthTokens | null> {
    const raw = await secureStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthTokens;
    } catch {
      return null;
    }
  }

  async saveTokens(tokens: AuthTokens): Promise<void> {
    await secureStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
  }

  async clearTokens(): Promise<void> {
    await secureStorage.deleteItem(TOKEN_STORAGE_KEY);
  }

  private async refreshAccessToken(): Promise<AuthTokens | null> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    const refresh = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const current = await this.getStoredTokens();
        if (!current?.refreshToken) return null;
        const res = await fetch(`${this.baseUrl}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: current.refreshToken }),
          signal: controller.signal,
        });
        // Logout or another login may have happened during the refresh.
        if ((await this.getStoredTokens())?.refreshToken !== current.refreshToken) return null;
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) await this.clearTokens();
          return null;
        }
        const nextTokens = (await res.json()) as AuthTokens;
        if (!nextTokens.accessToken || !nextTokens.refreshToken) return null;
        if ((await this.getStoredTokens())?.refreshToken !== current.refreshToken) return null;
        await this.saveTokens(nextTokens);
        return nextTokens;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    })();
    this.refreshPromise = refresh;
    void refresh.finally(() => {
      if (this.refreshPromise === refresh) this.refreshPromise = null;
    });

    return this.refreshPromise;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const {
      timeoutMs = 12000,
      retries,
      skipAuth = false,
      body,
      headers: customHeaders,
      ...rest
    } = options;

    let lastError: unknown;
    const method = (rest.method ?? 'GET').toUpperCase();
    // A timed-out write may already have been committed; do not replay it by default.
    const maxRetries = retries ?? (method === 'GET' || method === 'HEAD' ? 2 : 0);
    let refreshedOnce = false;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const tokens = skipAuth ? null : await this.getStoredTokens();
        const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
        const headers: Record<string, string> = {
          ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
          ...(tokens?.accessToken ? { Authorization: `Bearer ${tokens.accessToken}` } : {}),
          ...(customHeaders as Record<string, string> | undefined),
        };

        const response = await fetch(`${this.baseUrl}${path}`, {
          ...rest,
          headers,
          signal: controller.signal,
          body: isFormData
            ? (body as FormData)
            : body !== undefined
              ? JSON.stringify(body)
              : undefined,
        });

        if (response.status === 401 && !skipAuth && !refreshedOnce) {
          refreshedOnce = true;
          clearTimeout(timer);
          const current = await this.getStoredTokens();
          const refreshed = current?.accessToken && current.accessToken !== tokens?.accessToken
            ? current
            : await this.refreshAccessToken();
          if (refreshed) {
            attempt -= 1;
            continue;
          }
        }

        if (!response.ok) {
          const errText = await response.text();
          if (response.status >= 500 && attempt < maxRetries) {
            await delay(300 * 2 ** attempt);
            continue;
          }
          throw new ApiError(errText || `HTTP ${response.status}`, response.status);
        }

        if (response.status === 204) {
          return undefined as T;
        }
        return (await response.json()) as T;
      } catch (err) {
        clearTimeout(timer);
        lastError = err;
        const isAbort = err instanceof Error && err.name === 'AbortError';
        const isClientError = err instanceof ApiError && err.status < 500;
        if (isClientError || attempt >= maxRetries) {
          throw isAbort ? new ApiError('Request timed out', 408, 'TIMEOUT') : err;
        }
        await delay(300 * 2 ** attempt);
      } finally {
        clearTimeout(timer);
      }
    }

    throw lastError instanceof Error ? lastError : new Error('Network error');
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
