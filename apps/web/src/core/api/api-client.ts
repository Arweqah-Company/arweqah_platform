import type { ApiErrorBody } from '@arweqah-platform/shared';
import { parseEvents, type StreamEvent } from './event-stream';
import { recordFailedRequest } from './problem-diagnostics';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | undefined>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  /** Extra request headers. */
  headers?: Record<string, string>;
}

/** Listeners for session-level failures (401 → sign-in, code not verified → the code step). */
type FailureListener = (error: ApiError) => void;

/**
 * The one HTTP client (Singleton). The session lives in an HttpOnly cookie,
 * so no token is ever read or stored by JavaScript.
 */
class ApiClient {
  private readonly listeners = new Set<FailureListener>();

  constructor(private readonly baseUrl: string) {}

  onFailure(listener: FailureListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';
    const res = await fetch(this.url(path, options.query), { method, credentials: 'include', ...withHeaders(encodeBody(options.body), options.headers) }).catch((failure: unknown) => {
      recordFailedRequest(method, path, 0);
      throw failure;
    });
    if (res.status === 204) return undefined as T;
    const data: unknown = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
    if (!res.ok) {
      recordFailedRequest(method, path, res.status);
      throw this.fail(res.status, data as Partial<ApiErrorBody> | null);
    }
    return data as T;
  }

  /** A file's bytes (the preview window shows them from an object URL, so the API's own security headers stay as strict as they are). */
  blob(path: string): Promise<Blob> {
    return this.fileOf(path, { credentials: 'include' });
  }

  /** A POST whose answer is a file (a PDF made from the body): the bytes, to be saved by the browser. */
  postBlob(path: string, body: unknown): Promise<Blob> {
    return this.fileOf(path, { method: 'POST', credentials: 'include', ...withHeaders(encodeBody(body)) });
  }

  private async fileOf(path: string, init: RequestInit): Promise<Blob> {
    const res = await fetch(this.url(path), init);
    if (!res.ok) {
      const data: unknown = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
      throw this.fail(res.status, data as Partial<ApiErrorBody> | null);
    }
    return res.blob();
  }

  get<T>(path: string, query?: Query): Promise<T> {
    return this.request<T>(path, { query });
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, { method: 'POST', body });
  }

  /** A POST whose answer is a stream of events (the assistant's live answer): each one goes to `onEvent` as it arrives; a failure before the stream starts is an `ApiError` like any other. */
  async postEvents(path: string, body: unknown, onEvent: (event: StreamEvent) => void, headers?: Record<string, string>): Promise<void> {
    const res = await fetch(this.url(path), { method: 'POST', credentials: 'include', ...withHeaders(encodeBody(body), headers) });
    if (!res.ok || !res.body) {
      const data: unknown = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
      throw this.fail(res.status, data as Partial<ApiErrorBody> | null);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let pending = '';
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      const read = parseEvents(pending + decoder.decode(part.value, { stream: true }));
      pending = read.rest;
      read.events.forEach(onEvent);
    }
  }

  put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PUT', body });
  }

  delete(path: string): Promise<void> {
    return this.request<void>(path, { method: 'DELETE' });
  }

  private url(path: string, query?: Query): string {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== '') params.set(k, String(v));
    const qs = params.toString();
    return `${this.baseUrl}${path}${qs ? `?${qs}` : ''}`;
  }

  private fail(status: number, body: Partial<ApiErrorBody> | null): ApiError {
    const error = new ApiError(status, body?.code ?? 'ERROR', body?.message ?? 'Request failed', body?.details);
    if (status === 401 || error.code === 'MFA_REQUIRED' || error.code === 'ADMIN_MODE_REQUIRED') this.listeners.forEach((l) => l(error));
    return error;
  }
}

/** The body's own headers plus the ones the caller adds. */
function withHeaders(encoded: Pick<RequestInit, 'body' | 'headers'>, extra?: Record<string, string>): Pick<RequestInit, 'body' | 'headers'> {
  return extra ? { ...encoded, headers: { ...(encoded.headers as Record<string, string> | undefined), ...extra } } : encoded;
}

/** JSON by default; FormData is sent as-is so the browser sets the multipart boundary. */
function encodeBody(body: unknown): Pick<RequestInit, 'body' | 'headers'> {
  if (body === undefined) return {};
  if (body instanceof FormData) return { body };
  return { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } };
}

export const apiClient = new ApiClient(import.meta.env.VITE_API_URL ?? '/api');
