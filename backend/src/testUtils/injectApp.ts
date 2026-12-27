import { IncomingMessage, ServerResponse } from 'node:http';
import { PassThrough } from 'node:stream';
import type { Express } from 'express';

export interface InjectedResponse {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  text: string;
  json: <T = unknown>() => Promise<T>;
}

export async function injectApp(
  app: Express,
  url: string,
  init: {
    method?: string;
    headers?: Record<string, string>;
    body?: string | Buffer;
  } = {}
): Promise<InjectedResponse> {
  const rawBody =
    init.body === undefined
      ? Buffer.alloc(0)
      : Buffer.isBuffer(init.body)
      ? init.body
      : Buffer.from(init.body, 'utf8');

  const socket = new PassThrough() as unknown as IncomingMessage['socket'];
  Object.assign(socket, {
    remoteAddress: '127.0.0.1',
    encrypted: false,
    destroy: () => socket,
    setTimeout: () => socket,
  });

  const req = new IncomingMessage(socket);
  req.method = (init.method || 'GET').toUpperCase();
  req.url = url;
  req.headers = { host: '127.0.0.1:4000' };
  for (const [k, v] of Object.entries(init.headers ?? {})) {
    req.headers[k.toLowerCase()] = v;
  }
  if (rawBody.length > 0 && !req.headers['content-length']) {
    req.headers['content-length'] = String(rawBody.length);
  }

  const chunks: Buffer[] = [];
  const res = new ServerResponse(req);
  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);

  res.write = ((chunk: unknown, encoding?: BufferEncoding | (() => void), cb?: () => void) => {
    if (chunk) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), typeof encoding === 'string' ? encoding : 'utf8'));
    }
    return typeof origWrite === 'function' ? true : true;
  }) as ServerResponse['write'];

  return new Promise<InjectedResponse>((resolve, reject) => {
    res.end = ((chunk?: unknown, encoding?: BufferEncoding | (() => void)) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), typeof encoding === 'string' ? encoding : 'utf8'));
      }
      const text = Buffer.concat(chunks).toString('utf8');
      const headers: Record<string, string | string[] | undefined> = {};
      for (const [k, v] of Object.entries(res.getHeaders())) {
        headers[k.toLowerCase()] = v as string | string[] | undefined;
      }
      res.emit('finish');
      resolve({
        status: res.statusCode,
        headers,
        text,
        json: async <T = unknown>() => JSON.parse(text) as T,
      });
      return origEnd();
    }) as ServerResponse['end'];

    app(req as unknown as Parameters<Express>[0], res as unknown as Parameters<Express>[1], (err?: unknown) => {
      if (err) reject(err);
    });

    process.nextTick(() => {
      if (rawBody.length > 0) {
        req.push(rawBody);
      }
      req.push(null);
    });
  });
}
