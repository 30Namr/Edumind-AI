import { API_CONFIG } from '@/config/api.config';

export const TOKEN_KEY = 'edumind_jwt_token';
/** Fired when the server rejects a stored token (expired, revoked or tampered with). */
export const AUTH_EXPIRED_EVENT = 'edumind:auth-expired';

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined>;
}

export class ApiRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

// A 401 from these endpoints means "wrong credentials / bad link", not "your session expired".
const CREDENTIAL_ENDPOINTS = [
  '/auth/login',
  '/auth/register',
  '/auth/google',
  '/auth/forgot-password',
  '/auth/reset-password',
];

export async function apiRequest<T>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = 'GET', body, params } = options;

  let url = `${API_CONFIG.baseUrl}${endpoint}`;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') searchParams.append(k, String(v));
    });
    const qs = searchParams.toString();
    if (qs) url += `?${qs}`;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), API_CONFIG.timeoutMs);

  try {
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new ApiRequestError('The request timed out. Please try again.', 0);
      }
      throw new ApiRequestError(
        'Unable to reach the server. Check your connection and try again.',
        0
      );
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (
        response.status === 401 &&
        token &&
        !CREDENTIAL_ENDPOINTS.some((p) => endpoint.startsWith(p))
      ) {
        // Several requests can fail together. Only the first one to see this exact token expire
        // announces it, and a late 401 for an old token can't end a newer session.
        if (localStorage.getItem(TOKEN_KEY) === token) {
          localStorage.removeItem(TOKEN_KEY);
          window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
        }
      }
      throw new ApiRequestError(data.message || `Request failed (${response.status})`, response.status);
    }
    return (data.data !== undefined ? data.data : data) as T;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
