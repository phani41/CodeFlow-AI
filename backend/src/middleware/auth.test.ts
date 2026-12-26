import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Response } from 'express';
import { requireAuth } from './auth.js';
import type { AuthRequest } from '../types.js';

describe('Firebase auth middleware', () => {
  it('rejects requests without a Firebase bearer token', async () => {
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    const request = { header: () => undefined } as unknown as AuthRequest;
    await requireAuth(request, { status, json } as unknown as Response, vi.fn() as NextFunction);
    expect([401, 503]).toContain(status.mock.calls[0]?.[0]);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.objectContaining({ code: expect.stringMatching(/unauthorized|firebase_unconfigured/) }) }));
  });
});
