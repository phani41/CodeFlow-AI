import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Response } from 'express';
import type { AuthRequest } from '../types.js';

const { verifyIdToken } = vi.hoisted(() => ({ verifyIdToken: vi.fn() }));
vi.mock('../firebase.js', () => ({
  firebaseConfigured: () => true,
  authAdmin: () => ({ verifyIdToken }),
}));

import { requireAuth } from './auth.js';

describe('Firebase identity scoping', () => {
  beforeEach(() => verifyIdToken.mockReset());

  it('uses the verified token UID and ignores a caller-supplied UID', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'student-owned-by-token' });
    const request = {
      header: () => 'Bearer signed-firebase-token',
      query: { uid: 'someone-else' },
    } as unknown as AuthRequest;
    const next = vi.fn() as NextFunction;

    await requireAuth(request, {} as Response, next);

    expect(request.uid).toBe('student-owned-by-token');
    expect(next).toHaveBeenCalledOnce();
  });

});
