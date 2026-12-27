import { describe, expect, it } from 'vitest';
import { buildTarBuffer } from './containerExec.js';
import {
  mergeStoredEnvVars,
  redactSecretValues,
  resolveContainerEnvMap,
  toPublicEnvVars,
} from '../utils/secretBox.js';

describe('universal workspace tar & secret protection', () => {
  it('builds a valid POSIX USTAR tar archive and rejects path traversal', () => {
    const tar = buildTarBuffer([
      { path: 'src', isFolder: true, content: '' },
      { path: 'src/main.py', isFolder: false, content: 'print("hello")\n' },
    ]);
    expect(tar.length).toBeGreaterThanOrEqual(2048);
    expect(tar.subarray(257, 262).toString('ascii')).toBe('ustar');
    expect(() =>
      buildTarBuffer([{ path: '../etc/passwd', isFolder: false, content: 'x' }])
    ).toThrow(/Unsafe workspace file path/);
  });

  it('encrypts secret env vars at rest, masks them in responses, and redacts output', () => {
    const stored = mergeStoredEnvVars([], [
      { key: 'APP_MODE', value: 'staging', isSecret: false },
      { key: 'API_KEY', value: 'super-secret-token-99', isSecret: true },
    ]);

    expect(stored[1].encryptedValue).toBeTruthy();
    expect(stored[1].encryptedValue).not.toContain('super-secret-token-99');

    const masked = toPublicEnvVars(stored);
    expect(masked).toEqual([
      { key: 'APP_MODE', isSecret: false, hasValue: true, value: 'staging' },
      { key: 'API_KEY', isSecret: true, hasValue: true, value: '••••••••' },
    ]);

    // Keeping masked placeholder preserves the sealed value without exposing plaintext
    const kept = mergeStoredEnvVars(stored, [
      { key: 'APP_MODE', value: 'staging', isSecret: false },
      { key: 'API_KEY', value: '••••••••', isSecret: true },
    ]);
    const runtimeEnv = resolveContainerEnvMap(kept);
    expect(runtimeEnv.envMap.API_KEY).toBe('super-secret-token-99');
    expect(redactSecretValues('token=super-secret-token-99 ok', runtimeEnv.secretsToRedact)).toBe(
      'token=[REDACTED] ok'
    );
  });
});
