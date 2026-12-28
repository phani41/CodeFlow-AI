import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, registerClerkTokenGetter } from './api';

describe('Clerk frontend API client', () => {
  afterEach(() => {
    registerClerkTokenGetter(null);
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it('attaches Clerk session JWT automatically to authenticated backend requests', async () => {
    registerClerkTokenGetter(async () => 'clerk_session_jwt_123');
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );

    const res = await apiRequest<{ ok: boolean }>('/api/profile');
    expect(res.ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/profile$/),
      expect.objectContaining({
        headers: expect.objectContaining({
          authorization: 'Bearer clerk_session_jwt_123',
        }),
      })
    );
  });

  it('targets VITE_API_BASE_URL (e.g. Render backend) when configured in production builds', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://codeflow-backend-osr9.onrender.com/');
    vi.resetModules();
    const freshApi = await import('./api');
    freshApi.registerClerkTokenGetter(async () => 'clerk_prod_jwt');

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok' }), { status: 200 })
    );

    await freshApi.apiRequest('/api/progress');
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://codeflow-backend-osr9.onrender.com/api/progress',
      expect.objectContaining({
        headers: expect.objectContaining({
          authorization: 'Bearer clerk_prod_jwt',
        }),
      })
    );
  });

  it('maps 4xx/5xx API errors into typed ApiError instances and supports 204', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 'forbidden', message: 'Access denied' } }), { status: 403 })
    );
    const rejected = await apiRequest('/api/sessions/1').catch((error: unknown) => error);
    expect(rejected).toBeInstanceOf(ApiError);
    expect(rejected).toMatchObject({
      status: 403,
      code: 'forbidden',
      message: 'Access denied',
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(apiRequest('/api/sessions/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });
});
