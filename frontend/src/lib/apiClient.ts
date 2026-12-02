export type Workspace = 'staff' | 'kitchen' | 'manager' | 'admin';
export interface ApiSession {
  uid: string;
  workspace: Workspace | 'customer';
  token: (refresh: boolean) => Promise<string | null>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly body: unknown;
  constructor(status: number, body: unknown) {
    super(
      status === 403
        ? 'Bạn không còn quyền thực hiện thao tác này.'
        : `Yêu cầu API thất bại (${status}).`,
    );
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
    this.code =
      body && typeof body === 'object' && 'code' in body && typeof body.code === 'string'
        ? body.code
        : undefined;
  }
}

export function apiBaseUrl(value: string, production = false): string {
  if (!value.trim()) throw new Error('Chưa cấu hình VITE_API_URL cho Laravel.');
  const url = new URL(value);
  const local =
    /^(localhost|127(?:\.\d+){3}|0\.0\.0\.0|\[::1\])$/i.test(url.hostname) ||
    url.hostname.endsWith('.localhost') ||
    url.hostname.endsWith('.local');
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !['http:', 'https:'].includes(url.protocol)
  ) {
    throw new Error('API URL không hợp lệ.');
  }
  if (production && (url.protocol !== 'https:' || local)) {
    throw new Error(
      'Bản production cần API HTTPS có thể truy cập từ thiết bị, không dùng localhost.',
    );
  }
  const path = url.pathname.replace(/\/$/, '') || '/api/v1';
  if (!path.endsWith('/api/v1')) throw new Error('API URL phải trỏ đến /api/v1 của Laravel.');
  url.pathname = path;
  return url.toString().replace(/\/$/, '');
}

const sessionDenials = new Set([
  'role_not_granted',
  'branch_unassigned',
  'account_locked',
  'firebase_disabled',
  'email_unverified',
  'profile_missing',
]);

export class ApiClient {
  readonly base: string;
  readonly session: () => ApiSession | null;
  readonly transport: typeof fetch;
  readonly onSessionDenied: () => void;

  constructor(options: {
    base: string;
    production?: boolean;
    session: () => ApiSession | null;
    transport?: typeof fetch;
    onSessionDenied?: () => void;
  }) {
    this.base = apiBaseUrl(options.base, options.production);
    this.session = options.session;
    this.transport = options.transport ?? ((input, init) => globalThis.fetch(input, init));
    this.onSessionDenied = options.onSessionDenied ?? (() => {});
  }

  async request<T>(
    path: string,
    options: {
      method?: 'GET' | 'POST' | 'PATCH' | 'PUT';
      body?: unknown;
      signal?: AbortSignal;
      public?: boolean;
      identityOnly?: boolean;
      participant?: string;
      idempotencyKey?: string;
      query?: Record<string, string | number | undefined>;
    } = {},
  ): Promise<T> {
    if (
      !path ||
      path.startsWith('/') ||
      path.includes('://') ||
      path.includes('..') ||
      path.includes('\\') ||
      /[?#]/.test(path)
    )
      throw new Error('API path không hợp lệ.');
    const url = new URL(`${this.base}/${path}`);
    for (const [key, value] of Object.entries(options.query ?? {}))
      if (value !== undefined) url.searchParams.set(key, String(value));
    const session = options.public ? null : this.session();
    if (!options.public && !session) throw new Error('Cần đăng nhập trước khi gọi API.');
    if (session?.workspace === 'customer' && !options.identityOnly)
      throw new Error('Khách hàng không có workspace nhân viên.');
    // Android WebViews can support AbortController without AbortSignal.any/timeout.
    const requestAbort = new AbortController();
    const forwardAbort = () => requestAbort.abort(options.signal?.reason);
    const timeout = setTimeout(
      () => requestAbort.abort(new DOMException('Quá thời gian chờ Laravel.', 'TimeoutError')),
      25000,
    );
    if (options.signal?.aborted) forwardAbort();
    else options.signal?.addEventListener('abort', forwardAbort, { once: true });
    const signal = requestAbort.signal;
    const ensureCurrent = () => {
      if (signal.aborted) throw signal.reason ?? new DOMException('Yêu cầu đã hủy.', 'AbortError');
      const current = this.session();
      if (
        options.signal?.aborted ||
        (session && (current?.uid !== session.uid || current.workspace !== session.workspace))
      ) {
        throw new DOMException('Phiên hoặc workspace đã thay đổi.', 'AbortError');
      }
    };
    const send = async (refresh: boolean) => {
      ensureCurrent();
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (session) {
        const token = await session.token(refresh);
        ensureCurrent();
        if (!token) throw new Error('Không có Firebase ID token.');
        headers.Authorization = `Bearer ${token}`;
        if (!options.identityOnly) headers['X-DineFlow-Role'] = session.workspace;
      }
      if (options.body !== undefined) headers['Content-Type'] = 'application/json';
      if (options.participant) headers['X-Table-Session'] = options.participant;
      if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;
      const response = await this.transport(url, {
        method: options.method ?? 'GET',
        headers,
        credentials: 'omit',
        redirect: 'error',
        signal,
        ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      });
      ensureCurrent();
      if (!(response.headers.get('content-type') ?? '').includes('application/json')) {
        throw new Error('Địa chỉ API không trả JSON Laravel. Kiểm tra VITE_API_URL.');
      }
      const body: unknown = await response.json();
      ensureCurrent();
      if (!response.ok) throw new ApiError(response.status, body);
      return body as T;
    };
    try {
      try {
        return await send(false);
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401 || !session) throw error;
        return await send(true);
      }
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 401 || (error.status === 403 && sessionDenials.has(error.code ?? '')))
      ) {
        ensureCurrent();
        this.onSessionDenied();
      }
      throw error;
    } finally {
      clearTimeout(timeout);
      options.signal?.removeEventListener('abort', forwardAbort);
    }
  }
}
