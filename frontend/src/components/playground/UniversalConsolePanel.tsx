import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Globe,
  History,
  Loader2,
  Square,
  Terminal as TerminalIcon,
  Trash2,
} from 'lucide-react';
import '@xterm/xterm/css/xterm.css';
import type {
  FrameworkConfig,
  LanguageRuntimeConfig,
  SessionHistoryItem,
  WorkspaceExecutionResult,
  WorkspaceFile,
} from '../../types/domain';
import { formatRelativeDate } from '../../utils/format';
import { buildWebPreviewDocument } from '../../utils/webPreview';
import { cn } from '../../utils/cn';

type ConsoleTab =
  | 'terminal'
  | 'output'
  | 'compile_errors'
  | 'runtime_errors'
  | 'input'
  | 'history'
  | 'preview';

interface PreviewLogEntry {
  level: 'log' | 'info' | 'warn' | 'error';
  message: string;
}

interface UniversalConsolePanelProps {
  executionResult: WorkspaceExecutionResult | null;
  running: boolean;
  stdinValue: string;
  onStdinChange: (val: string) => void;
  terminalLines: string[];
  onClearConsole: () => void;
  onStopExecution: () => void;
  sessions: SessionHistoryItem[];
  loadingSessions: boolean;
  onLoadSessionCode: (code: string, title: string, language: string) => void;
  activeFiles: WorkspaceFile[];
  activeFilePath?: string | null;
  activeLanguageId?: string;
  previewRevision?: number;
  activeRuntime?: LanguageRuntimeConfig;
  activeFramework?: FrameworkConfig;
  providerAvailable: boolean;
}

export function UniversalConsolePanel({
  executionResult,
  running,
  stdinValue,
  onStdinChange,
  terminalLines,
  onClearConsole,
  onStopExecution,
  sessions,
  loadingSessions,
  onLoadSessionCode,
  activeFiles,
  activeFilePath,
  activeLanguageId,
  previewRevision = 0,
  activeRuntime,
  activeFramework,
  providerAvailable,
}: UniversalConsolePanelProps) {
  const [tab, setTab] = useState<ConsoleTab>('output');
  const [previewLogs, setPreviewLogs] = useState<PreviewLogEntry[]>([]);
  const previewId = useId();
  const termContainerRef = useRef<HTMLDivElement>(null);
  const termInstanceRef = useRef<import('@xterm/xterm').Terminal | null>(null);
  const fitAddonRef = useRef<import('@xterm/addon-fit').FitAddon | null>(null);
  const writtenCountRef = useRef(0);
  const [xtermReady, setXtermReady] = useState(false);

  const compileErrorText = executionResult?.compileOutput?.trim() ?? '';
  const runtimeErrorText =
    executionResult?.runtimeError?.trim() ||
    (!compileErrorText && !executionResult?.ok ? executionResult?.stderr?.trim() ?? '' : '');

  useEffect(() => {
    if (!executionResult) return;
    if (executionResult.executionMode === 'browser-preview') {
      setTab('preview');
    } else if (executionResult.status === 'compile_error' || compileErrorText) {
      setTab('compile_errors');
    } else if (
      executionResult.status === 'runtime_error' ||
      executionResult.status === 'timed_out' ||
      runtimeErrorText ||
      executionResult.status === 'unavailable'
    ) {
      setTab(executionResult.status === 'unavailable' ? 'output' : 'runtime_errors');
    } else {
      setTab('output');
    }
  }, [executionResult, compileErrorText, runtimeErrorText]);

  useEffect(() => {
    setPreviewLogs([]);
  }, [previewRevision, activeFilePath, activeFiles]);

  useEffect(() => {
    const onPreviewMessage = (event: MessageEvent) => {
      const data = event.data as {
        source?: string;
        previewId?: string;
        level?: PreviewLogEntry['level'];
        message?: string;
      } | null;
      if (!data || data.source !== 'codeflow-web-preview' || data.previewId !== previewId) {
        return;
      }
      setPreviewLogs((prev) => [
        ...prev.slice(-49),
        {
          level: data.level || 'log',
          message: String(data.message ?? ''),
        },
      ]);
    };
    window.addEventListener('message', onPreviewMessage);
    return () => window.removeEventListener('message', onPreviewMessage);
  }, [previewId]);

  useEffect(() => {
    let disposed = false;
    const el = termContainerRef.current;
    if (!el || typeof window === 'undefined' || import.meta.env.VITEST) {
      return;
    }

    const mountXterm = async () => {
      try {
        const [{ Terminal }, { FitAddon }] = await Promise.all([
          import('@xterm/xterm'),
          import('@xterm/addon-fit'),
        ]);
        if (disposed || !el) return;

        const term = new Terminal({
          convertEol: true,
          fontSize: 12,
          fontFamily: 'JetBrains Mono, ui-monospace, monospace',
          theme: {
            background: '#111827',
            foreground: '#E2E8F0',
            cursor: '#8B7CF6',
          },
          disableStdin: true,
          scrollback: 1000,
        });
        const fit = new FitAddon();
        term.loadAddon(fit);
        term.open(el);
        fit.fit();

        termInstanceRef.current = term;
        fitAddonRef.current = fit;
        writtenCountRef.current = 0;
        setXtermReady(true);
      } catch {
        setXtermReady(false);
      }
    };

    void mountXterm();

    const onResize = () => {
      try {
        fitAddonRef.current?.fit();
      } catch {
        // Ignore fit errors during panel teardown
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', onResize);
      termInstanceRef.current?.dispose();
      termInstanceRef.current = null;
      fitAddonRef.current = null;
      setXtermReady(false);
    };
  }, []);

  useEffect(() => {
    const term = termInstanceRef.current;
    if (!term || !xtermReady) return;
    if (terminalLines.length < writtenCountRef.current) {
      term.clear();
      writtenCountRef.current = 0;
    }
    while (writtenCountRef.current < terminalLines.length) {
      term.writeln(terminalLines[writtenCountRef.current]);
      writtenCountRef.current += 1;
    }
    fitAddonRef.current?.fit();
  }, [terminalLines, xtermReady, tab]);

  const builtPreview = useMemo(
    () =>
      buildWebPreviewDocument({
        files: activeFiles,
        activeFilePath,
        activeLanguageId,
        previewId,
      }),
    [activeFiles, activeFilePath, activeLanguageId, previewId]
  );

  const formattedTime = useMemo(() => {
    if (!executionResult) return null;
    if (typeof executionResult.executionTimeSec === 'number') {
      return `${executionResult.executionTimeSec}s`;
    }
    if (typeof executionResult.durationMs === 'number' && executionResult.durationMs > 0) {
      return `${executionResult.durationMs}ms`;
    }
    return null;
  }, [executionResult]);

  const formattedMemory = useMemo(() => {
    if (!executionResult || typeof executionResult.memoryKb !== 'number') return null;
    if (executionResult.memoryKb >= 1024) {
      return `${executionResult.memoryKb} KB (${(executionResult.memoryKb / 1024).toFixed(1)} MB)`;
    }
    return `${executionResult.memoryKb} KB`;
  }, [executionResult]);

  const statusBadge = useMemo(() => {
    if (running) {
      return {
        text: `Executing ${activeRuntime?.displayName ?? ''} via server runtime…`.trim(),
        cls: 'text-[#8B7CF6]',
      };
    }
    if (!executionResult) {
      return { text: 'Ready', cls: 'text-slate-400' };
    }
    switch (executionResult.status) {
      case 'completed':
        return {
          text: executionResult.statusDescription || 'Accepted · Completed',
          cls: 'text-[#16A37A]',
        };
      case 'compile_error':
        return { text: 'Compilation Error', cls: 'text-amber-300' };
      case 'runtime_error':
        return {
          text: executionResult.statusDescription || 'Runtime Error',
          cls: 'text-rose-400',
        };
      case 'preview_ready':
        return { text: 'Browser Preview Ready', cls: 'text-[#16A37A]' };
      case 'editor_only':
        return { text: 'Editor Validation Only', cls: 'text-slate-300' };
      case 'unavailable':
        return { text: 'Execution Unavailable', cls: 'text-amber-400' };
      case 'stopped':
        return { text: 'Stopped by User', cls: 'text-amber-400' };
      case 'timed_out':
        return { text: 'Time Limit Exceeded', cls: 'text-rose-400' };
      default:
        return {
          text: `Failed · Exit ${executionResult.exitCode ?? 1}`,
          cls: 'text-rose-400',
        };
    }
  }, [executionResult, running, activeRuntime?.displayName]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#111827] text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] bg-[#0F172A] px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'output', label: 'Output', icon: CheckCircle2 },
              {
                id: 'compile_errors',
                label: compileErrorText ? 'Compilation Errors (1)' : 'Compilation Errors',
                icon: AlertTriangle,
              },
              {
                id: 'runtime_errors',
                label: runtimeErrorText ? 'Runtime Errors (1)' : 'Runtime Errors',
                icon: AlertOctagon,
              },
              { id: 'input', label: 'Input (stdin)', icon: TerminalIcon },
              { id: 'terminal', label: 'Terminal Log', icon: TerminalIcon },
              { id: 'history', label: 'History', icon: History },
              { id: 'preview', label: 'Web Preview', icon: Globe },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const hasAlert =
              (item.id === 'compile_errors' && Boolean(compileErrorText)) ||
              (item.id === 'runtime_errors' && Boolean(runtimeErrorText));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
                  tab === item.id
                    ? 'bg-[#635BDB] text-white'
                    : hasAlert
                    ? 'text-rose-300 hover:bg-slate-800'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                )}
              >
                <Icon className="h-3 w-3" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          {formattedTime && (
            <span className="inline-flex items-center gap-1 rounded bg-slate-800/90 px-2 py-0.5 font-mono text-slate-300">
              <Clock className="h-3 w-3 text-[#8B7CF6]" />
              {formattedTime}
            </span>
          )}
          {formattedMemory && (
            <span className="inline-flex items-center gap-1 rounded bg-slate-800/90 px-2 py-0.5 font-mono text-slate-300">
              <Cpu className="h-3 w-3 text-emerald-400" />
              {formattedMemory}
            </span>
          )}
          {executionResult?.exitCode !== undefined && executionResult?.exitCode !== null && (
            <span className="font-mono text-slate-400">
              exit <strong className="text-slate-200">{executionResult.exitCode}</strong>
            </span>
          )}
          <span
            role="status"
            aria-live="polite"
            className={cn('inline-flex items-center gap-1.5 font-medium', statusBadge.cls)}
          >
            {running ? <Loader2 className="h-3 w-3 animate-spin" /> : <Clock className="h-3 w-3" />}
            {statusBadge.text}
          </span>
          {running && (
            <button
              type="button"
              onClick={onStopExecution}
              className="inline-flex items-center gap-1 rounded bg-rose-600/90 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-rose-600"
            >
              <Square className="h-2.5 w-2.5 fill-current" /> Stop
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setPreviewLogs([]);
              onClearConsole();
            }}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <Trash2 className="h-3 w-3" /> Clear
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3 font-mono text-xs leading-relaxed">
        <div className={cn('h-full w-full', tab !== 'terminal' && 'hidden')}>
          <div ref={termContainerRef} className={cn('h-full min-h-[140px] w-full', !xtermReady && 'hidden')} />
          {!xtermReady && (
            <div className="space-y-1 text-slate-300">
              {terminalLines.length === 0 ? (
                <p className="text-slate-500">
                  Terminal ready. Run code to execute in {activeRuntime?.displayName ?? 'the configured runtime'}{' '}
                  ({activeRuntime?.executionMode ?? 'external-provider'}).
                </p>
              ) : (
                terminalLines.map((line, i) => (
                  <div key={`${i}-${line.slice(0, 12)}`} className="whitespace-pre-wrap break-words">
                    {line}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {tab === 'output' && (
          <div role="region" aria-label="Program Output">
            {running && (
              <div className="mb-2 flex items-center gap-2 rounded-[8px] border border-[#635BDB]/40 bg-[#635BDB]/10 px-3 py-2 font-sans text-xs text-slate-200">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#8B7CF6]" />
                <span>Executing {activeRuntime?.displayName ?? 'code'} via Express execution API…</span>
              </div>
            )}
            {executionResult?.unavailableReason ? (
              <div className="rounded-[8px] border border-amber-500/30 bg-amber-950/30 p-3 font-sans text-xs text-amber-200">
                <strong>Execution Unavailable:</strong> {executionResult.unavailableReason}
              </div>
            ) : executionResult?.stdout ? (
              <pre className="whitespace-pre-wrap break-words text-emerald-300">
                {executionResult.stdout}
              </pre>
            ) : (
              <p className="text-slate-500">No standard output recorded yet.</p>
            )}
          </div>
        )}

        {tab === 'compile_errors' && (
          <div role="region" aria-label="Compilation Errors">
            {compileErrorText ? (
              <pre className="whitespace-pre-wrap break-words rounded-[8px] border border-amber-500/40 bg-amber-950/30 p-3 text-amber-200">
                {compileErrorText}
              </pre>
            ) : (
              <p className="text-slate-500">No compilation errors reported.</p>
            )}
          </div>
        )}

        {tab === 'runtime_errors' && (
          <div role="region" aria-label="Runtime Errors">
            {runtimeErrorText ? (
              <pre className="whitespace-pre-wrap break-words rounded-[8px] border border-rose-500/40 bg-rose-950/40 p-3 text-rose-300">
                {runtimeErrorText}
              </pre>
            ) : (
              <p className="text-slate-500">No runtime errors or timeouts reported.</p>
            )}
          </div>
        )}

        {tab === 'input' && (
          <div className="space-y-2">
            <label htmlFor="playground-stdin-input" className="block font-sans text-xs text-slate-300">
              Standard input (<code className="text-slate-100">stdin</code> passed to program execution):
            </label>
            <textarea
              id="playground-stdin-input"
              aria-label="Standard input (stdin)"
              rows={4}
              value={stdinValue}
              onChange={(e) => onStdinChange(e.target.value)}
              placeholder="Enter program standard input lines (stdin)…"
              className="w-full rounded-[8px] border border-slate-700 bg-slate-900 p-2.5 font-mono text-xs text-slate-100 outline-none focus:border-[#635BDB]"
            />
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-1.5 font-sans">
            {loadingSessions ? (
              <p className="text-xs text-slate-400">Loading execution history…</p>
            ) : sessions.length === 0 ? (
              <p className="text-xs text-slate-500">No execution runs persisted yet.</p>
            ) : (
              sessions.slice(0, 15).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-200">{item.title}</span>{' '}
                    <span className="text-slate-400">· {item.language}</span>
                    {item.exitCode !== null && item.exitCode !== undefined && (
                      <span className="ml-2 font-mono text-[11px] text-slate-400">
                        exit {item.exitCode}
                      </span>
                    )}
                    {item.durationMs !== null && item.durationMs !== undefined && (
                      <span className="ml-2 font-mono text-[11px] text-slate-400">
                        {item.durationMs}ms
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-slate-400">
                      {formatRelativeDate(item.createdAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onLoadSessionCode(item.code, item.title, item.language)}
                      className="font-semibold text-[#8B7CF6] hover:underline"
                    >
                      Open Code
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'preview' && (
          <div className="flex h-full min-h-[160px] flex-col gap-2 font-sans">
            {activeFramework && activeFramework.executionMode === 'external-server' && (
              <div className="rounded-[8px] border border-amber-500/30 bg-amber-950/30 p-2.5 text-xs text-amber-200">
                <strong>{activeFramework.name}</strong> requires an external server execution provider ({activeFramework.devCommand} on port {activeFramework.previewPort}).{' '}
                {providerAvailable
                  ? `Ensure workspace has ${activeFramework.configFile} configured.`
                  : 'No external execution provider is configured, so framework dev servers cannot start.'}
              </div>
            )}

            {builtPreview.html ? (
              <>
                <iframe
                  key={`${previewId}-${previewRevision}`}
                  title="Sandboxed Web Preview"
                  sandbox="allow-scripts"
                  srcDoc={builtPreview.html}
                  className="h-full min-h-[150px] w-full flex-1 rounded-[8px] border border-slate-700 bg-white"
                />
                {previewLogs.length > 0 && (
                  <div className="max-h-24 overflow-y-auto rounded-[8px] border border-slate-800 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px]">
                    {previewLogs.map((entry, idx) => (
                      <div
                        key={`${idx}-${entry.message.slice(0, 10)}`}
                        className={cn(
                          entry.level === 'error'
                            ? 'text-rose-300'
                            : entry.level === 'warn'
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                        )}
                      >
                        [{entry.level}] {entry.message}
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-400">
                Add an <code className="text-slate-200">index.html</code>, <code className="text-slate-200">.css</code>, or <code className="text-slate-200">.md</code> file (alongside any workspace <code className="text-slate-200">.js</code> files) to render a live sandboxed HTML, CSS, and JavaScript preview here.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
