import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HttpExecutionProvider,
  UnavailableExecutionProvider,
  setExecutionProviderForTests,
  validateWorkspaceFiles,
} from './executionProvider.js';
import { executeJavaScript, instrumentJavaScriptForBrowser } from './execution.js';
import {
  mergeStoredEnvVars,
  redactSecretValues,
  resolveExecutionEnvMap,
  toPublicEnvVars,
} from '../utils/secretBox.js';

describe('execution providers, path validation & secret protection', () => {
  afterEach(() => {
    setExecutionProviderForTests(null);
    vi.restoreAllMocks();
  });

  it('validates workspace paths and rejects traversal attempts', () => {
    expect(
      validateWorkspaceFiles([
        { path: 'src', isFolder: true, content: '' },
        { path: '/src\\main.py', isFolder: false, content: 'print("hello")\n' },
      ])
    ).toEqual([
      { path: 'src', isFolder: true, content: '' },
      { path: 'src/main.py', isFolder: false, content: 'print("hello")\n' },
    ]);

    expect(() =>
      validateWorkspaceFiles([{ path: '../etc/passwd', isFolder: false, content: 'x' }])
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

    const kept = mergeStoredEnvVars(stored, [
      { key: 'APP_MODE', value: 'staging', isSecret: false },
      { key: 'API_KEY', value: '••••••••', isSecret: true },
    ]);
    const runtimeEnv = resolveExecutionEnvMap(kept);
    expect(runtimeEnv.envMap.API_KEY).toBe('super-secret-token-99');
    expect(redactSecretValues('token=super-secret-token-99 ok', runtimeEnv.secretsToRedact)).toBe(
      'token=[REDACTED] ok'
    );
  });

  it('returns honest unavailable responses when no external execution provider is configured', async () => {
    const provider = new UnavailableExecutionProvider();
    const status = await provider.getStatus();
    expect(status.configured).toBe(false);
    expect(status.available).toBe(false);
    expect(status.providerId).toBe('none');

    for (const lang of ['python', 'java', 'c', 'cpp', 'go', 'rust']) {
      const res = await provider.executeWorkspace({
        profileId: 'prof-1',
        languageId: lang,
        files: [{ path: 'main.txt', isFolder: false, content: 'code' }],
      });
      expect(res.ok).toBe(false);
      expect(res.executionAvailable).toBe(false);
      expect(res.status).toBe('unavailable');
      expect(res.stdout).toBe('');
      expect(res.unavailableReason).toMatch(/no external execution provider/i);
    }

    const htmlRes = await provider.executeWorkspace({
      profileId: 'prof-1',
      languageId: 'html',
      files: [{ path: 'index.html', isFolder: false, content: '<h1>Hello</h1>' }],
    });
    expect(htmlRes.ok).toBe(true);
    expect(htmlRes.executionAvailable).toBe(true);
    expect(htmlRes.status).toBe('preview_ready');

    const jsonRes = await provider.executeWorkspace({
      profileId: 'prof-1',
      languageId: 'json',
      files: [{ path: 'data.json', isFolder: false, content: '{}' }],
    });
    expect(jsonRes.status).toBe('editor_only');
    expect(jsonRes.executionAvailable).toBe(false);
  });

  it('delegates multi-language execution cleanly to an external HTTP provider and redacts secrets', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/health')) {
        return new Response(
          JSON.stringify({
            available: true,
            providerName: 'Remote Sandbox Runner',
            supportedLanguages: ['python', 'java', 'c', 'cpp', 'go', 'rust'],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.endsWith('/execute/workspace')) {
        const payload = JSON.parse(String(init?.body || '{}')) as {
          languageId: string;
          envMap: Record<string, string>;
        };
        expect(payload.languageId).toBe('python');
        expect(payload.envMap.API_TOKEN).toBe('secret-xyz');
        return new Response(
          JSON.stringify({
            ok: true,
            stdout: 'hello from python token=secret-xyz\n',
            stderr: '',
            exitCode: 0,
            durationMs: 42,
            commandSummary: 'python3 -u main.py',
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.endsWith('/dependencies/install')) {
        return new Response(
          JSON.stringify({ ok: true, available: true, stdout: 'installed', stderr: '', exitCode: 0 }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    });

    const provider = new HttpExecutionProvider({
      baseUrl: 'https://runner.example.com',
      apiKey: 'exec-key-123',
      timeoutMs: 4000,
    });
    setExecutionProviderForTests(provider);

    const status = await provider.getStatus();
    expect(status.available).toBe(true);
    expect(status.supportedLanguages).toContain('rust');

    const pyResult = await provider.executeWorkspace({
      profileId: 'prof-1',
      languageId: 'python',
      entryFile: 'main.py',
      files: [{ path: 'main.py', isFolder: false, content: 'print("hello")' }],
      envMap: { API_TOKEN: 'secret-xyz' },
      secretsToRedact: ['secret-xyz'],
    });
    expect(pyResult.ok).toBe(true);
    expect(pyResult.status).toBe('completed');
    expect(pyResult.stdout).toBe('hello from python token=[REDACTED]\n');

    const depRes = await provider.installDependency({
      languageId: 'python',
      manager: 'pip',
      packageName: 'pydantic',
      version: '2.9.0',
    });
    expect(depRes.ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('instruments JS AST safely without executing code and throws 503 when no server provider exists', async () => {
    const instrumented = instrumentJavaScriptForBrowser('for (;;) { break; }');
    expect(instrumented.instrumentedCode).toContain('__trace.loop');

    await expect(executeJavaScript('console.log(1);')).rejects.toMatchObject({
      status: 503,
      code: 'execution_provider_unavailable',
    });
  });
});
