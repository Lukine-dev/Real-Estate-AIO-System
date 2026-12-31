import type { ApiErrorResponse, ApiSuccessResponse } from '@real-estate/shared';
import { supabase } from './supabase';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiSuccessResponse<T>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (session?.access_token) {
    headers.set('Authorization', `Bearer ${session.access_token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const payload = (await response.json().catch(() => null)) as
    | ApiSuccessResponse<T>
    | ApiErrorResponse
    | null;

  if (!response.ok || !payload || !payload.success) {
    const errBody = payload && !payload.success ? payload.error : null;
    throw new ApiClientError(
      response.status,
      errBody?.code ?? 'API_ERROR',
      errBody?.message ?? `Request failed with status ${response.status}`,
      errBody?.details,
    );
  }

  return payload;
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  getList: <T>(path: string) => request<T[]>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  downloadText: async (path: string): Promise<string> => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const headers = new Headers();
    if (session?.access_token) {
      headers.set('Authorization', `Bearer ${session.access_token}`);
    }
    const response = await fetch(`${API_BASE_URL}${path}`, { headers });
    if (!response.ok) {
      throw new ApiClientError(response.status, 'EXPORT_ERROR', 'Export request failed');
    }
    return response.text();
  },
};
