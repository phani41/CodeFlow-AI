import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import {
  resolveFrameworkConfig,
  resolveLanguageRuntime,
  type LanguageExecutionMode,
  type PackageManagerId,
} from '../config/runtimes.js';
import type { ExecutionResult } from '../types.js';
import { redactSecretValues } from '../utils/secretBox.js';
import { Judge0ExecutionProvider } from './judge0Provider.js';

const MAX_STREAM_BYTES = 512_000;

export interface WorkspaceFileEntry {
  path: string;
  isFolder: boolean;
  content: string;
}

export interface ExecutionProviderStatus {
  configured: boolean;
  available: boolean;
  providerId: string;
  providerName: string;
  supportedLanguages: string[];
  reason: string | null;
}

export interface ProviderCodeExecutionRequest {
  languageId: string;
  code: string;
  input?: unknown[];
  stdin?: string;
  timeoutMs?: number;
}

export interface ProviderWorkspaceExecutionRequest {
  profileId: string;
  runId?: string;
  languageId: string;
  runtimeVersion?: string;
  framework?: string | null;
  entryFile?: string;
  files: WorkspaceFileEntry[];
  stdin?: string;
  envMap?: Record<string, string>;
  secretsToRedact?: string[];
  compilerArgs?: string[];
}

export interface WorkspaceExecutionOutput {
  ok: boolean;
  runId: string;
  executionAvailable: boolean;
  executionMode: LanguageExecutionMode;
  status:
    | 'completed'
    | 'compile_error'
    | 'runtime_error'
    | 'timed_out'
    | 'stopped'
    | 'unavailable'
    | 'preview_ready'
    | 'editor_only';
  statusDescription?: string;
  unavailableReason?: string;
  providerId?: string;
  languageId: string;
  languageName: string;
  runtimeVersion: string;
  framework?: string | null;
  stdout: string;
  stderr: string;
  compileOutput: string;
  runtimeError: string;
  exitCode: number | null;
  durationMs: number;
  executionTimeSec?: number | null;
  memoryKb?: number | null;
  commandSummary?: string;
}

export interface ProviderDependencyInstallRequest {
  languageId: string;
  runtimeVersion?: string;
  manager: PackageManagerId;
  packageName: string;
  version?: string;
}

export interface DependencyInstallOutput {
  ok: boolean;
  available: boolean;
  manager: PackageManagerId;
  packageName: string;
  version?: string;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  unavailableReason?: string;
}

export interface ExecutionProvider {
  readonly id: string;
  readonly displayName: string;
  getStatus(): Promise<ExecutionProviderStatus>;
  supportsLanguage(languageId: string): Promise<boolean>;
  executeCode(request: ProviderCodeExecutionRequest): Promise<ExecutionResult>;
  executeWorkspace(request: ProviderWorkspaceExecutionRequest): Promise<WorkspaceExecutionOutput>;
  stopExecution(profileId: string, runId: string): Promise<boolean>;
  installDependency(request: ProviderDependencyInstallRequest): Promise<DependencyInstallOutput>;
}

export function sanitizeRelativePath(relPath: string): string {
  const normalized = relPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!normalized || normalized.includes('..') || normalized.includes('\0')) {
    throw new Error(`Unsafe workspace file path rejected: ${relPath}`);
  }
  return normalized;
}

export function validateWorkspaceFiles(files: WorkspaceFileEntry[]): WorkspaceFileEntry[] {
  return files.map((file) => ({
    ...file,
    path: sanitizeRelativePath(file.path),
  }));
}

export function buildStaticModeResponse(
  request: ProviderWorkspaceExecutionRequest,
  runId: string,
  startedAt: number,
  providerId: string
): WorkspaceExecutionOutput | null {
  const runtime = resolveLanguageRuntime(request.languageId);
  if (!runtime) {
    return {
      ok: false,
      runId,
      executionAvailable: false,
      executionMode: 'editor-only',
      status: 'unavailable',
      unavailableReason: `Unsupported language identifier: ${request.languageId}`,
      providerId,
      languageId: request.languageId,
      languageName: request.languageId,
      runtimeVersion: request.runtimeVersion || 'default',
      framework: request.framework ?? null,
      stdout: '',
      stderr: `Unsupported language runtime: ${request.languageId}`,
      compileOutput: '',
      runtimeError: '',
      exitCode: null,
      durationMs: Date.now() - startedAt,
    };
  }

  const resolvedVersion =
    request.runtimeVersion && runtime.supportedVersions.includes(request.runtimeVersion)
      ? request.runtimeVersion
      : runtime.defaultVersion;

  if (runtime.executionMode === 'editor-only') {
    return {
      ok: true,
      runId,
      executionAvailable: false,
      executionMode: 'editor-only',
      status: 'editor_only',
      unavailableReason: runtime.notes || `${runtime.displayName} is edited and validated in Monaco only.`,
      providerId,
      languageId: runtime.id,
      languageName: runtime.displayName,
      runtimeVersion: resolvedVersion,
      framework: request.framework ?? null,
      stdout: '',
      stderr: '',
      compileOutput: '',
      runtimeError: '',
      exitCode: 0,
      durationMs: Date.now() - startedAt,
    };
  }

  if (runtime.executionMode === 'browser-preview') {
    return {
      ok: true,
      runId,
      executionAvailable: true,
      executionMode: 'browser-preview',
      status: 'preview_ready',
      statusDescription: 'Preview Ready',
      providerId: 'browser-preview',
      languageId: runtime.id,
      languageName: runtime.displayName,
      runtimeVersion: resolvedVersion,
      framework: request.framework ?? null,
      stdout: `${runtime.displayName} files are ready for sandboxed Web Preview rendering.`,
      stderr: '',
      compileOutput: '',
      runtimeError: '',
      exitCode: 0,
      durationMs: Date.now() - startedAt,
    };
  }

  const fw = resolveFrameworkConfig(request.framework);
  if (fw) {
    const hasConfigFile = request.files.some(
      (f) => !f.isFolder && sanitizeRelativePath(f.path).toLowerCase() === fw.configFile.toLowerCase()
    );
    if (!hasConfigFile) {
      return {
        ok: false,
        runId,
        executionAvailable: false,
        executionMode: runtime.executionMode,
        status: 'unavailable',
        unavailableReason: `Framework ${fw.name} requires ${fw.configFile} in the workspace and ${fw.runtimeRequirement}.`,
        providerId,
        languageId: runtime.id,
        languageName: runtime.displayName,
        runtimeVersion: resolvedVersion,
        framework: fw.id,
        stdout: '',
        stderr: `Missing framework configuration file "${fw.configFile}" required by ${fw.name}.`,
        compileOutput: '',
        runtimeError: '',
        exitCode: null,
        durationMs: Date.now() - startedAt,
      };
    }
  }

  return null;
}

/**
 * Default execution provider when no Judge0 / external runner URL is configured.
 * Guarantees arbitrary user code is never executed directly on the Express host
 * and returns honest, explicit unavailability for unconfigured runtimes.
 */
export class UnavailableExecutionProvider implements ExecutionProvider {
  readonly id = 'none';
  readonly displayName = 'No Execution Provider Configured';

  async getStatus(): Promise<ExecutionProviderStatus> {
    return {
      configured: false,
      available: false,
      providerId: this.id,
      providerName: this.displayName,
      supportedLanguages: [],
      reason:
        'No backend execution provider (such as Judge0 CE) is configured. HTML and CSS use browser preview; configure JUDGE0_API_URL to execute code runtimes.',
    };
  }

  async supportsLanguage(_languageId: string): Promise<boolean> {
    return false;
  }

  async executeCode(request: ProviderCodeExecutionRequest): Promise<ExecutionResult> {
    const runtime = resolveLanguageRuntime(request.languageId);
    const label = runtime?.displayName ?? request.languageId;
    return {
      ok: false,
      status: 'unavailable',
      output: '',
      error: `${label} execution is currently unavailable because no Judge0 / external execution provider is configured.`,
      compileOutput: '',
      runtimeError: '',
      trace: [],
      truncated: false,
    };
  }

  async executeWorkspace(request: ProviderWorkspaceExecutionRequest): Promise<WorkspaceExecutionOutput> {
    const startedAt = Date.now();
    const runId = request.runId || `run_${randomUUID()}`;
    validateWorkspaceFiles(request.files);

    const staticResponse = buildStaticModeResponse(request, runId, startedAt, this.id);
    if (staticResponse) return staticResponse;

    const runtime = resolveLanguageRuntime(request.languageId)!;
    const resolvedVersion =
      request.runtimeVersion && runtime.supportedVersions.includes(request.runtimeVersion)
        ? request.runtimeVersion
        : runtime.defaultVersion;
    const fw = resolveFrameworkConfig(request.framework);

    const unavailableReason = `${runtime.displayName} execution is currently unavailable because no Judge0 / external execution provider is configured.`;
    const stderr = `Execution for ${runtime.displayName} is currently unavailable. Configure JUDGE0_API_URL (and JUDGE0_API_KEY if required) on the backend to enable ${runtime.displayName} execution.`;

    return {
      ok: false,
      runId,
      executionAvailable: false,
      executionMode: runtime.executionMode,
      status: 'unavailable',
      statusDescription: 'Runtime Unavailable',
      unavailableReason,
      providerId: this.id,
      languageId: runtime.id,
      languageName: runtime.displayName,
      runtimeVersion: resolvedVersion,
      framework: fw?.id ?? request.framework ?? null,
      stdout: '',
      stderr,
      compileOutput: '',
      runtimeError: '',
      exitCode: null,
      durationMs: Date.now() - startedAt,
    };
  }

  async stopExecution(_profileId: string, _runId: string): Promise<boolean> {
    return false;
  }

  async installDependency(request: ProviderDependencyInstallRequest): Promise<DependencyInstallOutput> {
    const startedAt = Date.now();
    const runtime = resolveLanguageRuntime(request.languageId);
    if (!runtime || !runtime.packageManagers.includes(request.manager)) {
      return {
        ok: false,
        available: false,
        manager: request.manager,
        packageName: request.packageName,
        version: request.version,
        stdout: '',
        stderr: `Package manager "${request.manager}" is not supported for ${request.languageId}.`,
        exitCode: null,
        durationMs: Date.now() - startedAt,
        unavailableReason: 'Unsupported package manager for selected runtime.',
      };
    }

    return {
      ok: false,
      available: false,
      manager: request.manager,
      packageName: request.packageName,
      version: request.version,
      stdout: '',
      stderr:
        'No external execution provider is configured. Dependency metadata was saved to your project manifest without remote package installation.',
      exitCode: null,
      durationMs: Date.now() - startedAt,
      unavailableReason: 'No external execution provider configured for dependency installation.',
    };
  }
}

interface ActiveExternalRun {
  profileId: string;
  controller: AbortController;
}

/**
 * Generic external HTTP execution provider adapter for custom sandbox runners.
 */
export class HttpExecutionProvider implements ExecutionProvider {
  readonly id = 'external-http';
  readonly displayName = 'External HTTP Execution Provider';

  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly activeRuns = new Map<string, ActiveExternalRun>();

  constructor(options: { baseUrl: string; apiKey?: string; timeoutMs?: number }) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiKey = options.apiKey ?? '';
    this.timeoutMs = options.timeoutMs ?? 5000;
  }

  private headers(): Record<string, string> {
    const headers: Record<string, string> = {
      'content-type': 'application/json',
    };
    if (this.apiKey) {
      headers['authorization'] = `Bearer ${this.apiKey}`;
      headers['x-execution-key'] = this.apiKey;
    }
    return headers;
  }

  async getStatus(): Promise<ExecutionProviderStatus> {
    if (!this.baseUrl) {
      return {
        configured: false,
        available: false,
        providerId: this.id,
        providerName: this.displayName,
        supportedLanguages: [],
        reason: 'EXECUTION_PROVIDER_URL is not configured.',
      };
    }

    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        headers: this.headers(),
        signal: AbortSignal.timeout(2500),
      });
      if (!response.ok) {
        return {
          configured: true,
          available: false,
          providerId: this.id,
          providerName: this.displayName,
          supportedLanguages: [],
          reason: `External execution provider health check returned HTTP ${response.status}.`,
        };
      }
      const data = (await response.json().catch(() => ({}))) as {
        available?: boolean;
        supportedLanguages?: unknown;
        providerName?: string;
        reason?: string;
      };
      const supportedLanguages = Array.isArray(data.supportedLanguages)
        ? data.supportedLanguages.map((item) => String(item).toLowerCase())
        : [];
      const available = data.available !== false;
      return {
        configured: true,
        available,
        providerId: this.id,
        providerName: data.providerName || this.displayName,
        supportedLanguages,
        reason: available ? null : data.reason || 'External execution provider reported unavailable.',
      };
    } catch (error) {
      return {
        configured: true,
        available: false,
        providerId: this.id,
        providerName: this.displayName,
        supportedLanguages: [],
        reason:
          error instanceof Error
            ? `External execution provider unreachable: ${error.message}`
            : 'External execution provider unreachable.',
      };
    }
  }

  async supportsLanguage(languageId: string): Promise<boolean> {
    const runtime = resolveLanguageRuntime(languageId);
    const normalizedId = runtime?.id ?? languageId.trim().toLowerCase();
    const status = await this.getStatus();
    if (!status.available) return false;
    return status.supportedLanguages.length === 0 || status.supportedLanguages.includes(normalizedId);
  }

  async executeCode(request: ProviderCodeExecutionRequest): Promise<ExecutionResult> {
    if (!this.baseUrl) {
      return {
        ok: false,
        status: 'unavailable',
        output: '',
        error: 'EXECUTION_PROVIDER_URL is not configured.',
        compileOutput: '',
        runtimeError: '',
        trace: [],
        truncated: false,
      };
    }

    try {
      const response = await fetch(`${this.baseUrl}/execute/snippet`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({
          languageId: request.languageId,
          code: request.code,
          input: request.input ?? [],
          stdin: request.stdin ?? '',
          timeoutMs: request.timeoutMs ?? this.timeoutMs,
        }),
        signal: AbortSignal.timeout((request.timeoutMs ?? this.timeoutMs) + 1500),
      });

      const body = (await response.json().catch(() => null)) as Partial<ExecutionResult> & {
        error?: string;
        detail?: string;
      } | null;

      if (!response.ok || !body) {
        return {
          ok: false,
          status: 'unavailable',
          output: '',
          error: body?.error || body?.detail || `External execution provider failed (${response.status}).`,
          compileOutput: '',
          runtimeError: '',
          trace: [],
          truncated: false,
        };
      }

      return {
        ok: Boolean(body.ok),
        status: body.status ?? (body.ok ? 'completed' : 'runtime_error'),
        output: String(body.output ?? ''),
        ...(body.error ? { error: String(body.error) } : {}),
        compileOutput: String(body.compileOutput ?? ''),
        runtimeError: String(body.runtimeError ?? ''),
        executionTimeSec: body.executionTimeSec ?? null,
        memoryKb: body.memoryKb ?? null,
        trace: Array.isArray(body.trace) ? body.trace : [],
        truncated: Boolean(body.truncated),
      };
    } catch (error) {
      return {
        ok: false,
        status: 'unavailable',
        output: '',
        error:
          error instanceof Error
            ? `External execution provider request failed: ${error.message}`
            : 'External execution provider request failed.',
        compileOutput: '',
        runtimeError: '',
        trace: [],
        truncated: false,
      };
    }
  }

  async executeWorkspace(request: ProviderWorkspaceExecutionRequest): Promise<WorkspaceExecutionOutput> {
    const startedAt = Date.now();
    const runId = request.runId || `run_${randomUUID()}`;
    const safeFiles = validateWorkspaceFiles(request.files);

    const staticResponse = buildStaticModeResponse(request, runId, startedAt, this.id);
    if (staticResponse) return staticResponse;

    const runtime = resolveLanguageRuntime(request.languageId)!;
    const resolvedVersion =
      request.runtimeVersion && runtime.supportedVersions.includes(request.runtimeVersion)
        ? request.runtimeVersion
        : runtime.defaultVersion;
    const fw = resolveFrameworkConfig(request.framework);
    const secrets = request.secretsToRedact ?? [];

    if (!this.baseUrl) {
      return {
        ok: false,
        runId,
        executionAvailable: false,
        executionMode: runtime.executionMode,
        status: 'unavailable',
        unavailableReason: 'EXECUTION_PROVIDER_URL is not configured.',
        providerId: this.id,
        languageId: runtime.id,
        languageName: runtime.displayName,
        runtimeVersion: resolvedVersion,
        framework: fw?.id ?? request.framework ?? null,
        stdout: '',
        stderr: 'External execution provider URL is missing.',
        compileOutput: '',
        runtimeError: '',
        exitCode: null,
        durationMs: Date.now() - startedAt,
      };
    }

    const nonFolderFiles = safeFiles.filter((f) => !f.isFolder);
    if (nonFolderFiles.length === 0) {
      return {
        ok: false,
        runId,
        executionAvailable: true,
        executionMode: runtime.executionMode,
        status: 'runtime_error',
        providerId: this.id,
        languageId: runtime.id,
        languageName: runtime.displayName,
        runtimeVersion: resolvedVersion,
        framework: fw?.id ?? null,
        stdout: '',
        stderr: 'Workspace has no executable files. Create an entry file first.',
        compileOutput: '',
        runtimeError: 'Workspace has no executable files. Create an entry file first.',
        exitCode: 1,
        durationMs: Date.now() - startedAt,
      };
    }

    const entryFile =
      request.entryFile && nonFolderFiles.some((f) => f.path === sanitizeRelativePath(request.entryFile!))
        ? sanitizeRelativePath(request.entryFile)
        : nonFolderFiles[0].path;

    const controller = new AbortController();
    this.activeRuns.set(runId, { profileId: request.profileId, controller });
    const timeoutHandle = setTimeout(() => controller.abort(new Error('timeout')), runtime.timeoutMs + 2000);

    try {
      const response = await fetch(`${this.baseUrl}/execute/workspace`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({
          runId,
          languageId: runtime.id,
          runtimeVersion: resolvedVersion,
          framework: fw?.id ?? request.framework ?? null,
          entryFile,
          files: safeFiles,
          stdin: request.stdin ?? '',
          envMap: request.envMap ?? {},
          compilerArgs: request.compilerArgs ?? [],
          timeoutMs: runtime.timeoutMs,
        }),
        signal: controller.signal,
      });

      const body = (await response.json().catch(() => null)) as Partial<WorkspaceExecutionOutput> & {
        detail?: string;
      } | null;

      if (!response.ok || !body) {
        const message = body?.stderr || body?.unavailableReason || body?.detail || `HTTP ${response.status}`;
        return {
          ok: false,
          runId,
          executionAvailable: false,
          executionMode: runtime.executionMode,
          status: 'unavailable',
          unavailableReason: redactSecretValues(String(message), secrets),
          providerId: this.id,
          languageId: runtime.id,
          languageName: runtime.displayName,
          runtimeVersion: resolvedVersion,
          framework: fw?.id ?? null,
          stdout: '',
          stderr: redactSecretValues(String(message), secrets),
          compileOutput: '',
          runtimeError: '',
          exitCode: null,
          durationMs: Date.now() - startedAt,
        };
      }

      const cleanOut = redactSecretValues(String(body.stdout ?? '').slice(0, MAX_STREAM_BYTES), secrets);
      const cleanErr = redactSecretValues(String(body.stderr ?? '').slice(0, MAX_STREAM_BYTES), secrets);
      const cleanCompile = redactSecretValues(String(body.compileOutput ?? '').slice(0, MAX_STREAM_BYTES), secrets);
      const cleanRuntime = redactSecretValues(String(body.runtimeError ?? '').slice(0, MAX_STREAM_BYTES), secrets);

      return {
        ok: Boolean(body.ok),
        runId,
        executionAvailable: body.executionAvailable ?? true,
        executionMode: runtime.executionMode,
        status: body.status ?? (body.ok ? 'completed' : 'runtime_error'),
        statusDescription: body.statusDescription,
        ...(body.unavailableReason
          ? { unavailableReason: redactSecretValues(String(body.unavailableReason), secrets) }
          : {}),
        providerId: this.id,
        languageId: runtime.id,
        languageName: runtime.displayName,
        runtimeVersion: resolvedVersion,
        framework: fw?.id ?? null,
        stdout: cleanOut,
        stderr: cleanErr,
        compileOutput: cleanCompile,
        runtimeError: cleanRuntime,
        exitCode: body.exitCode ?? (body.ok ? 0 : 1),
        durationMs: typeof body.durationMs === 'number' ? body.durationMs : Date.now() - startedAt,
        executionTimeSec: body.executionTimeSec ?? null,
        memoryKb: body.memoryKb ?? null,
        ...(body.commandSummary ? { commandSummary: body.commandSummary } : {}),
      };
    } catch (error) {
      const isAbort = error instanceof Error && (error.name === 'AbortError' || error.message === 'timeout');
      return {
        ok: false,
        runId,
        executionAvailable: isAbort,
        executionMode: runtime.executionMode,
        status: isAbort ? 'timed_out' : 'unavailable',
        unavailableReason: isAbort
          ? undefined
          : error instanceof Error
          ? `External execution provider unreachable: ${error.message}`
          : 'External execution provider unreachable.',
        providerId: this.id,
        languageId: runtime.id,
        languageName: runtime.displayName,
        runtimeVersion: resolvedVersion,
        framework: fw?.id ?? null,
        stdout: '',
        stderr: isAbort
          ? `External execution exceeded ${runtime.timeoutMs}ms time limit.`
          : redactSecretValues(
              error instanceof Error ? error.message : 'External execution provider unreachable.',
              secrets
            ),
        compileOutput: '',
        runtimeError: isAbort ? `External execution exceeded ${runtime.timeoutMs}ms time limit.` : '',
        exitCode: null,
        durationMs: Date.now() - startedAt,
      };
    } finally {
      clearTimeout(timeoutHandle);
      this.activeRuns.delete(runId);
    }
  }

  async stopExecution(profileId: string, runId: string): Promise<boolean> {
    const active = this.activeRuns.get(runId);
    if (!active || active.profileId !== profileId) {
      return false;
    }
    active.controller.abort(new Error('stopped'));
    if (this.baseUrl) {
      void fetch(`${this.baseUrl}/execute/stop`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ runId }),
        signal: AbortSignal.timeout(1500),
      }).catch(() => {
        // Ignore remote stop errors after local abort
      });
    }
    return true;
  }

  async installDependency(request: ProviderDependencyInstallRequest): Promise<DependencyInstallOutput> {
    const startedAt = Date.now();
    const runtime = resolveLanguageRuntime(request.languageId);
    if (!runtime || !runtime.packageManagers.includes(request.manager)) {
      return {
        ok: false,
        available: false,
        manager: request.manager,
        packageName: request.packageName,
        version: request.version,
        stdout: '',
        stderr: `Package manager "${request.manager}" is not supported for ${request.languageId}.`,
        exitCode: null,
        durationMs: Date.now() - startedAt,
        unavailableReason: 'Unsupported package manager for selected runtime.',
      };
    }

    if (!this.baseUrl) {
      return {
        ok: false,
        available: false,
        manager: request.manager,
        packageName: request.packageName,
        version: request.version,
        stdout: '',
        stderr: 'EXECUTION_PROVIDER_URL is not configured.',
        exitCode: null,
        durationMs: Date.now() - startedAt,
        unavailableReason: 'External execution provider URL is missing.',
      };
    }

    try {
      const response = await fetch(`${this.baseUrl}/dependencies/install`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(30_000),
      });
      const body = (await response.json().catch(() => null)) as Partial<DependencyInstallOutput> | null;
      if (!response.ok || !body) {
        return {
          ok: false,
          available: false,
          manager: request.manager,
          packageName: request.packageName,
          version: request.version,
          stdout: '',
          stderr: body?.stderr || `External dependency install failed (${response.status}).`,
          exitCode: null,
          durationMs: Date.now() - startedAt,
          unavailableReason: body?.unavailableReason || `HTTP ${response.status}`,
        };
      }
      return {
        ok: Boolean(body.ok),
        available: body.available ?? true,
        manager: request.manager,
        packageName: request.packageName,
        version: request.version,
        stdout: String(body.stdout ?? ''),
        stderr: String(body.stderr ?? ''),
        exitCode: body.exitCode ?? (body.ok ? 0 : 1),
        durationMs: typeof body.durationMs === 'number' ? body.durationMs : Date.now() - startedAt,
        ...(body.unavailableReason ? { unavailableReason: body.unavailableReason } : {}),
      };
    } catch (error) {
      return {
        ok: false,
        available: false,
        manager: request.manager,
        packageName: request.packageName,
        version: request.version,
        stdout: '',
        stderr: error instanceof Error ? error.message : 'External dependency installation failed.',
        exitCode: null,
        durationMs: Date.now() - startedAt,
        unavailableReason: 'External execution provider unreachable.',
      };
    }
  }
}

let customProviderOverride: ExecutionProvider | null = null;

export function setExecutionProviderForTests(provider: ExecutionProvider | null): void {
  customProviderOverride = provider;
}

export function getExecutionProvider(): ExecutionProvider {
  if (customProviderOverride) return customProviderOverride;

  const mode = env.EXECUTION_PROVIDER;
  const judge0Url = env.JUDGE0_API_URL || (mode === 'judge0' ? env.EXECUTION_PROVIDER_URL : '');

  if (mode === 'none') {
    return new UnavailableExecutionProvider();
  }

  if (mode === 'judge0' || (mode === 'auto' && judge0Url)) {
    if (!judge0Url) {
      return new UnavailableExecutionProvider();
    }
    return new Judge0ExecutionProvider({
      baseUrl: judge0Url,
      apiKey: env.JUDGE0_API_KEY,
      apiHost: env.JUDGE0_API_HOST,
      authHeader: env.JUDGE0_AUTH_HEADER,
      timeoutMs: env.EXECUTION_TIMEOUT_MS,
      memoryLimitKb: env.EXECUTION_MEMORY_LIMIT_KB,
    });
  }

  if ((mode === 'external-http' || mode === 'auto') && env.EXECUTION_PROVIDER_URL) {
    return new HttpExecutionProvider({
      baseUrl: env.EXECUTION_PROVIDER_URL,
      apiKey: env.EXECUTION_PROVIDER_API_KEY,
      timeoutMs: env.EXECUTION_TIMEOUT_MS,
    });
  }

  return new UnavailableExecutionProvider();
}
