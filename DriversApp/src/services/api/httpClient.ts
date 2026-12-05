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

    this.refreshPromise = (async () => {
      const current = await this.getStoredTokens();
      if (!current?.refreshToken) return null;
      try {
        const res = await fetch(`${this.baseUrl}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: current.refreshToken }),
        });
        if (!res.ok) {
          await this.clearTokens();
          return null;
        }
        const nextTokens = (await res.json()) as AuthTokens;
        await this.saveTokens(nextTokens);
        return nextTokens;
      } catch {
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const {
      timeoutMs = 12000,
      retries = 2,
      skipAuth = false,
      body,
      headers: customHeaders,
      ...rest
    } = options;

    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt++) {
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

        clearTimeout(timer);

        if (response.status === 401 && !skipAuth && attempt === 0) {
          const refreshed = await this.refreshAccessToken();
          if (refreshed) {
            continue;
          }
        }

        if (!response.ok) {
          const errText = await response.text();
          if (response.status >= 500 && attempt < retries) {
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
        if (isClientError || attempt >= retries) {
          throw isAbort ? new ApiError('Request timed out', 408, 'TIMEOUT') : err;
        }
        await delay(300 * 2 ** attempt);
      }
    }

    throw lastError instanceof Error ? lastError : new Error('Network error');
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
