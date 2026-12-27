import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Terminal as TerminalIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

interface TerminalProps {
  output: string;
  error?: string;
  inputValue: string;
  onInputChange: (val: string) => void;
  statusNote?: string;
  onClear?: () => void;
}

export function Terminal({
  output,
  error,
  inputValue,
  onInputChange,
  statusNote,
  onClear,
}: TerminalProps) {
  const [tab, setTab] = useState<'output' | 'input' | 'errors'>(error ? 'errors' : 'output');

  return (
    <div className="flex flex-col overflow-hidden rounded-[12px] border border-[#1F2937] bg-[#111827] text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] bg-[#0F172A] px-3.5 py-2">
        <div className="flex items-center gap-1">
          <span className="mr-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <TerminalIcon className="h-3.5 w-3.5 text-[#8B7CF6]" />
            Console
          </span>
          {(
            [
              { id: 'output', label: 'Output' },
              { id: 'input', label: 'Input' },
              { id: 'errors', label: error ? 'Errors (1)' : 'Errors' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                tab === item.id
                  ? 'bg-[#635BDB] text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          {error ? (
            <span className="inline-flex items-center gap-1 text-rose-400">
              <AlertTriangle className="h-3 w-3" /> Error detected
            </span>
          ) : output ? (
            <span className="inline-flex items-center gap-1 text-[#16A37A]">
              <CheckCircle2 className="h-3 w-3" /> Executed
            </span>
          ) : null}
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              className="rounded px-2 py-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="min-h-[135px] p-3.5 font-mono text-xs leading-relaxed">
        {tab === 'output' && (
          <div>
            {output ? (
              <pre className="whitespace-pre-wrap break-words text-emerald-300">{output}</pre>
            ) : (
              <p className="text-slate-500">
                Click <span className="text-slate-300">Run Code</span> to execute JavaScript in the isolated browser sandbox.
              </p>
            )}
            {statusNote && (
              <p className="mt-3 border-t border-slate-800 pt-2 font-sans text-[11px] text-slate-400">
                {statusNote}
              </p>
            )}
          </div>
        )}

        {tab === 'input' && (
          <div className="space-y-2">
            <label className="block font-sans text-xs text-slate-400">
              Program input (JSON array passed as <code className="text-slate-200">input</code>):
            </label>
            <textarea
              rows={3}
              value={inputValue}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder='e.g. [78, 92] or ["Ada"]'
              className="w-full rounded-[8px] border border-slate-700 bg-slate-900 p-2.5 font-mono text-xs text-slate-100 outline-none focus:border-[#635BDB]"
            />
          </div>
        )}

        {tab === 'errors' && (
          <div>
            {error ? (
              <pre className="whitespace-pre-wrap break-words rounded-[8px] border border-rose-500/30 bg-rose-950/40 p-3 text-rose-300">
                {error}
              </pre>
            ) : (
              <p className="text-slate-500">No syntax or runtime errors reported.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
