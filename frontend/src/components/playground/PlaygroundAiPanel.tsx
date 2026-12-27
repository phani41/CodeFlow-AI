import {
  AlertCircle,
  Bug,
  CheckCircle2,
  FlaskConical,
  Gauge,
  Lightbulb,
  Loader2,
  MessageCircle,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { ApiErrorBanner } from '../ui/ApiErrorBanner';
import type { AiTaskResponse } from '../../types/domain';

export type PlaygroundAiTask =
  | 'code-analysis'
  | 'explain-selection'
  | 'concepts'
  | 'find-bugs'
  | 'suggest-improvements'
  | 'tests'
  | 'error-explain'
  | 'performance';

interface PlaygroundAiPanelProps {
  languageName: string;
  filename: string;
  selectedText: string;
  lastError?: string;
  aiLoading: boolean;
  aiError: string | null;
  aiResponse: AiTaskResponse | null;
  activeTaskLabel: string | null;
  onRunAiTask: (task: PlaygroundAiTask, label: string) => void;
  onOpenInTutor: () => void;
}

export function PlaygroundAiPanel({
  languageName,
  filename,
  selectedText,
  lastError,
  aiLoading,
  aiError,
  aiResponse,
  activeTaskLabel,
  onRunAiTask,
  onOpenInTutor,
}: PlaygroundAiPanelProps) {
  const actions: Array<{
    task: PlaygroundAiTask;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    disabled?: boolean;
  }> = [
    { task: 'code-analysis', label: 'Analyze Code', icon: Sparkles },
    {
      task: 'explain-selection',
      label: selectedText.trim() ? 'Explain Selection' : 'Explain Code',
      icon: Lightbulb,
    },
    { task: 'concepts', label: 'Explain Concepts', icon: Sparkles },
    { task: 'find-bugs', label: 'Find Bugs', icon: Bug },
    { task: 'suggest-improvements', label: 'Suggest Improvements', icon: Wrench },
    { task: 'tests', label: 'Generate Tests', icon: FlaskConical },
    {
      task: 'error-explain',
      label: 'Explain Error',
      icon: AlertCircle,
      disabled: !lastError,
    },
    { task: 'performance', label: 'Performance Tips', icon: Gauge },
  ];

  return (
    <aside className="flex h-full min-h-0 flex-col bg-white">
      <div className="border-b border-[#E5E7EB] px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-[8px] bg-[#EEF0FF] text-[#635BDB]">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="text-xs font-bold text-[#172033]">AI Assistant</h2>
              <p className="truncate text-[11px] text-[#64748B]">
                {languageName} · {filename}
              </p>
            </div>
          </div>
          <Badge variant="default">LangGraph</Badge>
        </div>
      </div>

      <div className="flex-1 space-y-3.5 overflow-y-auto p-3.5">
        <div className="grid grid-cols-2 gap-1.5">
          {actions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.task}
                type="button"
                disabled={aiLoading || act.disabled}
                onClick={() => onRunAiTask(act.task, act.label)}
                title={
                  act.task === 'error-explain' && !lastError
                    ? 'Run code with a compiler or runtime error first'
                    : act.label
                }
                className="flex items-center gap-1.5 rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-2 text-left text-[11px] font-semibold text-[#172033] transition-colors hover:border-[#635BDB]/50 hover:bg-[#EEF0FF]/60 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-[#635BDB]" />
                <span className="truncate">{act.label}</span>
              </button>
            );
          })}
        </div>

        {selectedText.trim() && (
          <div className="rounded-[8px] border border-[#635BDB]/30 bg-[#EEF0FF]/50 px-2.5 py-1.5 text-[11px] text-[#172033]">
            Selection ready ({selectedText.length} chars) — click{' '}
            <strong>Explain Selection</strong>.
          </div>
        )}

        {aiLoading && (
          <div className="flex items-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#635BDB]" />
            <span>Running {activeTaskLabel || 'AI analysis'}…</span>
          </div>
        )}

        {aiError && <ApiErrorBanner title="AI Service Error" message={aiError} />}

        {aiResponse ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              {activeTaskLabel && <Badge variant="primary">{activeTaskLabel}</Badge>}
              {aiResponse.mode && (
                <Badge variant={aiResponse.mode === 'llm' ? 'success' : 'warning'}>
                  {aiResponse.mode === 'llm' ? 'LLM Mode' : 'Local Retrieval'}
                </Badge>
              )}
            </div>

            {aiResponse.concepts && aiResponse.concepts.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {aiResponse.concepts.map((c) => (
                  <Badge key={c} variant="secondary">
                    {c}
                  </Badge>
                ))}
              </div>
            )}

            {aiResponse.explanation && (
              <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#172033] whitespace-pre-wrap">
                {aiResponse.explanation}
              </div>
            )}

            {aiResponse.tests && aiResponse.tests.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Suggested Test Cases
                </p>
                {aiResponse.tests.map((t, idx) => (
                  <div
                    key={`${t.label || idx}`}
                    className="rounded-[8px] border border-[#E5E7EB] bg-white p-2 font-mono text-[11px]"
                  >
                    <span className="font-semibold text-[#635BDB]">{t.category || 'case'}</span>:{' '}
                    {JSON.stringify(t.input ?? [])} &rarr; {String(t.expected ?? '')}
                  </div>
                ))}
              </div>
            )}

            {aiResponse.suggestions && aiResponse.suggestions.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Suggestions
                </p>
                {aiResponse.suggestions.map((s) => (
                  <div
                    key={s}
                    className="flex items-start gap-2 rounded-[8px] border border-[#E5E7EB] bg-white p-2.5 text-xs text-[#64748B]"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A37A]" />
                    <span>{s}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          !aiLoading &&
          !aiError && (
            <p className="rounded-[10px] border border-dashed border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#64748B]">
              Choose an action above to analyze your {languageName} code, diagnose compiler errors, or generate tests via the LangGraph AI service.
            </p>
          )
        )}

        <div className="border-t border-[#E5E7EB] pt-3">
          <Button variant="outline" size="sm" className="w-full" onClick={onOpenInTutor}>
            <MessageCircle className="h-3.5 w-3.5 text-[#635BDB]" />
            Open in AI Tutor
          </Button>
        </div>
      </div>
    </aside>
  );
}
