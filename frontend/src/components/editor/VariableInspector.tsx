import { Layers, Variable } from 'lucide-react';
import type { TraceVariableValue } from '../../types/domain';
import { cn } from '../../utils/cn';

interface VariableInspectorProps {
  variables: TraceVariableValue[];
  callStack: string[];
}

export function VariableInspector({ variables, callStack }: VariableInspectorProps) {
  return (
    <div className="space-y-4">
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#EEF0FF] text-[#635BDB]">
              <Variable className="h-4 w-4" />
            </span>
            <h3 className="text-sm font-bold text-[#172033]">Variables</h3>
          </div>
          <span className="text-xs text-[#64748B]">{variables.length} bindings</span>
        </div>

        {variables.length === 0 ? (
          <p className="rounded-[10px] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
            No variables initialized at this step yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {variables.map((item) => (
              <div
                key={item.name}
                className={cn(
                  'flex items-center justify-between gap-2 py-2.5 text-xs',
                  item.changed && 'rounded-lg bg-[#EEF0FF]/45 px-2'
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <code className="font-mono font-semibold text-[#635BDB]">{item.name}</code>
                    <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] text-[#64748B]">
                      {item.type}
                    </span>
                  </div>
                  {item.previousValue !== undefined && (
                    <p className="mt-0.5 font-mono text-[11px] text-[#64748B]">
                      was {item.previousValue}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 text-right">
                  <code className="break-all font-mono font-medium text-[#172033]">
                    {item.value}
                  </code>
                  {item.changed && (
                    <span className="rounded-full bg-[#16A37A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#16A37A]">
                      changed
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#F3F1FF] text-[#8B7CF6]">
              <Layers className="h-4 w-4" />
            </span>
            <h3 className="text-sm font-bold text-[#172033]">Call Stack</h3>
          </div>
          <span className="text-xs text-[#64748B]">Depth {callStack.length}</span>
        </div>

        <div className="flex flex-col-reverse gap-2">
          {callStack.map((frame, index) => {
            const isTop = index === callStack.length - 1;
            return (
              <div
                key={`${frame}-${index}`}
                className={cn(
                  'flex items-center justify-between rounded-[10px] border px-3 py-2 font-mono text-xs',
                  isTop
                    ? 'border-[#635BDB]/40 bg-[#EEF0FF] font-semibold text-[#635BDB]'
                    : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#64748B]'
                )}
              >
                <span>{frame}</span>
                {isTop && (
                  <span className="font-sans text-[10px] font-semibold uppercase tracking-wide">
                    Active
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
