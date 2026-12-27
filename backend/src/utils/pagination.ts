import type { CursorPage } from '../types.js';

export interface DecodedCursor {
  ts: string;
  id: string;
}

export function encodeCursor(ts: string, id: string): string {
  return Buffer.from(JSON.stringify({ ts, id }), 'utf8').toString('base64url');
}

export function decodeCursor(raw?: string): DecodedCursor | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as {
      ts?: unknown;
      id?: unknown;
    };
    if (typeof parsed.ts === 'string' && typeof parsed.id === 'string' && parsed.ts && parsed.id) {
      return { ts: parsed.ts, id: parsed.id };
    }
    return null;
  } catch {
    return null;
  }
}

export function buildCursorFilter(cursor: DecodedCursor, tsColumn: string, sortOrder: 'asc' | 'desc'): string {
  const op = sortOrder === 'asc' ? 'gt' : 'lt';
  const safeTs = cursor.ts.replaceAll(',', '');
  const safeId = cursor.id.replaceAll(',', '');
  return `${tsColumn}.${op}.${safeTs},and(${tsColumn}.eq.${safeTs},id.${op}.${safeId})`;
}

export function finalizeCursorPage<Row extends Record<string, unknown>, Out>(
  rows: Row[],
  limit: number,
  tsKey: keyof Row,
  idKey: keyof Row,
  mapper: (row: Row) => Out
): CursorPage<Out> {
  const hasMore = rows.length > limit;
  const sliced = hasMore ? rows.slice(0, limit) : rows;
  const last = sliced[sliced.length - 1];
  const nextCursor =
    hasMore && last && typeof last[tsKey] === 'string' && typeof last[idKey] === 'string'
      ? encodeCursor(last[tsKey] as string, last[idKey] as string)
      : null;

  return {
    items: sliced.map(mapper),
    nextCursor,
    hasMore,
  };
}
