const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? '' : 'http://localhost:4000');

export type TokenGetter = () => Promise<string | null>;

let registeredTokenGetter: TokenGetter | null = null;

/**
 * Connects Clerk React's `useAuth().getToken` into the shared API client.
 */
export function registerClerkTokenGetter(getter: TokenGetter | null): void {
  registeredTokenGetter = getter;
}

async function resolveSessionToken(override?: TokenGetter): Promise<string | null> {
  if (override) return override();
  if (registeredTokenGetter) return registeredTokenGetter();
  const windowClerk = (
    window as unknown as {
      Clerk?: { session?: { getToken?: () => Promise<string | null> } };
    }
  ).Clerk;
  if (windowClerk?.session?.getToken) {
    return windowClerk.session.getToken();
  }
  return null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiRequestOptions extends RequestInit {
  getToken?: TokenGetter;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { getToken, headers, ...fetchOptions } = options;
  const token = await resolveSessionToken(getToken);
  const url = `${API_BASE_URL.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;

  const response = await fetch(url, {
    ...fetchOptions,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  if (response.status === 204) {
    return undefined as T;
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const errObj = (body as { error?: { code?: string; message?: string; issues?: unknown }; detail?: string } | null);
    const code = errObj?.error?.code || 'request_error';
    const message =
      errObj?.error?.message ||
      errObj?.detail ||
      `Request failed (${response.status})`;
    throw new ApiError(response.status, code, message, errObj?.error?.issues);
  }

  return body as T;
}

export function createApiClient(getToken: TokenGetter) {
  return {
    get: <T>(path: string) => apiRequest<T>(path, { method: 'GET', getToken }),
    post: <T>(path: string, data?: unknown) =>
      apiRequest<T>(path, {
        method: 'POST',
        body: data !== undefined ? JSON.stringify(data) : undefined,
        getToken,
      }),
    put: <T>(path: string, data?: unknown) =>
      apiRequest<T>(path, {
        method: 'PUT',
        body: data !== undefined ? JSON.stringify(data) : undefined,
        getToken,
      }),
    patch: <T>(path: string, data?: unknown) =>
      apiRequest<T>(path, {
        method: 'PATCH',
        body: data !== undefined ? JSON.stringify(data) : undefined,
        getToken,
      }),
    delete: <T = void>(path: string) => apiRequest<T>(path, { method: 'DELETE', getToken }),
  };
}

export const api = apiRequest;

export type TraceEvent = {
  step: number;
  kind: string;
  line?: number;
  name?: string;
  value?: unknown;
  iteration?: number;
  variables?: Record<string, unknown>;
  callStack?: string[];
};

export type Execution = {
  ok: boolean;
  output: string;
  error?: string;
  trace: TraceEvent[];
  traceId: string;
  sessionId: string;
  truncated: boolean;
};

export type RecordData = { id: string; createdAt?: string; [key: string]: unknown };
