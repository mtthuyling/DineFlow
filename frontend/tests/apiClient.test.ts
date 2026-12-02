import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiClient, ApiError, apiBaseUrl } from '../src/lib/apiClient.ts';
import type { ApiSession } from '../src/lib/apiClient.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const session = (): ApiSession => ({
  uid: 'cook',
  workspace: 'kitchen',
  token: async () => 'firebase-token',
});

test('Android WebView without AbortSignal.any or timeout can load and cancel requests', async () => {
  const descriptors = ['any', 'timeout'].map(
    (name) => [name, Object.getOwnPropertyDescriptor(AbortSignal, name)] as const,
  );
  try {
    for (const [name] of descriptors)
      Object.defineProperty(AbortSignal, name, { value: undefined, configurable: true });
    const abort = new AbortController();
    const api = new ApiClient({
      base: 'https://api.example.test',
      session: () => null,
      transport: async (_url, options) => {
        assert.equal(options?.signal?.aborted, false);
        abort.abort();
        assert.equal(options?.signal?.aborted, true);
        return json({ data: [] });
      },
    });
    await assert.rejects(api.request('branches', { public: true, signal: abort.signal }), {
      name: 'AbortError',
    });
    const publicApi = new ApiClient({
      base: 'https://api.example.test',
      session: () => null,
      transport: async () => json({ data: ['branch'] }),
    });
    assert.deepEqual(await publicApi.request('branches', { public: true }), { data: ['branch'] });
  } finally {
    for (const [name, descriptor] of descriptors)
      if (descriptor) Object.defineProperty(AbortSignal, name, descriptor);
  }
});

test('production rejects loopback and insecure API URLs; root normalizes to Laravel v1', () => {
  assert.equal(apiBaseUrl('https://api.example.test', true), 'https://api.example.test/api/v1');
  for (const url of [
    'http://api.example.test',
    'https://localhost',
    'https://127.0.0.1',
    'https://[::1]',
    'https://user:password@api.example.test',
  ]) {
    assert.throws(() => apiBaseUrl(url, true));
  }
});

test('API preserves workspace, participant and idempotency on a single 401 refresh', async () => {
  const calls: RequestInit[] = [];
  const tokens: boolean[] = [];
  const api = new ApiClient({
    base: 'https://api.example.test',
    session: () => ({
      ...session(),
      token: async (refresh) => {
        tokens.push(refresh);
        return refresh ? 'fresh' : 'old';
      },
    }),
    transport: async (_url, init) => {
      calls.push(init!);
      return calls.length === 1 ? json({ code: 'expired' }, 401) : json({ data: { id: 'order' } });
    },
  });
  await api.request('orders', {
    method: 'POST',
    body: { items: [] },
    participant: 'participant',
    idempotencyKey: 'same-key',
  });
  assert.deepEqual(tokens, [false, true]);
  for (const call of calls) {
    const headers = call.headers as Record<string, string>;
    assert.equal(headers['X-DineFlow-Role'], 'kitchen');
    assert.equal(headers['Idempotency-Key'], 'same-key');
    assert.equal(headers['X-Table-Session'], 'participant');
    assert.equal(call.redirect, 'error');
  }
});

test('late token and late response from an old workspace cannot be used', async () => {
  for (const stage of ['token', 'response']) {
    let current: ApiSession | null = session();
    let calls = 0;
    const api = new ApiClient({
      base: 'https://api.example.test',
      session: () => current,
      transport: async () => {
        calls++;
        current = null;
        return json({ data: [] });
      },
    });
    if (stage === 'token')
      current = {
        ...session(),
        token: async () => {
          current = { ...session(), workspace: 'staff' };
          return 'late';
        },
      };
    await assert.rejects(api.request('branches/q1/kitchen/orders'), { name: 'AbortError' });
    assert.equal(calls, stage === 'token' ? 0 : 1);
  }
});

test('revocation triggers profile refresh; server failures never retry mutations', async () => {
  for (const status of [403, 500]) {
    let denied = 0;
    let calls = 0;
    const api = new ApiClient({
      base: 'https://api.example.test',
      session,
      onSessionDenied: () => denied++,
      transport: async () => {
        calls++;
        return json({ code: 'role_not_granted' }, status);
      },
    });
    await assert.rejects(api.request('orders', { method: 'POST', body: {} }), ApiError);
    assert.equal(calls, 1);
    assert.equal(denied, status === 403 ? 1 : 0);
  }
});

test('public catalog sends no Firebase token and rejects SPA HTML as an API response', async () => {
  let headers: HeadersInit | undefined;
  const api = new ApiClient({
    base: 'https://api.example.test',
    session,
    transport: async (_url, init) => {
      headers = init?.headers;
      return new Response('<html/>', { headers: { 'content-type': 'text/html' } });
    },
  });
  await assert.rejects(api.request('branches', { public: true }), /JSON Laravel/);
  assert.equal((headers as Record<string, string>).Authorization, undefined);
  await assert.rejects(api.request('https://another.test/token'), /path/);
});
