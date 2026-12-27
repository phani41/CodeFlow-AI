import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';

const PREFIX = 'enc:v1:';

function deriveKey(): Buffer {
  const material =
    process.env.WORKSPACE_SECRET_KEY ||
    env.CLERK_SECRET_KEY ||
    env.SUPABASE_SERVICE_ROLE_KEY ||
    'codeflow-ephemeral-dev-key';
  return createHash('sha256').update(material, 'utf8').digest();
}

export interface StoredEnvVar {
  key: string;
  isSecret: boolean;
  value?: string;
  encryptedValue?: string;
}

export interface PublicEnvVar {
  key: string;
  isSecret: boolean;
  hasValue: boolean;
  value: string;
}

export function sealSecretValue(plain: string): string {
  const key = deriveKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
}

export function openSecretValue(stored: string): string {
  if (!stored.startsWith(PREFIX)) return stored;
  const parts = stored.slice(PREFIX.length).split(':');
  if (parts.length !== 3) return '';
  try {
    const key = deriveKey();
    const iv = Buffer.from(parts[0], 'base64');
    const tag = Buffer.from(parts[1], 'base64');
    const ciphertext = Buffer.from(parts[2], 'base64');
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export function toPublicEnvVars(raw: unknown): PublicEnvVar[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const key = String(item.key ?? '').trim();
      const isSecret = Boolean(item.isSecret);
      const rawVal = typeof item.encryptedValue === 'string'
        ? item.encryptedValue
        : typeof item.value === 'string'
        ? item.value
        : '';
      return {
        key,
        isSecret,
        hasValue: Boolean(rawVal),
        value: isSecret ? (rawVal ? '••••••••' : '') : rawVal,
      };
    })
    .filter((item) => Boolean(item.key));
}

export function mergeStoredEnvVars(
  existingRaw: unknown,
  incoming: Array<{ key: string; value?: string; isSecret: boolean }>
): StoredEnvVar[] {
  const existingMap = new Map<string, StoredEnvVar>();
  if (Array.isArray(existingRaw)) {
    for (const item of existingRaw) {
      if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).key === 'string') {
        const rec = item as Record<string, unknown>;
        existingMap.set(String(rec.key).trim(), {
          key: String(rec.key).trim(),
          isSecret: Boolean(rec.isSecret),
          value: typeof rec.value === 'string' ? rec.value : undefined,
          encryptedValue: typeof rec.encryptedValue === 'string' ? rec.encryptedValue : undefined,
        });
      }
    }
  }

  return incoming.map((entry) => {
    const key = entry.key.trim();
    const prev = existingMap.get(key);
    if (!entry.isSecret) {
      return {
        key,
        isSecret: false,
        value: entry.value ?? (prev && !prev.isSecret ? prev.value ?? '' : ''),
      };
    }

    if (entry.value === undefined || entry.value === '••••••••') {
      return {
        key,
        isSecret: true,
        encryptedValue: prev?.encryptedValue ?? (prev?.value ? sealSecretValue(prev.value) : ''),
      };
    }

    return {
      key,
      isSecret: true,
      encryptedValue: entry.value ? sealSecretValue(entry.value) : '',
    };
  });
}

export function resolveContainerEnvMap(raw: unknown): {
  envMap: Record<string, string>;
  secretsToRedact: string[];
} {
  const envMap: Record<string, string> = {};
  const secretsToRedact: string[] = [];

  if (!Array.isArray(raw)) return { envMap, secretsToRedact };
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const key = typeof rec.key === 'string' ? rec.key.trim() : '';
    if (!/^[A-Z_][A-Z0-9_]*$/i.test(key)) continue;

    if (rec.isSecret) {
      const plain =
        typeof rec.encryptedValue === 'string'
          ? openSecretValue(rec.encryptedValue)
          : typeof rec.value === 'string'
          ? rec.value
          : '';
      if (plain) {
        envMap[key] = plain;
        if (plain.length >= 3) secretsToRedact.push(plain);
      }
    } else if (typeof rec.value === 'string') {
      envMap[key] = rec.value;
    }
  }
  return { envMap, secretsToRedact };
}

export function redactSecretValues(text: string, secrets: string[]): string {
  let sanitized = text;
  for (const secret of secrets) {
    if (secret) {
      sanitized = sanitized.split(secret).join('[REDACTED]');
    }
  }
  return sanitized;
}
