import { randomUUID } from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import {
  resolveFrameworkConfig,
  resolveLanguageRuntime,
  type LanguageRuntimeConfig,
  type PackageManagerId,
} from '../config/runtimes.js';
import { redactSecretValues } from '../utils/secretBox.js';

const MAX_STREAM_BYTES = 512_000;

export interface WorkspaceFileEntry {
  path: string;
  isFolder: boolean;
  content: string;
}

export interface WorkspaceExecutionOutput {
  ok: boolean;
  runId: string;
  executionAvailable: boolean;
  executionMode: LanguageRuntimeConfig['executionMode'];
  status: 'completed' | 'compile_error' | 'runtime_error' | 'timed_out' | 'stopped' | 'unavailable' | 'preview_ready' | 'editor_only';
  unavailableReason?: string;
  languageId: string;
  languageName: string;
  runtimeVersion: string;
  framework?: string | null;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  commandSummary?: string;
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

interface ActiveRunHandle {
  profileId: string;
  containerName: string;
  child: ChildProcess;
  stopped: boolean;
}

const activeRuns = new Map<string, ActiveRunHandle>();

function sanitizeRelativePath(relPath: string): string {
  const normalized = relPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!normalized || normalized.includes('..') || normalized.includes('\0')) {
    throw new Error(`Unsafe workspace file path rejected: ${relPath}`);
  }
  return normalized;
}

/**
 * Builds a standard USTAR POSIX tar archive purely in memory so workspaces
 * stream over container stdin into --read-only /workspace tmpfs without touching host disk.
 */
export function buildTarBuffer(files: WorkspaceFileEntry[]): Buffer {
  const chunks: Buffer[] = [];

  const writeOctal = (buf: Buffer, offset: number, length: number, value: number) => {
    const str = value.toString(8).padStart(length - 1, '0');
    buf.write(str, offset, length - 1, 'ascii');
    buf[offset + length - 1] = 0;
  };

  for (const file of files) {
    const safePath = sanitizeRelativePath(file.path);
    const entryName = file.isFolder ? `${safePath.replace(/\/+$/, '')}/` : safePath;
    if (Buffer.byteLength(entryName, 'utf8') > 99) {
      throw new Error(`Path exceeds 99-byte tar header limit: ${entryName}`);
    }

    const contentBuf = file.isFolder ? Buffer.alloc(0) : Buffer.from(file.content ?? '', 'utf8');
    const header = Buffer.alloc(512, 0);

    header.write(entryName, 0, Math.min(100, Buffer.byteLength(entryName, 'utf8')), 'utf8');
    writeOctal(header, 100, 8, file.isFolder ? 0o755 : 0o644);
    writeOctal(header, 108, 8, 10001);
    writeOctal(header, 116, 8, 10001);
    writeOctal(header, 124, 12, contentBuf.length);
    writeOctal(header, 136, 12, Math.floor(Date.now() / 1000));
    header.fill(0x20, 148, 156); // chksum placeholder spaces
    header[156] = file.isFolder ? 0x35 : 0x30; // '5' dir or '0' regular file
    header.write('ustar', 257, 5, 'ascii');
    header[262] = 0;
    header.write('00', 263, 2, 'ascii');

    let sum = 0;
    for (let i = 0; i < 512; i++) sum += header[i];
    header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii');

    chunks.push(header);
    if (contentBuf.length > 0) {
      chunks.push(contentBuf);
      const remainder = contentBuf.length % 512;
      if (remainder !== 0) {
        chunks.push(Buffer.alloc(512 - remainder, 0));
      }
    }
  }

  // Two 512-byte zero blocks mark end-of-archive
  chunks.push(Buffer.alloc(1024, 0));
  return Buffer.concat(chunks);
}

export async function checkDockerAvailability(): Promise<{ available: boolean; version?: string; reason?: string }> {
  return new Promise((resolve) => {
    const child = spawn('docker', ['version', '--format', '{{.Server.Version}}'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      child.kill();
      resolve({ available: false, reason: 'Timed out querying Docker daemon.' });
    }, 2000);

    child.stdout.on('data', (d: Buffer) => {
      out += d.toString('utf8');
    });
    child.stderr.on('data', (d: Buffer) => {
      err += d.toString('utf8');
    });
    child.on('error', () => {
      clearTimeout(timer);
      resolve({
        available: false,
        reason: 'Docker CLI is not installed or unavailable on the backend host.',
      });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && out.trim()) {
        resolve({ available: true, version: out.trim() });
      } else {
        resolve({
          available: false,
          reason: err.trim() || 'Docker Engine daemon is not running or unreachable.',
        });
      }
    });
  });
}

function shellQuote(arg: string): string {
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}

function expandCommandTemplate(
  template: string,
  files: WorkspaceFileEntry[],
  entryFile: string,
  compilerArgs: string[] = []
): string {
  const safeEntry = sanitizeRelativePath(entryFile);
  const entryBase = safeEntry.replace(/\.[^/.]+$/, '');
  const entryClass = entryBase.split('/').pop() || 'Main';

  let expanded = template
    .replaceAll('{{entryFile}}', shellQuote(safeEntry))
    .replaceAll('{{entryBase}}', entryBase)
    .replaceAll('{{entryClass}}', shellQuote(entryClass));

  expanded = expanded.replace(/\{\{allSources:([^}]+)\}\}/g, (_m, ext: string) => {
    const matches = files
      .filter((f) => !f.isFolder && f.path.toLowerCase().endsWith(ext.toLowerCase()))
      .map((f) => shellQuote(sanitizeRelativePath(f.path)));
    if (matches.length === 0) return shellQuote(safeEntry);
    return matches.join(' ');
  });

  if (compilerArgs.length > 0) {
    const safeArgs = compilerArgs
      .filter((arg) => /^[a-zA-Z0-9._=:/-]+$/.test(arg))
      .map((arg) => shellQuote(arg))
      .join(' ');
    if (safeArgs) {
      expanded = `${expanded} ${safeArgs}`;
    }
  }

  return expanded;
}

export async function stopWorkspaceExecution(profileId: string, runId: string): Promise<boolean> {
  const active = activeRuns.get(runId);
  if (!active || active.profileId !== profileId) {
    return false;
  }
  active.stopped = true;
  try {
    active.child.kill('SIGKILL');
  } catch {
    // Process may already be exiting
  }
  const killer = spawn('docker', ['rm', '-f', active.containerName], {
    stdio: 'ignore',
    windowsHide: true,
  });
  killer.on('error', () => {
    // Ignore cleanup errors if docker unavailable
  });
  return true;
}

export async function executeWorkspaceInContainer(params: {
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
}): Promise<WorkspaceExecutionOutput> {
  const startedAt = Date.now();
  const runId = params.runId || `run_${randomUUID()}`;
  const runtime = resolveLanguageRuntime(params.languageId);

  if (!runtime) {
    return {
      ok: false,
      runId,
      executionAvailable: false,
      executionMode: 'editor-only',
      status: 'unavailable',
      unavailableReason: `Unsupported language identifier: ${params.languageId}`,
      languageId: params.languageId,
      languageName: params.languageId,
      runtimeVersion: params.runtimeVersion || 'default',
      framework: params.framework ?? null,
      stdout: '',
      stderr: `Unsupported language runtime: ${params.languageId}`,
      exitCode: null,
      durationMs: Date.now() - startedAt,
    };
  }

  const resolvedVersion =
    params.runtimeVersion && runtime.supportedVersions.includes(params.runtimeVersion)
      ? params.runtimeVersion
      : runtime.defaultVersion;

  if (runtime.executionMode === 'editor-only') {
    return {
      ok: true,
      runId,
      executionAvailable: false,
      executionMode: 'editor-only',
      status: 'editor_only',
      unavailableReason: runtime.notes || `${runtime.displayName} is edited and validated in Monaco only.`,
      languageId: runtime.id,
      languageName: runtime.displayName,
      runtimeVersion: resolvedVersion,
      framework: params.framework ?? null,
      stdout: '',
      stderr: '',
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
      languageId: runtime.id,
      languageName: runtime.displayName,
      runtimeVersion: resolvedVersion,
      framework: params.framework ?? null,
      stdout: `${runtime.displayName} files are ready for sandboxed Web Preview rendering.`,
      stderr: '',
      exitCode: 0,
      durationMs: Date.now() - startedAt,
    };
  }

  const fw = resolveFrameworkConfig(params.framework);
  if (fw) {
    const hasConfigFile = params.files.some(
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
        languageId: runtime.id,
        languageName: runtime.displayName,
        runtimeVersion: resolvedVersion,
        framework: fw.id,
        stdout: '',
        stderr: `Missing framework configuration file "${fw.configFile}" required by ${fw.name}.`,
        exitCode: null,
        durationMs: Date.now() - startedAt,
      };
    }
  }

  const dockerStatus = await checkDockerAvailability();
  if (!dockerStatus.available) {
    return {
      ok: false,
      runId,
      executionAvailable: false,
      executionMode: runtime.executionMode,
      status: 'unavailable',
      unavailableReason: `${dockerStatus.reason} Required container image: ${runtime.versionImages?.[resolvedVersion] || runtime.dockerImage}.`,
      languageId: runtime.id,
      languageName: runtime.displayName,
      runtimeVersion: resolvedVersion,
      framework: fw?.id ?? params.framework ?? null,
      stdout: '',
      stderr: `Container execution unavailable (${dockerStatus.reason}). Install Docker Engine and ensure image "${runtime.versionImages?.[resolvedVersion] || runtime.dockerImage}" is available.`,
      exitCode: null,
      durationMs: Date.now() - startedAt,
    };
  }

  const nonFolderFiles = params.files.filter((f) => !f.isFolder);
  if (nonFolderFiles.length === 0) {
    return {
      ok: false,
      runId,
      executionAvailable: true,
      executionMode: runtime.executionMode,
      status: 'runtime_error',
      languageId: runtime.id,
      languageName: runtime.displayName,
      runtimeVersion: resolvedVersion,
      framework: fw?.id ?? null,
      stdout: '',
      stderr: 'Workspace has no executable files. Create an entry file first.',
      exitCode: 1,
      durationMs: Date.now() - startedAt,
    };
  }

  const entryFile =
    params.entryFile && nonFolderFiles.some((f) => sanitizeRelativePath(f.path) === sanitizeRelativePath(params.entryFile!))
      ? sanitizeRelativePath(params.entryFile)
      : sanitizeRelativePath(nonFolderFiles[0].path);

  const image = runtime.versionImages?.[resolvedVersion] || runtime.dockerImage;
  const tarBuf = buildTarBuffer(params.files);
  const tarB64 = tarBuf.toString('base64');

  const compileCmd = runtime.compileCommand
    ? expandCommandTemplate(runtime.compileCommand, params.files, entryFile, params.compilerArgs)
    : '';
  const execCmd = expandCommandTemplate(runtime.executeCommand, params.files, entryFile);
  const innerShell = compileCmd
    ? `IFS= read -r _cf_b64 && printf '%s' "$_cf_b64" | base64 -d | tar -xf - -C /workspace && cd /workspace && (${compileCmd}) && ${execCmd}`
    : `IFS= read -r _cf_b64 && printf '%s' "$_cf_b64" | base64 -d | tar -xf - -C /workspace && cd /workspace && ${execCmd}`;

  const containerName = `codeflow-run-${runId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 36)}`;
  const dockerArgs: string[] = [
    'run',
    '--rm',
    '-i',
    '--name',
    containerName,
    '--network',
    'none',
    '--memory',
    `${runtime.memoryMb}m`,
    '--memory-swap',
    `${runtime.memoryMb}m`,
    '--cpus',
    runtime.cpus,
    '--pids-limit',
    String(runtime.pidsLimit),
    '--read-only',
    '--tmpfs',
    '/workspace:rw,exec,nosuid,size=64m',
    '--tmpfs',
    '/tmp:rw,exec,nosuid,size=24m',
    '--cap-drop',
    'ALL',
    '--security-opt',
    'no-new-privileges',
  ];

  for (const [k, v] of Object.entries(params.envMap ?? {})) {
    dockerArgs.push('-e', `${k}=${v}`);
  }

  dockerArgs.push(image, 'sh', '-c', innerShell);

  const secrets = params.secretsToRedact ?? [];

  return new Promise((resolve) => {
    const child = spawn('docker', dockerArgs, {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });

    const handle: ActiveRunHandle = {
      profileId: params.profileId,
      containerName,
      child,
      stopped: false,
    };
    activeRuns.set(runId, handle);

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      void stopWorkspaceExecution(params.profileId, runId);
    }, runtime.timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < MAX_STREAM_BYTES) {
        stdout += chunk.toString('utf8');
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < MAX_STREAM_BYTES) {
        stderr += chunk.toString('utf8');
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      activeRuns.delete(runId);
      resolve({
        ok: false,
        runId,
        executionAvailable: false,
        executionMode: runtime.executionMode,
        status: 'unavailable',
        unavailableReason: err.message,
        languageId: runtime.id,
        languageName: runtime.displayName,
        runtimeVersion: resolvedVersion,
        framework: fw?.id ?? null,
        stdout: '',
        stderr: redactSecretValues(err.message, secrets),
        exitCode: null,
        durationMs: Date.now() - startedAt,
        commandSummary: execCmd,
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      activeRuns.delete(runId);
      const durationMs = Date.now() - startedAt;
      const cleanOut = redactSecretValues(stdout.slice(0, MAX_STREAM_BYTES), secrets);
      const cleanErr = redactSecretValues(stderr.slice(0, MAX_STREAM_BYTES), secrets);

      if (handle.stopped && !timedOut) {
        resolve({
          ok: false,
          runId,
          executionAvailable: true,
          executionMode: runtime.executionMode,
          status: 'stopped',
          languageId: runtime.id,
          languageName: runtime.displayName,
          runtimeVersion: resolvedVersion,
          framework: fw?.id ?? null,
          stdout: cleanOut,
          stderr: cleanErr || 'Execution stopped by user.',
          exitCode: code,
          durationMs,
          commandSummary: compileCmd ? `${compileCmd} && ${execCmd}` : execCmd,
        });
        return;
      }

      if (timedOut) {
        resolve({
          ok: false,
          runId,
          executionAvailable: true,
          executionMode: runtime.executionMode,
          status: 'timed_out',
          languageId: runtime.id,
          languageName: runtime.displayName,
          runtimeVersion: resolvedVersion,
          framework: fw?.id ?? null,
          stdout: cleanOut,
          stderr: cleanErr || `Container execution exceeded ${runtime.timeoutMs}ms time limit.`,
          exitCode: code,
          durationMs,
          commandSummary: compileCmd ? `${compileCmd} && ${execCmd}` : execCmd,
        });
        return;
      }

      const ok = code === 0;
      resolve({
        ok,
        runId,
        executionAvailable: true,
        executionMode: runtime.executionMode,
        status: ok ? 'completed' : 'runtime_error',
        languageId: runtime.id,
        languageName: runtime.displayName,
        runtimeVersion: resolvedVersion,
        framework: fw?.id ?? null,
        stdout: cleanOut,
        stderr: cleanErr,
        exitCode: code,
        durationMs,
        commandSummary: compileCmd ? `${compileCmd} && ${execCmd}` : execCmd,
      });
    });

    child.stdin.write(`${tarB64}\n`);
    if (params.stdin) {
      child.stdin.write(params.stdin);
    }
    child.stdin.end();
  });
}

export async function installDependencyInContainer(params: {
  languageId: string;
  runtimeVersion?: string;
  manager: PackageManagerId;
  packageName: string;
  version?: string;
}): Promise<DependencyInstallOutput> {
  const startedAt = Date.now();
  const runtime = resolveLanguageRuntime(params.languageId);

  if (!runtime || !runtime.packageManagers.includes(params.manager)) {
    return {
      ok: false,
      available: false,
      manager: params.manager,
      packageName: params.packageName,
      version: params.version,
      stdout: '',
      stderr: `Package manager "${params.manager}" is not supported for ${params.languageId}.`,
      exitCode: null,
      durationMs: Date.now() - startedAt,
      unavailableReason: 'Unsupported package manager for selected runtime.',
    };
  }

  const dockerStatus = await checkDockerAvailability();
  if (!dockerStatus.available) {
    return {
      ok: false,
      available: false,
      manager: params.manager,
      packageName: params.packageName,
      version: params.version,
      stdout: '',
      stderr: `Isolated dependency installation requires Docker (${dockerStatus.reason}). Dependency metadata has been recorded in project settings without host installation.`,
      exitCode: null,
      durationMs: Date.now() - startedAt,
      unavailableReason: dockerStatus.reason,
    };
  }

  const installTemplate = runtime.dependencyInstallCommand?.[params.manager];
  if (!installTemplate) {
    return {
      ok: false,
      available: false,
      manager: params.manager,
      packageName: params.packageName,
      version: params.version,
      stdout: '',
      stderr: `Isolated install command is not configured for ${params.manager}.`,
      exitCode: null,
      durationMs: Date.now() - startedAt,
      unavailableReason: 'Install command unavailable for this package manager.',
    };
  }

  const spec = params.version?.trim()
    ? params.manager === 'pip' || params.manager === 'poetry'
      ? `${params.packageName}==${params.version.trim()}`
      : `${params.packageName}@${params.version.trim()}`
    : params.packageName;

  const image =
    (params.runtimeVersion && runtime.versionImages?.[params.runtimeVersion]) || runtime.dockerImage;
  const cmd = installTemplate.replaceAll('{{package}}', shellQuote(spec));

  return new Promise((resolve) => {
    const child = spawn(
      'docker',
      [
        'run',
        '--rm',
        '--memory',
        '512m',
        '--memory-swap',
        '512m',
        '--cpus',
        '1.0',
        '--pids-limit',
        '128',
        '--read-only',
        '--tmpfs',
        '/workspace:rw,exec,nosuid,size=128m',
        '--tmpfs',
        '/tmp:rw,noexec,nosuid,size=32m',
        '--cap-drop',
        'ALL',
        '--security-opt',
        'no-new-privileges',
        '-w',
        '/workspace',
        image,
        'sh',
        '-c',
        cmd,
      ],
      { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }
    );

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
    }, 30_000);

    child.stdout.on('data', (d: Buffer) => {
      if (stdout.length < MAX_STREAM_BYTES) stdout += d.toString('utf8');
    });
    child.stderr.on('data', (d: Buffer) => {
      if (stderr.length < MAX_STREAM_BYTES) stderr += d.toString('utf8');
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        ok: false,
        available: false,
        manager: params.manager,
        packageName: params.packageName,
        version: params.version,
        stdout: '',
        stderr: err.message,
        exitCode: null,
        durationMs: Date.now() - startedAt,
        unavailableReason: err.message,
      });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        ok: code === 0,
        available: true,
        manager: params.manager,
        packageName: params.packageName,
        version: params.version,
        stdout,
        stderr,
        exitCode: code,
        durationMs: Date.now() - startedAt,
      });
    });
  });
}
