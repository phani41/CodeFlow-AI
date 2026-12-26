import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { app } from './server.js';

describe('Express API surface', () => {
  let server: Server;
  let baseUrl = '';

  beforeAll(async () => {
    server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('The test API did not bind a TCP port.');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

  it('reports the required execution boundary on the public health endpoint', async () => {
    const response = await fetch(`${baseUrl}/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'ok', execution: 'docker-container-required' });
  });

  it('publishes the documented protected API routes', async () => {
    const response = await fetch(`${baseUrl}/api-docs`);
    const document = await response.json() as { paths: Record<string, unknown> };
    expect(response.status).toBe(200);
    expect(document.paths).toHaveProperty('/api/predictions');
    expect(document.paths).toHaveProperty('/api/recommendations/{id}');
    expect(document.paths).toHaveProperty('/api/resources');
  });

  it('does not expose student data when Firebase Admin is unconfigured', async () => {
    const response = await fetch(`${baseUrl}/api/profile`);
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: { code: 'firebase_unconfigured' } });
  });
});
