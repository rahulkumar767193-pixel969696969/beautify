/**
 * BEATIFY API Client
 * - Localhost dev: uses `/api/v1` via Vite proxy (`http://127.0.0.1:8000`).
 * - Production (Vercel): uses `VITE_API_BASE_URL` if provided at build time,
 *   or falls back to the deployed Render FastAPI backend on non-localhost hosts.
 */

const PRODUCTION_FALLBACK_API_URL = 'https://beatify-backend-nfxl.onrender.com/api/v1';

export function resolveApiBaseUrl(rawValue = import.meta.env.VITE_API_BASE_URL) {
  const trimmed = String(rawValue || '').trim().replace(/\/+$/, '');
  if (trimmed) {
    if (/^https?:\/\//i.test(trimmed) && !trimmed.endsWith('/api/v1')) {
      return `${trimmed}/api/v1`;
    }
    return trimmed;
  }

  if (
    typeof window !== 'undefined' &&
    window.location?.hostname &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname)
  ) {
    return PRODUCTION_FALLBACK_API_URL;
  }

  return '/api/v1';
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

  if (response.status === 204) return null;

  // Read the response stream strictly once before attempting JSON parsing
  const rawBody = await response.text();
  let parsedBody = null;
  if (rawBody) {
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      parsedBody = null;
    }
  }

  if (!response.ok) {
    const cleanText = rawBody
      ? rawBody.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180)
      : '';
    const message =
      parsedBody?.detail ||
      parsedBody?.message ||
      (cleanText ? `HTTP ${response.status}: ${cleanText}` : `Request failed with status ${response.status}`);
    throw new ApiError(message, response.status, parsedBody || cleanText || null);
  }

  return parsedBody;
}
