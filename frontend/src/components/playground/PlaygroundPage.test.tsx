import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@monaco-editor/react', () => ({
  default: ({
    value,
    language,
    onChange,
  }: {
    value: string;
    language?: string;
    onChange?: (v: string) => void;
  }) => (
    <textarea
      aria-label={`Monaco Editor (${language ?? 'plaintext'})`}
      data-language={language}
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
    />
  ),
}));

import { PlaygroundPage } from '../../pages/workspace/PlaygroundPage';
import { LANGUAGE_STARTER_TEMPLATES } from '../../data/languageStarters';
import { useAppStore } from '../../store/useAppStore';

describe('Universal Multi-Language Code Playground', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAppStore.getState().resetSessionData();
  });

  it('provides genuine non-JS starter templates per language and resets cleanly', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (url.includes('/api/runtimes')) {
        return new Response(
          JSON.stringify({
            externalProviderConfigured: true,
            externalProviderAvailable: true,
            providerId: 'judge0',
            providerName: 'Judge0 CE',
            providerReason: null,
            browserLanguages: ['html', 'css', 'markdown'],
            supportedExternalLanguages: ['javascript', 'typescript', 'python', 'java', 'c', 'cpp', 'go', 'sql'],
            languages: [
              { id: 'javascript', displayName: 'JavaScript', monacoLanguage: 'javascript', fileExtensions: ['.js'], defaultEntryFile: 'main.js', supportedVersions: ['Node.js 22.08.0'], defaultVersion: 'Node.js 22.08.0', executionMode: 'external-provider', compiled: false, executeCommand: 'node main.js', entryPointRule: '', packageManagers: ['npm'], stdinSupported: true, timeoutMs: 5000, memoryMb: 128, cpus: '0.5', pidsLimit: 64, supportsAstTrace: true, available: true },
              { id: 'python', displayName: 'Python', monacoLanguage: 'python', fileExtensions: ['.py'], defaultEntryFile: 'main.py', supportedVersions: ['3.12.5'], defaultVersion: '3.12.5', executionMode: 'external-provider', compiled: false, executeCommand: 'python3 main.py', entryPointRule: '', packageManagers: ['pip'], stdinSupported: true, timeoutMs: 6000, memoryMb: 192, cpus: '0.5', pidsLimit: 64, supportsAstTrace: false, available: true },
              { id: 'java', displayName: 'Java', monacoLanguage: 'java', fileExtensions: ['.java'], defaultEntryFile: 'Main.java', supportedVersions: ['JDK 17.0.6'], defaultVersion: 'JDK 17.0.6', executionMode: 'external-provider', compiled: true, executeCommand: 'java Main', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 10000, memoryMb: 384, cpus: '1.0', pidsLimit: 64, supportsAstTrace: false, available: true },
              { id: 'c', displayName: 'C', monacoLanguage: 'c', fileExtensions: ['.c'], defaultEntryFile: 'main.c', supportedVersions: ['GCC 14.1.0'], defaultVersion: 'GCC 14.1.0', executionMode: 'external-provider', compiled: true, executeCommand: './a.out', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 8000, memoryMb: 192, cpus: '0.75', pidsLimit: 64, supportsAstTrace: false, available: true },
              { id: 'cpp', displayName: 'C++', monacoLanguage: 'cpp', fileExtensions: ['.cpp'], defaultEntryFile: 'main.cpp', supportedVersions: ['GCC 14.1.0'], defaultVersion: 'GCC 14.1.0', executionMode: 'external-provider', compiled: true, executeCommand: './a.out', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 8000, memoryMb: 256, cpus: '0.75', pidsLimit: 64, supportsAstTrace: false, available: true },
              { id: 'go', displayName: 'Go', monacoLanguage: 'go', fileExtensions: ['.go'], defaultEntryFile: 'main.go', supportedVersions: ['1.23.5'], defaultVersion: '1.23.5', executionMode: 'external-provider', compiled: true, executeCommand: 'go run main.go', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 8000, memoryMb: 256, cpus: '0.75', pidsLimit: 64, supportsAstTrace: false, available: true },
              { id: 'sql', displayName: 'SQL', monacoLanguage: 'sql', fileExtensions: ['.sql'], defaultEntryFile: 'query.sql', supportedVersions: ['SQLite 3.27.2'], defaultVersion: 'SQLite 3.27.2', executionMode: 'external-provider', compiled: false, executeCommand: 'sqlite3', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 5000, memoryMb: 128, cpus: '0.5', pidsLimit: 32, supportsAstTrace: false, available: true },
            ],
            frameworks: [],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.endsWith('/api/workspaces')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ items: [], nextCursor: null, hasMore: false }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });

    render(
      <MemoryRouter>
        <PlaygroundPage />
      </MemoryRouter>
    );

    const jsEditor = await screen.findByLabelText(/Monaco Editor \(javascript\)/i);
    expect(jsEditor).toHaveValue(LANGUAGE_STARTER_TEMPLATES.javascript.code);

    const langSelect = screen.getByLabelText(/^Language$/i);

    fireEvent.change(langSelect, { target: { value: 'python' } });
    const pyEditor = await screen.findByLabelText(/Monaco Editor \(python\)/i);
    expect(pyEditor).toHaveValue(LANGUAGE_STARTER_TEMPLATES.python.code);
    expect(String((pyEditor as HTMLTextAreaElement).value)).toContain('def binary_search');

    fireEvent.change(langSelect, { target: { value: 'java' } });
    const javaEditor = await screen.findByLabelText(/Monaco Editor \(java\)/i);
    expect(String((javaEditor as HTMLTextAreaElement).value)).toContain('public class Main');

    fireEvent.change(langSelect, { target: { value: 'sql' } });
    const sqlEditor = await screen.findByLabelText(/Monaco Editor \(sql\)/i);
    expect(String((sqlEditor as HTMLTextAreaElement).value)).toContain('CREATE TABLE students');

    // Edit code then Reset Code restores genuine language starter
    fireEvent.change(sqlEditor, { target: { value: 'SELECT 999;' } });
    expect(sqlEditor).toHaveValue('SELECT 999;');
    fireEvent.click(screen.getByRole('button', { name: /Reset Code/i }));
    expect(screen.getByLabelText(/Monaco Editor \(sql\)/i)).toHaveValue(
      LANGUAGE_STARTER_TEMPLATES.sql.code
    );
  });

  it('executes via Express, surfaces Output / Compilation Errors / Runtime Errors / metrics, renders HTML/CSS preview, and passes active language to AI', async () => {
    const aiRequests: Array<{ url: string; body: Record<string, unknown> }> = [];
    const execRequests: Array<Record<string, unknown>> = [];
    let nextExecMode: 'unavailable' | 'compile_error' | 'runtime_error' | 'completed' = 'unavailable';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (url.includes('/api/runtimes')) {
        return new Response(
          JSON.stringify({
            externalProviderConfigured: false,
            externalProviderAvailable: false,
            providerId: 'none',
            providerName: 'No External Execution Provider',
            providerReason: 'No external execution provider is configured.',
            browserLanguages: ['html', 'css', 'markdown'],
            supportedExternalLanguages: [],
            languages: [
              { id: 'javascript', displayName: 'JavaScript', monacoLanguage: 'javascript', fileExtensions: ['.js'], defaultEntryFile: 'main.js', supportedVersions: ['Node.js 22.08.0'], defaultVersion: 'Node.js 22.08.0', executionMode: 'external-provider', compiled: false, executeCommand: 'node main.js', entryPointRule: '', packageManagers: ['npm'], stdinSupported: true, timeoutMs: 5000, memoryMb: 128, cpus: '0.5', pidsLimit: 64, supportsAstTrace: true, available: false },
              { id: 'python', displayName: 'Python', monacoLanguage: 'python', fileExtensions: ['.py'], defaultEntryFile: 'main.py', supportedVersions: ['3.12.5'], defaultVersion: '3.12.5', executionMode: 'external-provider', compiled: false, executeCommand: 'python3 main.py', entryPointRule: '', packageManagers: ['pip'], stdinSupported: true, timeoutMs: 6000, memoryMb: 192, cpus: '0.5', pidsLimit: 64, supportsAstTrace: false, available: false },
              { id: 'cpp', displayName: 'C++', monacoLanguage: 'cpp', fileExtensions: ['.cpp'], defaultEntryFile: 'main.cpp', supportedVersions: ['GCC 14.1.0'], defaultVersion: 'GCC 14.1.0', executionMode: 'external-provider', compiled: true, executeCommand: './a.out', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 8000, memoryMb: 256, cpus: '0.75', pidsLimit: 64, supportsAstTrace: false, available: false },
              { id: 'html', displayName: 'HTML', monacoLanguage: 'html', fileExtensions: ['.html'], defaultEntryFile: 'index.html', supportedVersions: ['HTML5 Sandbox Preview'], defaultVersion: 'HTML5 Sandbox Preview', executionMode: 'browser-preview', compiled: false, executeCommand: 'sandbox-iframe', entryPointRule: '', packageManagers: [], stdinSupported: false, timeoutMs: 3000, memoryMb: 64, cpus: '0.25', pidsLimit: 16, supportsAstTrace: false, available: true },
            ],
            frameworks: [],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.endsWith('/api/workspaces')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'proj-1',
                name: 'Systems Lab',
                description: '',
                language: 'python',
                runtimeVersion: '3.12.5',
                framework: null,
                entryFile: 'main.py',
                dependencies: [],
                envVars: [],
                projectConfig: {},
                createdAt: '2026-12-27T12:00:00Z',
                updatedAt: '2026-12-27T12:00:00Z',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('/api/workspaces/proj-1/execute')) {
        const payload = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
        execRequests.push(payload);
        if (payload.language === 'html') {
          return new Response(
            JSON.stringify({
              ok: true,
              runId: 'run-html',
              executionAvailable: true,
              executionMode: 'browser-preview',
              status: 'preview_ready',
              languageId: 'html',
              languageName: 'HTML',
              runtimeVersion: 'HTML5 Sandbox Preview',
              stdout: 'HTML preview updated',
              stderr: '',
              compileOutput: '',
              runtimeError: '',
              exitCode: 0,
              durationMs: 0,
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        if (nextExecMode === 'unavailable') {
          return new Response(
            JSON.stringify({
              ok: false,
              runId: 'run-1',
              executionAvailable: false,
              executionMode: 'external-provider',
              status: 'unavailable',
              unavailableReason: 'Python execution is currently unavailable because no external execution provider is configured.',
              languageId: 'python',
              languageName: 'Python',
              runtimeVersion: '3.12.5',
              stdout: '',
              stderr: 'Execution for Python is currently unavailable.',
              compileOutput: '',
              runtimeError: '',
              exitCode: null,
              durationMs: 2,
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        if (nextExecMode === 'compile_error') {
          return new Response(
            JSON.stringify({
              ok: false,
              runId: 'run-ce',
              executionAvailable: true,
              executionMode: 'external-provider',
              status: 'compile_error',
              statusDescription: 'Compilation Error',
              languageId: 'cpp',
              languageName: 'C++',
              runtimeVersion: 'GCC 14.1.0',
              stdout: '',
              stderr: "main.cpp:2:5: error: expected ';' before '}'",
              compileOutput: "main.cpp:2:5: error: expected ';' before '}'",
              runtimeError: '',
              exitCode: 1,
              durationMs: 44,
              executionTimeSec: 0.012,
              memoryKb: 1850,
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        if (nextExecMode === 'runtime_error') {
          return new Response(
            JSON.stringify({
              ok: false,
              runId: 'run-re',
              executionAvailable: true,
              executionMode: 'external-provider',
              status: 'runtime_error',
              statusDescription: 'Runtime Error (NZEC)',
              languageId: 'python',
              languageName: 'Python',
              runtimeVersion: '3.12.5',
              stdout: '',
              stderr: 'ZeroDivisionError: division by zero',
              compileOutput: '',
              runtimeError: 'ZeroDivisionError: division by zero',
              exitCode: 1,
              durationMs: 25,
              executionTimeSec: 0.008,
              memoryKb: 2400,
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({
            ok: true,
            runId: 'run-ok',
            executionAvailable: true,
            executionMode: 'external-provider',
            status: 'completed',
            statusDescription: 'Accepted',
            languageId: String(payload.language),
            languageName: 'JavaScript',
            runtimeVersion: 'Node.js 22.08.0',
            stdout: `stdin-echo:${payload.stdin}`,
            stderr: '',
            compileOutput: '',
            runtimeError: '',
            exitCode: 0,
            durationMs: 18,
            executionTimeSec: 0.019,
            memoryKb: 10240,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('/api/workspaces/proj-1')) {
        return new Response(
          JSON.stringify({
            id: 'proj-1',
            name: 'Systems Lab',
            description: '',
            language: 'python',
            runtimeVersion: '3.12.5',
            framework: null,
            entryFile: 'main.py',
            dependencies: [],
            envVars: [],
            projectConfig: {},
            createdAt: '2026-12-27T12:00:00Z',
            updatedAt: '2026-12-27T12:00:00Z',
            files: [
              {
                id: 'file-1',
                projectId: 'proj-1',
                path: 'main.py',
                isFolder: false,
                language: 'python',
                content: 'print("ok")',
                createdAt: '2026-12-27T12:00:00Z',
                updatedAt: '2026-12-27T12:00:00Z',
              },
              {
                id: 'file-2',
                projectId: 'proj-1',
                path: 'index.html',
                isFolder: false,
                language: 'html',
                content: '<h1>Live HTML</h1>',
                createdAt: '2026-12-27T12:00:00Z',
                updatedAt: '2026-12-27T12:00:00Z',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('/api/ai/')) {
        const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
        aiRequests.push({ url, body });
        return new Response(
          JSON.stringify({
            mode: 'llm',
            language: body.language,
            explanation: `AI reviewed ${body.language} snippet.`,
            generated_code: body.prompt ? '<h1>AI Generated</h1>' : undefined,
            concepts: ['stdout'],
            suggestions: [],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ items: [], nextCursor: null, hasMore: false }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    });

    render(
      <MemoryRouter>
        <PlaygroundPage />
      </MemoryRouter>
    );

    const editor = await screen.findByLabelText(/Monaco Editor \(python\)/i);
    expect(editor).toHaveValue('print("ok")');

    // 1. Unavailable state never fakes output
    fireEvent.click(screen.getByRole('button', { name: /Run Code/i }));
    await waitFor(() => {
      expect(
        screen.getAllByText(/Python execution is currently unavailable/i).length
      ).toBeGreaterThan(0);
    });

    // 2. Compilation Error tab displays C++ compile diagnostic
    const langSelect = screen.getByLabelText(/^Language$/i);
    fireEvent.change(langSelect, { target: { value: 'cpp' } });
    nextExecMode = 'compile_error';
    fireEvent.click(screen.getByRole('button', { name: /Run Code/i }));
    await waitFor(() => {
      expect(screen.getByText(/expected ';' before/i)).toBeInTheDocument();
    });

    // 3. Runtime Error tab displays Python exception
    fireEvent.change(langSelect, { target: { value: 'python' } });
    nextExecMode = 'runtime_error';
    fireEvent.click(screen.getByRole('button', { name: /Run Code/i }));
    await waitFor(() => {
      expect(screen.getByText(/ZeroDivisionError: division by zero/i)).toBeInTheDocument();
    });

    // 4. Execution via Express with stdin + executionTimeSec + memoryKb telemetry
    fireEvent.click(screen.getByRole('button', { name: /Input \(stdin\)/i }));
    const stdinBox = screen.getByLabelText(/Standard input \(stdin\)/i);
    fireEvent.change(stdinBox, { target: { value: '42' } });
    fireEvent.change(langSelect, { target: { value: 'javascript' } });
    nextExecMode = 'completed';
    fireEvent.click(screen.getByRole('button', { name: /Run Code/i }));
    await waitFor(() => {
      expect(screen.getByText(/stdin-echo:42/i)).toBeInTheDocument();
      expect(screen.getByText(/0\.019s/i)).toBeInTheDocument();
      expect(screen.getByText(/10240 KB/i)).toBeInTheDocument();
    });
    expect(execRequests[execRequests.length - 1].stdin).toBe('42');

    // 5. HTML browser Web Preview renders sandboxed iframe
    fireEvent.change(langSelect, { target: { value: 'html' } });
    fireEvent.click(screen.getByRole('button', { name: /Run Code/i }));
    await waitFor(() => {
      const iframe = screen.getByTitle(/Sandboxed Web Preview/i);
      expect(iframe).toHaveAttribute('sandbox', 'allow-scripts');
      expect(iframe.getAttribute('srcdoc')).toContain('<h1>Live HTML</h1>');
    });

    // 6. AI Assistant passes active language for Debug, Optimize, Compare, Generate Code
    fireEvent.click(screen.getByRole('button', { name: /Debug Code/i }));
    await waitFor(() => {
      expect(screen.getByText(/AI reviewed HTML snippet\./i)).toBeInTheDocument();
    });
    expect(aiRequests[0].url).toContain('/api/ai/debug');
    expect(aiRequests[0].body.language).toBe('HTML');

    fireEvent.click(screen.getByRole('button', { name: /Generate$/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Apply to Editor/i })).toBeInTheDocument();
    });
    expect(aiRequests[1].url).toContain('/api/ai/generate-code');
  });
});
