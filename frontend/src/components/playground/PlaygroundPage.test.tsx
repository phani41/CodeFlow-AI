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

  it('renders without starter templates, supports 22+ languages non-destructively, and surfaces honest Docker unavailability', async () => {
    const aiRequests: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (url.includes('/api/runtimes')) {
        return new Response(
          JSON.stringify({
            dockerAvailable: false,
            dockerVersion: null,
            dockerReason: 'Docker CLI is not installed on host.',
            languages: [
              { id: 'javascript', displayName: 'JavaScript', monacoLanguage: 'javascript', fileExtensions: ['.js'], defaultEntryFile: 'main.js', supportedVersions: ['22'], defaultVersion: '22', dockerImage: 'node:22-alpine', executionMode: 'container', compiled: false, executeCommand: 'node main.js', entryPointRule: '', packageManagers: ['npm'], stdinSupported: true, timeoutMs: 5000, memoryMb: 128, cpus: '0.5', pidsLimit: 64, supportsAstTrace: true },
              { id: 'python', displayName: 'Python', monacoLanguage: 'python', fileExtensions: ['.py'], defaultEntryFile: 'main.py', supportedVersions: ['3.12'], defaultVersion: '3.12', dockerImage: 'python:3.12-alpine', executionMode: 'container', compiled: false, executeCommand: 'python3 main.py', entryPointRule: '', packageManagers: ['pip'], stdinSupported: true, timeoutMs: 6000, memoryMb: 192, cpus: '0.5', pidsLimit: 64, supportsAstTrace: false },
              { id: 'rust', displayName: 'Rust', monacoLanguage: 'rust', fileExtensions: ['.rs'], defaultEntryFile: 'main.rs', supportedVersions: ['1.82'], defaultVersion: '1.82', dockerImage: 'rust:1.82-alpine', executionMode: 'container', compiled: true, executeCommand: '/tmp/app.out', entryPointRule: '', packageManagers: ['cargo'], stdinSupported: true, timeoutMs: 12000, memoryMb: 512, cpus: '1.0', pidsLimit: 64, supportsAstTrace: false },
              { id: 'go', displayName: 'Go', monacoLanguage: 'go', fileExtensions: ['.go'], defaultEntryFile: 'main.go', supportedVersions: ['1.23'], defaultVersion: '1.23', dockerImage: 'golang:1.23-alpine', executionMode: 'container', compiled: true, executeCommand: '/tmp/app.out', entryPointRule: '', packageManagers: ['go'], stdinSupported: true, timeoutMs: 8000, memoryMb: 256, cpus: '0.75', pidsLimit: 64, supportsAstTrace: false },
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
            executionMode: 'container',
            status: 'unavailable',
            unavailableReason: 'Docker CLI is not installed on host.',
            languageId: 'python',
            languageName: 'Python',
            runtimeVersion: '3.12',
            stdout: '',
            stderr: 'Container execution unavailable (Docker CLI is not installed on host.).',
            exitCode: null,
            durationMs: 4,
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
            explanation: 'Analyzed Python script cleanly.',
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
    expect(screen.queryByText(/Array Average Loop/i)).not.toBeInTheDocument();

    const editor = await screen.findByLabelText(/Monaco Editor \(python\)/i);
    expect(editor).toHaveValue('print("ok")');

    // Switching language to Rust preserves current editor code
    const langSelect = screen.getByLabelText(/^Language$/i);
    fireEvent.change(langSelect, { target: { value: 'rust' } });
    expect(screen.getByLabelText(/Monaco Editor \(rust\)/i)).toHaveValue('print("ok")');

    // Run code shows honest Docker unavailable message without simulated output
    fireEvent.click(screen.getByRole('button', { name: /Run Code/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/Container execution unavailable/i).length).toBeGreaterThan(0);
    });

    // Multi-language AI assistant passes active language
    fireEvent.click(screen.getByRole('button', { name: /Analyze Code/i }));
    await waitFor(() => {
      expect(screen.getByText(/Analyzed Python script cleanly\./i)).toBeInTheDocument();
    });
    expect(aiRequests[0].body.language).toBe('Rust');
    expect(fetchSpy).toHaveBeenCalled();
  });
});
