import { randomUUID } from 'node:crypto';
import {
  LANGUAGE_RUNTIMES,
  resolveFrameworkConfig,
  resolveLanguageRuntime,
} from '../config/runtimes.js';
import type { ExecutionResult } from '../types.js';
import { redactSecretValues } from '../utils/secretBox.js';
import {
  buildStaticModeResponse,
  sanitizeRelativePath,
  validateWorkspaceFiles,
  type DependencyInstallOutput,
  type ExecutionProvider,
  type ExecutionProviderStatus,
  type ProviderCodeExecutionRequest,
  type ProviderDependencyInstallRequest,
  type ProviderWorkspaceExecutionRequest,
  type WorkspaceExecutionOutput,
  type WorkspaceFileEntry,
} from './executionProvider.js';

interface Judge0LanguageEntry {
  id: number;
  name: string;
}

interface Judge0SubmissionPayload {
  token?: string;
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
  exit_code?: number | null;
  status?: {
    id?: number;
    description?: string;
  };
}

interface CachedJudge0Metadata {
  fetchedAt: number;
  catalog: Judge0LanguageEntry[];
  enableWaitResult: boolean;
  supportedLanguages: string[];
  languageIdMap: Map<string, Judge0LanguageEntry[]>;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_OUTPUT_BYTES = 512_000;

function toBase64(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64');
}

function fromBase64(encoded?: string | null): string {
  if (!encoded) return '';
  try {
    return Buffer.from(encoded, 'base64').toString('utf8');
  } catch {
    return String(encoded);
  }
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Creates a zero-dependency standard STORE ZIP archive in memory for Judge0 `additional_files`.
 */
export function buildZipBuffer(files: WorkspaceFileEntry[]): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    if (file.isFolder) continue;
    const safePath = sanitizeRelativePath(file.path);
    const nameBuf = Buffer.from(safePath, 'utf8');
    const dataBuf = Buffer.from(file.content ?? '', 'utf8');
    const sum = crc32(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(0, 8); // STORE
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(sum, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(sum, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralSize = centralChunks.reduce((acc, b) => acc + b.length, 0);
  const entryCount = centralChunks.length / 2;
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entryCount, 8);
  endRecord.writeUInt16LE(entryCount, 10);
  endRecord.writeUInt32LE(centralSize, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, ...centralChunks, endRecord]);
}

function matchCatalogToRuntimes(catalog: Judge0LanguageEntry[]): {
  supportedLanguages: string[];
  languageIdMap: Map<string, Judge0LanguageEntry[]>;
} {
  const languageIdMap = new Map<string, Judge0LanguageEntry[]>();
  const supportedLanguages: string[] = [];

  for (const rt of LANGUAGE_RUNTIMES) {
    if (rt.executionMode !== 'external-provider') continue;
    const prefixes = rt.judge0NamePrefixes ?? [];
    const matches = catalog
      .filter((entry) => {
        const lower = entry.name.toLowerCase();
        return prefixes.some((prefix) => lower.startsWith(prefix));
      })
      .sort((a, b) => b.id - a.id);

    if (matches.length > 0) {
      languageIdMap.set(rt.id, matches);
      supportedLanguages.push(rt.id);
    }
  }

  return { supportedLanguages, languageIdMap };
}

function pickJudge0LanguageId(
  languageId: string,
  runtimeVersion: string | undefined,
  languageIdMap: Map<string, Judge0LanguageEntry[]>
): number | null {
  const rt = resolveLanguageRuntime(languageId);
  if (!rt) return null;
  const entries = languageIdMap.get(rt.id) ?? [];
  if (entries.length === 0) {
    return rt.judge0DefaultLanguageId ?? null;
  }

  if (runtimeVersion) {
    const cleanVer = runtimeVersion
      .toLowerCase()
      .replace(/^node\.js\s*/i, '')
      .replace(/^jdk\s*/i, '')
      .replace(/^openjdk\s*/i, '')
      .replace(/^gcc\s*/i, '')
      .replace(/^clang\s*/i, '')
      .replace(/^mono\s*/i, '')
      .replace(/^sqlite\s*/i, '')
      .trim();
    const matched = entries.find((e) => e.name.toLowerCase().includes(cleanVer));
    if (matched) return matched.id;
  }

  const defaultVer = rt.defaultVersion
    .toLowerCase()
    .replace(/^node\.js\s*/i, '')
    .replace(/^jdk\s*/i, '')
    .replace(/^gcc\s*/i, '')
    .replace(/^sqlite\s*/i, '')
    .trim();
  const preferred = entries.find((e) => e.name.toLowerCase().includes(defaultVer));
  return preferred?.id ?? entries[0].id;
}

export interface Judge0ProviderOptions {
  baseUrl: string;
  apiKey?: string;
  apiHost?: string;
  authHeader?: string;
  timeoutMs?: number;
  memoryLimitKb?: number;
}

export class Judge0ExecutionProvider implements ExecutionProvider {
  readonly id = 'judge0';
  readonly displayName = 'Judge0 CE Execution Provider';

  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly apiHost: string;
  private readonly authHeader: string;
  private readonly timeoutMs: number;
  private readonly memoryLimitKb: number;
  private readonly activeControllers = new Map<string, { profileId: string; controller: AbortController }>();
  private metadataCache: CachedJudge0Metadata | null = null;

  constructor(options: Judge0ProviderOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiKey = (options.apiKey ?? '').trim();
    this.apiHost = (options.apiHost ?? '').trim();
    this.authHeader = (options.authHeader ?? 'X-Auth-Token').trim() || 'X-Auth-Token';
    this.timeoutMs = options.timeoutMs ?? 5000;
    this.memoryLimitKb = options.memoryLimitKb ?? 131_072;
  }

  private headers(): Record<string, string> {
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      accept: 'application/json',
    };

    const usesRapidApi = Boolean(this.apiHost) || this.baseUrl.includes('rapidapi.com');
    if (usesRapidApi) {
      let resolvedHost = this.apiHost;
      if (!resolvedHost) {
        try {
          resolvedHost = new URL(this.baseUrl).host;
        } catch {
          resolvedHost = '';
        }
      }
      if (resolvedHost) headers['X-RapidAPI-Host'] = resolvedHost;
      if (this.apiKey) headers['X-RapidAPI-Key'] = this.apiKey;
      return headers;
    }

    if (this.apiKey) {
      headers[this.authHeader] = this.apiKey;
    }
    return headers;
  }

  private async fetchMetadata(forceRefresh = false): Promise<CachedJudge0Metadata> {
    if (
      !forceRefresh &&
      this.metadataCache &&
      Date.now() - this.metadataCache.fetchedAt < CACHE_TTL_MS
    ) {
      return this.metadataCache;
    }

    const langRes = await fetch(`${this.baseUrl}/languages`, {
      headers: this.headers(),
      signal: AbortSignal.timeout(4000),
    });

    if (!langRes.ok) {
      throw new Error(`Judge0 /languages returned HTTP ${langRes.status}`);
    }

    const rawCatalog = (await langRes.json()) as unknown;
    const catalog: Judge0LanguageEntry[] = Array.isArray(rawCatalog)
      ? rawCatalog.filter(
          (item): item is Judge0LanguageEntry =>
            Boolean(item && typeof item === 'object' && typeof (item as Judge0LanguageEntry).id === 'number' && typeof (item as Judge0LanguageEntry).name === 'string')
        )
      : [];

    let enableWaitResult = true;
    try {
      const cfgRes = await fetch(`${this.baseUrl}/config_info`, {
        headers: this.headers(),
        signal: AbortSignal.timeout(2500),
      });
      if (cfgRes.ok) {
        const cfg = (await cfgRes.json().catch(() => null)) as { enable_wait_result?: boolean } | null;
        if (cfg && typeof cfg.enable_wait_result === 'boolean') {
          enableWaitResult = cfg.enable_wait_result;
        }
      }
    } catch {
      // Optional endpoint; default to polling fallback if wait fails
    }

    const { supportedLanguages, languageIdMap } = matchCatalogToRuntimes(catalog);
    const nextCache: CachedJudge0Metadata = {
      fetchedAt: Date.now(),
      catalog,
      enableWaitResult,
      supportedLanguages,
      languageIdMap,
    };
    this.metadataCache = nextCache;
    return nextCache;
  }

  async getStatus(): Promise<ExecutionProviderStatus> {
    if (!this.baseUrl) {
      return {
        configured: false,
        available: false,
        providerId: this.id,
        providerName: this.displayName,
        supportedLanguages: [],
        reason: 'JUDGE0_API_URL is not configured.',
      };
    }

    try {
      const meta = await this.fetchMetadata();
      const available = meta.supportedLanguages.length > 0;
      return {
        configured: true,
        available,
        providerId: this.id,
        providerName: this.displayName,
        supportedLanguages: meta.supportedLanguages,
        reason: available
          ? null
          : 'Judge0 instance did not report any compatible language runtimes.',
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
            ? `Judge0 execution provider unavailable: ${error.message}`
            : 'Judge0 execution provider unreachable.',
      };
    }
  }

  async supportsLanguage(languageId: string): Promise<boolean> {
    const rt = resolveLanguageRuntime(languageId);
    if (!rt || rt.executionMode !== 'external-provider') return false;
    try {
      const meta = await this.fetchMetadata();
      return meta.supportedLanguages.includes(rt.id);
    } catch {
      return false;
    }
  }

  private async submitAndAwaitResult(params: {
    judge0LanguageId: number;
    sourceCode: string;
    stdin: string;
    compilerOptions?: string;
    additionalFilesBase64?: string;
    timeoutMs: number;
    memoryLimitKb: number;
    signal?: AbortSignal;
    enableWaitResult: boolean;
  }): Promise<{ ok: boolean; statusCode?: number; data?: Judge0SubmissionPayload; error?: string }> {
    const cpuLimitSec = Number(Math.min(Math.max(params.timeoutMs / 1000, 1), 15).toFixed(2));
    const wallLimitSec = Number(Math.min(Math.max(cpuLimitSec * 2, 2), 20).toFixed(2));
    const memoryLimitKb = Math.min(Math.max(params.memoryLimitKb, 16_384), 512_000);

    const requestBody: Record<string, unknown> = {
      language_id: params.judge0LanguageId,
      source_code: toBase64(params.sourceCode),
      stdin: toBase64(params.stdin),
      cpu_time_limit: cpuLimitSec,
      wall_time_limit: wallLimitSec,
      memory_limit: memoryLimitKb,
      stack_limit: 64_000,
      max_file_size: 1024,
      enable_network: false,
    };

    if (params.compilerOptions) {
      requestBody.compiler_options = params.compilerOptions;
    }
    if (params.additionalFilesBase64) {
      requestBody.additional_files = params.additionalFilesBase64;
    }

    const submitUrl = `${this.baseUrl}/submissions?base64_encoded=true${
      params.enableWaitResult ? '&wait=true' : ''
    }`;

    const submitResp = await fetch(submitUrl, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(requestBody),
      signal: params.signal,
    });

    const rawText = await submitResp.text();
    let parsed: Judge0SubmissionPayload | { error?: string; message?: string } | null = null;
    try {
      parsed = JSON.parse(rawText) as Judge0SubmissionPayload;
    } catch {
      parsed = null;
    }

    if (!submitResp.ok || !parsed) {
      const errMsg =
        (parsed as { error?: string; message?: string } | null)?.error ||
        (parsed as { message?: string } | null)?.message ||
        `Judge0 API returned HTTP ${submitResp.status}`;
      return { ok: false, statusCode: submitResp.status, error: errMsg };
    }

    const sub = parsed as Judge0SubmissionPayload;
    if (sub.status && typeof sub.status.id === 'number' && sub.status.id > 2) {
      return { ok: true, data: sub };
    }

    if (!sub.token) {
      return { ok: false, error: 'Judge0 API did not return a submission token or status.' };
    }

    const deadline = Date.now() + Math.max(wallLimitSec * 1000 + 5000, 10_000);
    const pollFields =
      'stdout,stderr,compile_output,message,time,memory,status,exit_code,token';
    const pollUrl = `${this.baseUrl}/submissions/${encodeURIComponent(
      sub.token
    )}?base64_encoded=true&fields=${pollFields}`;

    while (Date.now() < deadline) {
      if (params.signal?.aborted) {
        return { ok: false, error: 'Execution stopped by user.' };
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
      if (params.signal?.aborted) {
        return { ok: false, error: 'Execution stopped by user.' };
      }

      const pollResp = await fetch(pollUrl, {
        headers: this.headers(),
        signal: params.signal,
      });

      const pollText = await pollResp.text();
      let pollData: Judge0SubmissionPayload | null = null;
      try {
        pollData = JSON.parse(pollText) as Judge0SubmissionPayload;
      } catch {
        pollData = null;
      }

      if (!pollResp.ok || !pollData) {
        return {
          ok: false,
          statusCode: pollResp.status,
          error: `Judge0 polling failed with HTTP ${pollResp.status}`,
        };
      }

      if (pollData.status && typeof pollData.status.id === 'number' && pollData.status.id > 2) {
        return { ok: true, data: pollData };
      }
    }

    return {
      ok: true,
      data: {
        status: { id: 5, description: 'Time Limit Exceeded' },
        message: toBase64('Timed out waiting for Judge0 execution result.'),
      },
    };
  }

  private normalizeSubmissionResult(params: {
    submission: Judge0SubmissionPayload;
    runId: string;
    languageId: string;
    languageName: string;
    runtimeVersion: string;
    executionMode: WorkspaceExecutionOutput['executionMode'];
    framework?: string | null;
    durationMs: number;
    secrets: string[];
    commandSummary?: string;
  }): WorkspaceExecutionOutput {
    const { submission, secrets } = params;
    const statusId = submission.status?.id ?? 13;
    const statusDescription = submission.status?.description || 'Unknown';

    const rawStdout = fromBase64(submission.stdout).slice(0, MAX_OUTPUT_BYTES);
    const rawStderr = fromBase64(submission.stderr).slice(0, MAX_OUTPUT_BYTES);
    const rawCompile = fromBase64(submission.compile_output).slice(0, MAX_OUTPUT_BYTES);
    const rawMessage = fromBase64(submission.message).slice(0, MAX_OUTPUT_BYTES);

    const stdout = redactSecretValues(rawStdout, secrets);
    const stderr = redactSecretValues(rawStderr, secrets);
    const compileOutput = redactSecretValues(rawCompile, secrets);
    const message = redactSecretValues(rawMessage, secrets);

    const parsedTime =
      submission.time !== null && submission.time !== undefined && submission.time !== ''
        ? Number(submission.time)
        : null;
    const executionTimeSec =
      parsedTime !== null && Number.isFinite(parsedTime) ? parsedTime : null;
    const memoryKb =
      typeof submission.memory === 'number' && Number.isFinite(submission.memory)
        ? submission.memory
        : null;

    if (statusId === 3 || statusId === 4) {
      return {
        ok: true,
        runId: params.runId,
        executionAvailable: true,
        executionMode: params.executionMode,
        status: 'completed',
        statusDescription,
        providerId: this.id,
        languageId: params.languageId,
        languageName: params.languageName,
        runtimeVersion: params.runtimeVersion,
        framework: params.framework ?? null,
        stdout,
        stderr,
        compileOutput,
        runtimeError: '',
        exitCode: submission.exit_code ?? 0,
        durationMs: params.durationMs,
        executionTimeSec,
        memoryKb,
        commandSummary: params.commandSummary,
      };
    }

    if (statusId === 6) {
      const compileText = compileOutput || message || stderr || 'Compilation failed.';
      return {
        ok: false,
        runId: params.runId,
        executionAvailable: true,
        executionMode: params.executionMode,
        status: 'compile_error',
        statusDescription,
        providerId: this.id,
        languageId: params.languageId,
        languageName: params.languageName,
        runtimeVersion: params.runtimeVersion,
        framework: params.framework ?? null,
        stdout,
        stderr: compileText,
        compileOutput: compileText,
        runtimeError: '',
        exitCode: submission.exit_code ?? 1,
        durationMs: params.durationMs,
        executionTimeSec,
        memoryKb,
        commandSummary: params.commandSummary,
      };
    }

    if (statusId === 5) {
      const timeoutText = stderr || message || 'Execution exceeded time limit (Time Limit Exceeded).';
      return {
        ok: false,
        runId: params.runId,
        executionAvailable: true,
        executionMode: params.executionMode,
        status: 'timed_out',
        statusDescription,
        providerId: this.id,
        languageId: params.languageId,
        languageName: params.languageName,
        runtimeVersion: params.runtimeVersion,
        framework: params.framework ?? null,
        stdout,
        stderr: timeoutText,
        compileOutput,
        runtimeError: timeoutText,
        exitCode: submission.exit_code ?? 124,
        durationMs: params.durationMs,
        executionTimeSec,
        memoryKb,
        commandSummary: params.commandSummary,
      };
    }

    if (statusId >= 7 && statusId <= 12) {
      const runtimeErr =
        [stderr, message].filter(Boolean).join('\n') || `${statusDescription} during program execution.`;
      return {
        ok: false,
        runId: params.runId,
        executionAvailable: true,
        executionMode: params.executionMode,
        status: 'runtime_error',
        statusDescription,
        providerId: this.id,
        languageId: params.languageId,
        languageName: params.languageName,
        runtimeVersion: params.runtimeVersion,
        framework: params.framework ?? null,
        stdout,
        stderr: runtimeErr,
        compileOutput,
        runtimeError: runtimeErr,
        exitCode: submission.exit_code ?? 1,
        durationMs: params.durationMs,
        executionTimeSec,
        memoryKb,
        commandSummary: params.commandSummary,
      };
    }

    const internalReason =
      [statusDescription, message, stderr].filter(Boolean).join(': ') ||
      'Judge0 execution engine reported an internal error.';
    return {
      ok: false,
      runId: params.runId,
      executionAvailable: false,
      executionMode: params.executionMode,
      status: 'unavailable',
      statusDescription,
      unavailableReason: internalReason,
      providerId: this.id,
      languageId: params.languageId,
      languageName: params.languageName,
      runtimeVersion: params.runtimeVersion,
      framework: params.framework ?? null,
      stdout,
      stderr: internalReason,
      compileOutput,
      runtimeError: internalReason,
      exitCode: null,
      durationMs: params.durationMs,
      executionTimeSec,
      memoryKb,
      commandSummary: params.commandSummary,
    };
  }

  async executeCode(request: ProviderCodeExecutionRequest): Promise<ExecutionResult> {
    const rt = resolveLanguageRuntime(request.languageId);
    if (!rt) {
      return {
        ok: false,
        status: 'unavailable',
        output: '',
        error: `Unsupported language identifier: ${request.languageId}`,
        compileOutput: '',
        runtimeError: '',
        trace: [],
        truncated: false,
      };
    }

    let meta: CachedJudge0Metadata;
    try {
      meta = await this.fetchMetadata();
    } catch (error) {
      return {
        ok: false,
        status: 'unavailable',
        output: '',
        error:
          error instanceof Error
            ? `Judge0 execution provider unavailable: ${error.message}`
            : 'Judge0 execution provider unreachable.',
        compileOutput: '',
        runtimeError: '',
        trace: [],
        truncated: false,
      };
    }

    const jId = pickJudge0LanguageId(rt.id, undefined, meta.languageIdMap);
    if (!jId || !meta.supportedLanguages.includes(rt.id)) {
      return {
        ok: false,
        status: 'unavailable',
        output: '',
        error: `${rt.displayName} is not supported by the configured Judge0 instance.`,
        compileOutput: '',
        runtimeError: '',
        trace: [],
        truncated: false,
      };
    }

    const startedAt = Date.now();
    try {
      const submissionResp = await this.submitAndAwaitResult({
        judge0LanguageId: jId,
        sourceCode: request.code,
        stdin: request.stdin ?? '',
        timeoutMs: request.timeoutMs ?? this.timeoutMs,
        memoryLimitKb: Math.max(this.memoryLimitKb, rt.memoryMb * 1024),
        signal: AbortSignal.timeout(Math.max((request.timeoutMs ?? this.timeoutMs) * 2 + 6000, 15_000)),
        enableWaitResult: meta.enableWaitResult,
      });

      if (!submissionResp.ok || !submissionResp.data) {
        return {
          ok: false,
          status: 'unavailable',
          output: '',
          error: submissionResp.error || 'Judge0 submission failed.',
          compileOutput: '',
          runtimeError: '',
          trace: [],
          truncated: false,
        };
      }

      const normalized = this.normalizeSubmissionResult({
        submission: submissionResp.data,
        runId: `snippet_${randomUUID()}`,
        languageId: rt.id,
        languageName: rt.displayName,
        runtimeVersion: rt.defaultVersion,
        executionMode: rt.executionMode,
        durationMs: Date.now() - startedAt,
        secrets: [],
      });

      return {
        ok: normalized.ok,
        status: normalized.status,
        output: normalized.stdout,
        ...(normalized.ok ? {} : { error: normalized.compileOutput || normalized.runtimeError || normalized.stderr }),
        compileOutput: normalized.compileOutput,
        runtimeError: normalized.runtimeError,
        executionTimeSec: normalized.executionTimeSec,
        memoryKb: normalized.memoryKb,
        trace: [],
        truncated: false,
      };
    } catch (error) {
      return {
        ok: false,
        status: 'unavailable',
        output: '',
        error:
          error instanceof Error
            ? `Judge0 request failed: ${error.message}`
            : 'Judge0 request failed.',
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

    let meta: CachedJudge0Metadata;
    try {
      meta = await this.fetchMetadata();
    } catch (error) {
      const reason =
        error instanceof Error
          ? `Judge0 execution provider unreachable: ${error.message}`
          : 'Judge0 execution provider unreachable.';
      return {
        ok: false,
        runId,
        executionAvailable: false,
        executionMode: runtime.executionMode,
        status: 'unavailable',
        unavailableReason: reason,
        providerId: this.id,
        languageId: runtime.id,
        languageName: runtime.displayName,
        runtimeVersion: resolvedVersion,
        framework: fw?.id ?? null,
        stdout: '',
        stderr: reason,
        compileOutput: '',
        runtimeError: '',
        exitCode: null,
        durationMs: Date.now() - startedAt,
      };
    }

    const judge0LanguageId = pickJudge0LanguageId(runtime.id, resolvedVersion, meta.languageIdMap);
    if (!judge0LanguageId || !meta.supportedLanguages.includes(runtime.id)) {
      const reason = `${runtime.displayName} is not supported by the configured Judge0 execution instance.`;
      return {
        ok: false,
        runId,
        executionAvailable: false,
        executionMode: runtime.executionMode,
        status: 'unavailable',
        unavailableReason: reason,
        providerId: this.id,
        languageId: runtime.id,
        languageName: runtime.displayName,
        runtimeVersion: resolvedVersion,
        framework: fw?.id ?? null,
        stdout: '',
        stderr: reason,
        compileOutput: '',
        runtimeError: '',
        exitCode: null,
        durationMs: Date.now() - startedAt,
      };
    }

    const entryFileObj =
      (request.entryFile
        ? nonFolderFiles.find((f) => f.path === sanitizeRelativePath(request.entryFile!))
        : undefined) ?? nonFolderFiles[0];

    const extraFiles = nonFolderFiles.filter((f) => f.path !== entryFileObj.path);
    const additionalFilesBase64 =
      extraFiles.length > 0 ? buildZipBuffer(extraFiles).toString('base64') : undefined;

    const safeCompilerOptions = (request.compilerArgs ?? [])
      .filter((arg) => /^[a-zA-Z0-9._=:/-]+$/.test(arg))
      .join(' ')
      .trim() || undefined;

    const controller = new AbortController();
    this.activeControllers.set(runId, { profileId: request.profileId, controller });
    const hardTimeout = setTimeout(
      () => controller.abort(new Error('timeout')),
      Math.max(runtime.timeoutMs * 2 + 8000, 20_000)
    );

    const commandSummary = `judge0:${judge0LanguageId} (${runtime.displayName} ${resolvedVersion}) · ${entryFileObj.path}`;

    try {
      const submissionResp = await this.submitAndAwaitResult({
        judge0LanguageId,
        sourceCode: entryFileObj.content,
        stdin: request.stdin ?? '',
        compilerOptions: safeCompilerOptions,
        additionalFilesBase64,
        timeoutMs: Math.min(runtime.timeoutMs, this.timeoutMs > 0 ? Math.max(runtime.timeoutMs, this.timeoutMs) : runtime.timeoutMs),
        memoryLimitKb: Math.max(this.memoryLimitKb, runtime.memoryMb * 1024),
        signal: controller.signal,
        enableWaitResult: meta.enableWaitResult,
      });

      if (!submissionResp.ok || !submissionResp.data) {
        const reason = redactSecretValues(
          submissionResp.error || 'Judge0 submission failed.',
          secrets
        );
        return {
          ok: false,
          runId,
          executionAvailable: false,
          executionMode: runtime.executionMode,
          status: 'unavailable',
          unavailableReason: reason,
          providerId: this.id,
          languageId: runtime.id,
          languageName: runtime.displayName,
          runtimeVersion: resolvedVersion,
          framework: fw?.id ?? null,
          stdout: '',
          stderr: reason,
          compileOutput: '',
          runtimeError: '',
          exitCode: null,
          durationMs: Date.now() - startedAt,
          commandSummary,
        };
      }

      return this.normalizeSubmissionResult({
        submission: submissionResp.data,
        runId,
        languageId: runtime.id,
        languageName: runtime.displayName,
        runtimeVersion: resolvedVersion,
        executionMode: runtime.executionMode,
        framework: fw?.id ?? null,
        durationMs: Date.now() - startedAt,
        secrets,
        commandSummary,
      });
    } catch (error) {
      const abortedByUser = controller.signal.aborted && error instanceof Error && error.message === 'stopped';
      if (abortedByUser) {
        return {
          ok: false,
          runId,
          executionAvailable: true,
          executionMode: runtime.executionMode,
          status: 'stopped',
          providerId: this.id,
          languageId: runtime.id,
          languageName: runtime.displayName,
          runtimeVersion: resolvedVersion,
          framework: fw?.id ?? null,
          stdout: '',
          stderr: 'Execution stopped by user.',
          compileOutput: '',
          runtimeError: 'Execution stopped by user.',
          exitCode: null,
          durationMs: Date.now() - startedAt,
          commandSummary,
        };
      }

      const isTimeout = error instanceof Error && (error.name === 'AbortError' || error.message === 'timeout');
      const errText = redactSecretValues(
        isTimeout
          ? `Execution exceeded ${runtime.timeoutMs}ms limit.`
          : error instanceof Error
          ? `Judge0 execution provider unreachable: ${error.message}`
          : 'Judge0 execution provider unreachable.',
        secrets
      );

      return {
        ok: false,
        runId,
        executionAvailable: isTimeout,
        executionMode: runtime.executionMode,
        status: isTimeout ? 'timed_out' : 'unavailable',
        ...(isTimeout ? {} : { unavailableReason: errText }),
        providerId: this.id,
        languageId: runtime.id,
        languageName: runtime.displayName,
        runtimeVersion: resolvedVersion,
        framework: fw?.id ?? null,
        stdout: '',
        stderr: errText,
        compileOutput: '',
        runtimeError: isTimeout ? errText : '',
        exitCode: null,
        durationMs: Date.now() - startedAt,
        commandSummary,
      };
    } finally {
      clearTimeout(hardTimeout);
      this.activeControllers.delete(runId);
    }
  }

  async stopExecution(profileId: string, runId: string): Promise<boolean> {
    const active = this.activeControllers.get(runId);
    if (!active || active.profileId !== profileId) {
      return false;
    }
    active.controller.abort(new Error('stopped'));
    return true;
  }

  async installDependency(request: ProviderDependencyInstallRequest): Promise<DependencyInstallOutput> {
    const startedAt = Date.now();
    return {
      ok: false,
      available: false,
      manager: request.manager,
      packageName: request.packageName,
      version: request.version,
      stdout: '',
      stderr:
        'Judge0 CE executes self-contained source files and does not support persistent package installation. Dependency saved to project manifest.',
      exitCode: null,
      durationMs: Date.now() - startedAt,
      unavailableReason: 'Package installation is not supported in Judge0 sandboxes.',
    };
  }
}
