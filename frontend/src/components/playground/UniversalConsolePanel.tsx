import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Globe,
  History,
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

type ConsoleTab = 'terminal' | 'output' | 'errors' | 'input' | 'history' | 'preview';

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
  const [tab, setTab] = useState<ConsoleTab>('terminal');
  const [previewLogs, setPreviewLogs] = useState<PreviewLogEntry[]>([]);
  const previewId = useId();
  const termContainerRef = useRef<HTMLDivElement>(null);
  const termInstanceRef = useRef<import('@xterm/xterm').Terminal | null>(null);
  const fitAddonRef = useRef<import('@xterm/addon-fit').FitAddon | null>(null);
  const writtenCountRef = useRef(0);
  const [xtermReady, setXtermReady] = useState(false);

  useEffect(() => {
    if (executionResult?.stderr && !executionResult.ok) {
      setTab(executionResult.executionMode === 'browser-preview' ? 'preview' : 'errors');
    } else if (executionResult?.executionMode === 'browser-preview') {
      setTab('preview');
    }
  }, [executionResult]);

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

  const statusBadge = useMemo(() => {
    if (running) {
      return {
        text:
          activeRuntime?.executionMode === 'browser-sandbox'
            ? 'Running in browser sandbox…'
            : 'Running via execution provider…',
        cls: 'text-[#8B7CF6]',
      };
    }
    if (!executionResult) {
      return { text: 'Ready', cls: 'text-slate-400' };
    }
    switch (executionResult.status) {
      case 'completed':
        return { text: `Completed (${executionResult.durationMs}ms)`, cls: 'text-[#16A37A]' };
      case 'preview_ready':
        return { text: 'Sandbox Preview Ready', cls: 'text-[#16A37A]' };
      case 'editor_only':
        return { text: 'Editor Validation Only', cls: 'text-slate-300' };
      case 'unavailable':
        return { text: 'Execution Unavailable', cls: 'text-amber-400' };
      case 'stopped':
        return { text: 'Stopped by User', cls: 'text-amber-400' };
      case 'timed_out':
        return { text: `Timed Out (${executionResult.durationMs}ms)`, cls: 'text-rose-400' };
      default:
        return {
          text: `Failed · Exit ${executionResult.exitCode ?? 1} (${executionResult.durationMs}ms)`,
          cls: 'text-rose-400',
        };
    }
  }, [executionResult, running, activeRuntime?.executionMode]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#111827] text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] bg-[#0F172A] px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'terminal', label: 'Terminal', icon: TerminalIcon },
              { id: 'output', label: 'Output', icon: CheckCircle2 },
              {
                id: 'errors',
                label: executionResult?.stderr ? 'Errors (1)' : 'Errors',
                icon: AlertTriangle,
              },
              { id: 'input', label: 'Input (stdin)', icon: TerminalIcon },
              { id: 'history', label: 'Execution History', icon: History },
              { id: 'preview', label: 'Web Preview', icon: Globe },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
                  tab === item.id
                    ? 'bg-[#635BDB] text-white'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                )}
              >
                <Icon className="h-3 w-3" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-[11px]">
          {executionResult?.exitCode !== undefined && executionResult?.exitCode !== null && (
            <span className="font-mono text-slate-400">
              exit <strong className="text-slate-200">{executionResult.exitCode}</strong>
            </span>
          )}
          <span className={cn('inline-flex items-center gap-1 font-medium', statusBadge.cls)}>
            <Clock className="h-3 w-3" />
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
                  ({activeRuntime?.executionMode ?? 'browser-sandbox'}).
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
          <div>
            {executionResult?.stdout ? (
              <pre className="whitespace-pre-wrap break-words text-emerald-300">
                {executionResult.stdout}
              </pre>
            ) : executionResult?.unavailableReason ? (
              <div className="rounded-[8px] border border-amber-500/30 bg-amber-950/30 p-3 text-amber-200">
                {executionResult.unavailableReason}
              </div>
            ) : (
              <p className="text-slate-500">No standard output recorded yet.</p>
            )}
          </div>
        )}

        {tab === 'errors' && (
          <div>
            {executionResult?.stderr ? (
              <pre className="whitespace-pre-wrap break-words rounded-[8px] border border-rose-500/30 bg-rose-950/40 p-3 text-rose-300">
                {executionResult.stderr}
              </pre>
            ) : (
              <p className="text-slate-500">No compiler or runtime stderr reported.</p>
            )}
          </div>
        )}

        {tab === 'input' && (
          <div className="space-y-2">
            <label className="block font-sans text-xs text-slate-300">
              Standard input (<code className="text-slate-100">stdin</code> / JavaScript{' '}
              <code className="text-slate-100">input</code> array):
            </label>
            <textarea
              rows={4}
              value={stdinValue}
              onChange={(e) => onStdinChange(e.target.value)}
              placeholder='Enter stdin lines (or a JSON array such as [42, "hello"] for JavaScript input)…'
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
