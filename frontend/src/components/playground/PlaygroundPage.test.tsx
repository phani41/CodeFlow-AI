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
import { useAppStore } from '../../store/useAppStore';

describe('Universal Multi-Language Code Playground', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAppStore.getState().resetSessionData();
  });

  it('runs JavaScript safely in browser sandbox, previews HTML/CSS/JS, and shows unavailable for external languages', async () => {
    const aiRequests: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (url.includes('/api/runtimes')) {
        return new Response(
          JSON.stringify({
            externalProviderConfigured: false,
            externalProviderAvailable: false,
            providerId: 'none',
            providerName: 'No External Execution Provider',
            providerReason: 'No external execution provider is configured.',
            browserLanguages: ['javascript', 'html', 'css', 'markdown'],
            supportedExternalLanguages: [],
            languages: [
              { id: 'javascript', displayName: 'JavaScript', monacoLanguage: 'javascript', fileExtensions: ['.js'], defaultEntryFile: 'main.js', supportedVersions: ['ES2024 (Browser Sandbox)'], defaultVersion: 'ES2024 (Browser Sandbox)', executionMode: 'browser-sandbox', compiled: false, executeCommand: 'browser-sandbox main.js', entryPointRule: '', packageManagers: ['npm'], stdinSupported: true, timeoutMs: 5000, memoryMb: 128, cpus: '0.5', pidsLimit: 64, supportsAstTrace: true, available: true },
              { id: 'python', displayName: 'Python', monacoLanguage: 'python', fileExtensions: ['.py'], defaultEntryFile: 'main.py', supportedVersions: ['3.12'], defaultVersion: '3.12', executionMode: 'external-provider', compiled: false, executeCommand: 'python3 main.py', entryPointRule: '', packageManagers: ['pip'], stdinSupported: true, timeoutMs: 6000, memoryMb: 192, cpus: '0.5', pidsLimit: 64, supportsAstTrace: false, available: false },
              { id: 'rust', displayName: 'Rust', monacoLanguage: 'rust', fileExtensions: ['.rs'], defaultEntryFile: 'main.rs', supportedVersions: ['1.82'], defaultVersion: '1.82', executionMode: 'external-provider', compiled: true, executeCommand: '/tmp/app.out', entryPointRule: '', packageManagers: ['cargo'], stdinSupported: true, timeoutMs: 12000, memoryMb: 512, cpus: '1.0', pidsLimit: 64, supportsAstTrace: false, available: false },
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
                runtimeVersion: '3.12',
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
            runtimeVersion: '3.12',
            stdout: '',
            stderr: 'Execution for Python is currently unavailable.',
            exitCode: null,
            durationMs: 2,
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
            runtimeVersion: '3.12',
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
      if (url.includes('/api/execute/instrument')) {
        const body = JSON.parse(String(init?.body || '{}')) as { code: string };
        return new Response(
          JSON.stringify({ instrumentedCode: body.code, concepts: ['variables'] }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('/api/sessions') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            session: { id: 'sess-1', title: 'Run', kind: 'Playground', language: 'JavaScript', code: '', executionStatus: 'Completed', createdAt: '2026-12-27T12:00:00Z' },
          }),
          { status: 201, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('/api/ai/')) {
        const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
        aiRequests.push({ url, body });
        return new Response(
          JSON.stringify({
            mode: 'llm',
            explanation: 'Analyzed snippet cleanly.',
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

    expect(screen.queryByText(/Starter Templates/i)).not.toBeInTheDocument();

    const editor = await screen.findByLabelText(/Monaco Editor \(python\)/i);
    expect(editor).toHaveValue('print("ok")');

    // Run Python shows honest external-provider unavailability without fake output
    fireEvent.click(screen.getByRole('button', { name: /Run Code/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/Execution for Python is currently unavailable/i).length).toBeGreaterThan(0);
    });

    // Switch language to Rust non-destructively (preserves editor code)
    const langSelect = screen.getByLabelText(/^Language$/i);
    fireEvent.change(langSelect, { target: { value: 'rust' } });
    expect(screen.getByLabelText(/Monaco Editor \(rust\)/i)).toHaveValue('print("ok")');

    // Switch to JavaScript and execute safely in browser sandbox
    fireEvent.change(langSelect, { target: { value: 'javascript' } });
    const jsEditor = screen.getByLabelText(/Monaco Editor \(javascript\)/i);
    fireEvent.change(jsEditor, { target: { value: 'console.log("browser-ok", 2 + 3);' } });
    fireEvent.click(screen.getByRole('button', { name: /Run Code/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/browser-ok 5/i).length).toBeGreaterThan(0);
    });

    // Switch to HTML and open Web Preview
    fireEvent.change(langSelect, { target: { value: 'html' } });
    fireEvent.click(screen.getByRole('button', { name: /Run Code/i }));
    await waitFor(() => {
      const iframe = screen.getByTitle(/Sandboxed Web Preview/i);
      expect(iframe).toHaveAttribute('sandbox', 'allow-scripts');
      expect(iframe.getAttribute('srcdoc')).toContain('<h1>Live HTML</h1>');
    });

    // Multi-language AI assistant passes active language
    fireEvent.click(screen.getByRole('button', { name: /Analyze Code/i }));
    await waitFor(() => {
      expect(screen.getByText(/Analyzed snippet cleanly\./i)).toBeInTheDocument();
    });
    expect(aiRequests[0].body.language).toBe('HTML');
    expect(fetchSpy).toHaveBeenCalled();
  });
});
