import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';

const TOKEN_KEY = 'courtease_token';
const MAX_GET_RETRIES = 2;
const RETRY_DELAY_MS = 900;

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  isNetworkError: boolean;

  constructor(message: string, status = 0, isNetworkError = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

let onSessionExpired: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  onSessionExpired = handler;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
});

interface RetryConfig extends InternalAxiosRequestConfig {
  _retryCount?: number;
}

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function extractErrorMessage(err: AxiosError<{ detail?: unknown }>): string {
  if (!err.response) {
    if (err.code === 'ECONNABORTED') {
      return 'The server took too long to answer. Please try again.';
    }
    return "Can't reach the server. Make sure the CourtEase backend is running.";
  }

  const detail = err.response.data?.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: string };
    if (first?.msg) return first.msg.replace(/^Value error,\s*/i, '');
  }
  if (err.response.status === 502 || err.response.status === 503 || err.response.status === 504) {
    return 'Cannot reach the CourtEase backend server. Please ensure the backend is running on port 8000.';
  }
  return `Request failed (${err.response.status}).`;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ detail?: unknown }>) => {
    const config = error.config as RetryConfig | undefined;
    const method = (config?.method || '').toLowerCase();

    if (!error.response && config && method === 'get') {
      const count = config._retryCount ?? 0;
      if (count < MAX_GET_RETRIES) {
        config._retryCount = count + 1;
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * config._retryCount!));
        return api(config);
      }
    }

    const status = error.response?.status ?? 0;
    if (status === 401 && getStoredToken()) {
      onSessionExpired?.();
    }

    throw new ApiError(extractErrorMessage(error), status, !error.response);
  },
);

export function buildApiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

export async function fetchProtectedBlob(path: string): Promise<Blob> {
  const response = await api.get<Blob>(path, {
    responseType: 'blob',
    timeout: 60000,
  });
  return response.data;
}

export async function openProtectedFile(path: string): Promise<void> {
  const blob = await fetchProtectedBlob(path);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function downloadProtectedFile(path: string, filename: string): Promise<void> {
  const blob = await fetchProtectedBlob(path);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
