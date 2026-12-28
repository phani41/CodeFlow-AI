import express from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createExecutionRateLimiter } from '../middleware/rateLimiters.js';
import { injectApp } from '../testUtils/injectApp.js';
import {
  HttpExecutionProvider,
  UnavailableExecutionProvider,
  setExecutionProviderForTests,
  validateWorkspaceFiles,
} from './executionProvider.js';
import { executeJavaScript, instrumentJavaScriptForBrowser } from './execution.js';
import { Judge0ExecutionProvider } from './judge0Provider.js';
import {
  mergeStoredEnvVars,
  redactSecretValues,
  resolveExecutionEnvMap,
  toPublicEnvVars,
} from '../utils/secretBox.js';

function b64(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64');
}

function unb64(encoded?: string | null): string {
  return encoded ? Buffer.from(encoded, 'base64').toString('utf8') : '';
}

const SAMPLE_JUDGE0_CATALOG = [
  { id: 102, name: 'JavaScript (Node.js 22.08.0)' },
  { id: 101, name: 'TypeScript (5.6.2)' },
  { id: 100, name: 'Python (3.12.5)' },
  { id: 91, name: 'Java (JDK 17.0.6)' },
  { id: 103, name: 'C (GCC 14.1.0)' },
  { id: 105, name: 'C++ (GCC 14.1.0)' },
  { id: 107, name: 'Go (1.23.5)' },
  { id: 82, name: 'SQL (SQLite 3.27.2)' },
];

describe('execution providers, Judge0 integration, rate limits & secret protection', () => {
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

    for (const lang of ['javascript', 'typescript', 'python', 'java', 'c', 'cpp', 'go', 'sql', 'rust']) {
      const res = await provider.executeWorkspace({
        profileId: 'prof-1',
        languageId: lang,
        files: [{ path: 'main.txt', isFolder: false, content: 'code' }],
      });
      expect(res.ok).toBe(false);
      expect(res.executionAvailable).toBe(false);
      expect(res.status).toBe('unavailable');
      expect(res.stdout).toBe('');
      expect(res.unavailableReason).toMatch(/no (Judge0 \/ )?external execution provider/i);
    }

    const htmlRes = await provider.executeWorkspace({
      profileId: 'prof-1',
      languageId: 'html',
      files: [{ path: 'index.html', isFolder: false, content: '<h1>Hello</h1>' }],
    });
    expect(htmlRes.ok).toBe(true);
    expect(htmlRes.executionAvailable).toBe(true);
    expect(htmlRes.status).toBe('preview_ready');

    const cssRes = await provider.executeWorkspace({
      profileId: 'prof-1',
      languageId: 'css',
      files: [{ path: 'styles.css', isFolder: false, content: 'body { color: red; }' }],
    });
    expect(cssRes.ok).toBe(true);
    expect(cssRes.status).toBe('preview_ready');

    const jsonRes = await provider.executeWorkspace({
      profileId: 'prof-1',
      languageId: 'json',
      files: [{ path: 'data.json', isFolder: false, content: '{}' }],
    });
    expect(jsonRes.status).toBe('editor_only');
    expect(jsonRes.executionAvailable).toBe(false);
  });

  it('executes JavaScript, TypeScript, Python, Java, C, C++, Go, and SQL via Judge0 CE with stdin and telemetry', async () => {
    const submissionsSeen: Array<{ language_id: number; source: string; stdin: string }> = [];

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/languages')) {
        return new Response(JSON.stringify(SAMPLE_JUDGE0_CATALOG), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.endsWith('/config_info')) {
        return new Response(JSON.stringify({ enable_wait_result: false }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.includes('/submissions?base64_encoded=true') && init?.method === 'POST') {
        const headers = (init.headers ?? {}) as Record<string, string>;
        expect(headers['X-RapidAPI-Key']).toBe('rapid-key-secret');
        expect(headers['X-RapidAPI-Host']).toBe('judge0-ce.p.rapidapi.com');

        const body = JSON.parse(String(init.body || '{}')) as {
          language_id: number;
          source_code: string;
          stdin?: string;
        };
        const source = unb64(body.source_code);
        const stdin = unb64(body.stdin);
        submissionsSeen.push({ language_id: body.language_id, source, stdin });
        return new Response(
          JSON.stringify({ token: `tok_${submissionsSeen.length}_${body.language_id}` }),
          { status: 201, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('/submissions/tok_')) {
        const last = submissionsSeen[submissionsSeen.length - 1];
        const byLang: Record<number, string> = {
          102: `js stdin=${last.stdin}`,
          101: 'ts typed ok',
          100: `py sum=${last.stdin}`,
          91: `java n=${last.stdin}`,
          103: `c read=${last.stdin}`,
          105: `cpp read=${last.stdin}`,
          107: `go read=${last.stdin}`,
          82: 'Asha|Systems|94',
        };
        return new Response(
          JSON.stringify({
            status: { id: 3, description: 'Accepted' },
            stdout: b64(byLang[last.language_id] ?? 'ok'),
            stderr: null,
            compile_output: null,
            exit_code: 0,
            time: '0.014',
            memory: 3420,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    });

    const judge0 = new Judge0ExecutionProvider({
      baseUrl: 'https://judge0-ce.p.rapidapi.com',
      apiKey: 'rapid-key-secret',
      apiHost: 'judge0-ce.p.rapidapi.com',
      timeoutMs: 5000,
      memoryLimitKb: 131072,
    });
    setExecutionProviderForTests(judge0);

    const status = await judge0.getStatus();
    expect(status.configured).toBe(true);
    expect(status.available).toBe(true);
    expect(status.supportedLanguages).toEqual(
      expect.arrayContaining(['javascript', 'typescript', 'python', 'java', 'c', 'cpp', 'go', 'sql'])
    );

    const cases = [
      { lang: 'javascript', code: 'console.log(42)', stdin: '7', expectOut: 'js stdin=7', id: 102 },
      { lang: 'typescript', code: 'const x: number = 1;', stdin: '', expectOut: 'ts typed ok', id: 101 },
      { lang: 'python', code: 'print(input())', stdin: '15', expectOut: 'py sum=15', id: 100 },
      { lang: 'java', code: 'public class Main {}', stdin: '10', expectOut: 'java n=10', id: 91 },
      { lang: 'c', code: 'int main(void){return 0;}', stdin: '5', expectOut: 'c read=5', id: 103 },
      { lang: 'cpp', code: 'int main(){return 0;}', stdin: '9', expectOut: 'cpp read=9', id: 105 },
      { lang: 'go', code: 'package main\nfunc main(){}', stdin: 'hi', expectOut: 'go read=hi', id: 107 },
      { lang: 'sql', code: 'SELECT 1;', stdin: '', expectOut: 'Asha|Systems|94', id: 82 },
    ];

    for (const c of cases) {
      const wsRes = await judge0.executeWorkspace({
        profileId: 'prof-1',
        languageId: c.lang,
        stdin: c.stdin,
        files: [{ path: 'entry', isFolder: false, content: c.code }],
      });
      expect(wsRes.ok).toBe(true);
      expect(wsRes.status).toBe('completed');
      expect(wsRes.stdout).toBe(c.expectOut);
      expect(wsRes.executionTimeSec).toBe(0.014);
      expect(wsRes.memoryKb).toBe(3420);
      expect(submissionsSeen[submissionsSeen.length - 1].language_id).toBe(c.id);
    }

    // executeJavaScript runs instrumented AST code through Judge0 without local eval/vm
    const snippetRes = await executeJavaScript('let a = 2; console.log(a);', [], 'javascript', {
      includeTrace: true,
    });
    expect(snippetRes.ok).toBe(true);
    expect(snippetRes.output).toContain('js stdin=');
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('normalizes Judge0 compilation errors, runtime errors, timeouts, and 502 HTML gateway errors', async () => {
    let scenario: 'compile_error' | 'runtime_error' | 'timed_out' | 'bad_gateway' = 'compile_error';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/languages')) {
        return new Response(JSON.stringify(SAMPLE_JUDGE0_CATALOG), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.endsWith('/config_info')) {
        return new Response(JSON.stringify({ enable_wait_result: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.includes('/submissions') && init?.method === 'POST') {
        if (scenario === 'bad_gateway') {
          return new Response('<html><title>502 Bad Gateway</title></html>', {
            status: 502,
            headers: { 'content-type': 'text/html' },
          });
        }
        if (scenario === 'compile_error') {
          return new Response(
            JSON.stringify({
              status: { id: 6, description: 'Compilation Error' },
              compile_output: b64("main.cpp:4:1: error: expected ';' before 'return'"),
              exit_code: 1,
              time: '0.020',
              memory: 1200,
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        if (scenario === 'runtime_error') {
          return new Response(
            JSON.stringify({
              status: { id: 11, description: 'Runtime Error (NZEC)' },
              stderr: b64('ZeroDivisionError: division by zero'),
              exit_code: 1,
              time: '0.011',
              memory: 4096,
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({
            status: { id: 5, description: 'Time Limit Exceeded' },
            message: b64('CPU time limit exceeded'),
            exit_code: 124,
            time: '5.001',
            memory: 2048,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    });

    const judge0 = new Judge0ExecutionProvider({
      baseUrl: 'https://ce.judge0.com',
      timeoutMs: 5000,
    });
    setExecutionProviderForTests(judge0);

    scenario = 'compile_error';
    const compileRes = await judge0.executeWorkspace({
      profileId: 'p1',
      languageId: 'cpp',
      files: [{ path: 'main.cpp', isFolder: false, content: 'int main(){ return 0 }' }],
    });
    expect(compileRes.ok).toBe(false);
    expect(compileRes.status).toBe('compile_error');
    expect(compileRes.compileOutput).toContain("expected ';'");
    expect(compileRes.runtimeError).toBe('');

    scenario = 'runtime_error';
    const runtimeRes = await judge0.executeWorkspace({
      profileId: 'p1',
      languageId: 'python',
      files: [{ path: 'main.py', isFolder: false, content: 'print(1/0)' }],
    });
    expect(runtimeRes.ok).toBe(false);
    expect(runtimeRes.status).toBe('runtime_error');
    expect(runtimeRes.runtimeError).toContain('ZeroDivisionError');
    expect(runtimeRes.exitCode).toBe(1);

    scenario = 'timed_out';
    const timeoutRes = await judge0.executeWorkspace({
      profileId: 'p1',
      languageId: 'go',
      files: [{ path: 'main.go', isFolder: false, content: 'package main\nfunc main(){ for {} }' }],
    });
    expect(timeoutRes.ok).toBe(false);
    expect(timeoutRes.status).toBe('timed_out');
    expect(timeoutRes.runtimeError).toContain('CPU time limit exceeded');

    scenario = 'bad_gateway';
    const outageRes = await judge0.executeWorkspace({
      profileId: 'p1',
      languageId: 'java',
      files: [{ path: 'Main.java', isFolder: false, content: 'public class Main {}' }],
    });
    expect(outageRes.ok).toBe(false);
    expect(outageRes.executionAvailable).toBe(false);
    expect(outageRes.status).toBe('unavailable');
    expect(outageRes.unavailableReason).toContain('HTTP 502');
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
      return new Response('{}', { status: 404 });
    });

    const provider = new HttpExecutionProvider({
      baseUrl: 'https://runner.example.com',
      apiKey: 'exec-key-123',
      timeoutMs: 4000,
    });
    setExecutionProviderForTests(provider);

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
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('rejects unsupported languages cleanly, throws 503 when unconfigured, and enforces execution rate limit', async () => {
    const instrumented = instrumentJavaScriptForBrowser('for (;;) { break; }');
    expect(instrumented.instrumentedCode).toContain('__trace.loop');

    await expect(executeJavaScript('console.log(1);', [], 'brainfuck')).rejects.toMatchObject({
      status: 400,
      code: 'validation',
    });

    await expect(executeJavaScript('console.log(1);')).rejects.toMatchObject({
      status: 503,
      code: 'execution_provider_unavailable',
    });

    const app = express();
    app.post('/limited', createExecutionRateLimiter(2), (_req, res) => {
      res.json({ ok: true });
    });

    const r1 = await injectApp(app, '/limited', { method: 'POST' });
    const r2 = await injectApp(app, '/limited', { method: 'POST' });
    const r3 = await injectApp(app, '/limited', { method: 'POST' });
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(await r3.json()).toMatchObject({
      error: { code: 'rate_limit_exceeded' },
    });
  });
});
