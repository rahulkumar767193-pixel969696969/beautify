/**
 * BEATIFY API Client
 * - Localhost dev: leave VITE_API_BASE_URL unset so requests hit `/api/v1` via Vite proxy.
 * - Production (Vercel): set VITE_API_BASE_URL to your deployed FastAPI origin
 *   (e.g. `https://beatify-api.onrender.com` or `https://beatify-api.onrender.com/api/v1`).
 */

export function resolveApiBaseUrl(rawValue = import.meta.env.VITE_API_BASE_URL) {
  const trimmed = String(rawValue || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '/api/v1';
  if (/^https?:\/\//i.test(trimmed) && !trimmed.endsWith('/api/v1')) {
    return `${trimmed}/api/v1`;
  }
  return trimmed;
}

export const API_CONFIG = {
  baseUrl: resolveApiBaseUrl(),
};

export class ApiError extends Error {
  constructor(message, status = 500, detail = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

export async function apiRequest(endpoint, options = {}) {
  const url = `${API_CONFIG.baseUrl}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let detail = null;
    try {
      detail = await response.json();
    } catch {
      detail = await response.text();
    }
    throw new ApiError(
      detail?.detail || `Request failed with status ${response.status}`,
      response.status,
      detail
    );
  }

  if (response.status === 204) return null;
  return response.json();
}
