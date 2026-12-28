import { useState } from 'react';
import {
  AlertCircle,
  Bug,
  Check,
  CheckCircle2,
  FlaskConical,
  Gauge,
  GitCompare,
  Lightbulb,
  Loader2,
  MessageCircle,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { ApiErrorBanner } from '../ui/ApiErrorBanner';
import type { AiTaskResponse } from '../../types/domain';

export type PlaygroundAiTask =
  | 'explain-selection'
  | 'debug'
  | 'optimize'
  | 'compare'
  | 'code-analysis'
  | 'tests'
  | 'error-explain'
  | 'generate-code';

interface PlaygroundAiPanelProps {
  languageName: string;
  filename: string;
  selectedText: string;
  lastError?: string;
  aiLoading: boolean;
  aiError: string | null;
  aiResponse: AiTaskResponse | null;
  activeTaskLabel: string | null;
  onRunAiTask: (task: PlaygroundAiTask, label: string, extra?: { prompt?: string }) => void;
  onApplyGeneratedCode?: (code: string) => void;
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
  onApplyGeneratedCode,
  onOpenInTutor,
}: PlaygroundAiPanelProps) {
  const [genPrompt, setGenPrompt] = useState('');

  const actions: Array<{
    task: PlaygroundAiTask;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    disabled?: boolean;
  }> = [
    {
      task: 'explain-selection',
      label: selectedText.trim() ? 'Explain Selection' : 'Explain Code',
      icon: Lightbulb,
    },
    { task: 'debug', label: 'Debug Code', icon: Bug },
    { task: 'optimize', label: 'Optimize Code', icon: Gauge },
    { task: 'compare', label: 'Compare Code', icon: GitCompare },
    { task: 'code-analysis', label: 'Analyze Code', icon: Sparkles },
    { task: 'tests', label: 'Generate Tests', icon: FlaskConical },
    {
      task: 'error-explain',
      label: 'Explain Error',
      icon: AlertCircle,
      disabled: !lastError,
    },
  ];

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = genPrompt.trim() || `Write an idiomatic ${languageName} example`;
    onRunAiTask('generate-code', 'Generate Code', { prompt });
  };

  const generatedCode = (aiResponse?.generated_code || aiResponse?.code || '').trim();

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

        <form onSubmit={handleGenerate} className="space-y-1.5 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-2.5">
          <label htmlFor="ai-generate-prompt" className="block text-[11px] font-semibold text-[#172033]">
            Generate {languageName} Code
          </label>
          <div className="flex gap-1.5">
            <input
              id="ai-generate-prompt"
              type="text"
              value={genPrompt}
              onChange={(e) => setGenPrompt(e.target.value)}
              placeholder={`Describe ${languageName} task to generate…`}
              className="h-8 min-w-0 flex-1 rounded-[8px] border border-[#E5E7EB] bg-white px-2.5 text-xs outline-none focus:border-[#635BDB]"
            />
            <Button type="submit" size="sm" disabled={aiLoading}>
              <Wand2 className="h-3 w-3" /> Generate
            </Button>
          </div>
        </form>

        {selectedText.trim() && (
          <div className="rounded-[8px] border border-[#635BDB]/30 bg-[#EEF0FF]/50 px-2.5 py-1.5 text-[11px] text-[#172033]">
            Selection ready ({selectedText.length} chars) — click{' '}
            <strong>Explain Selection</strong>.
          </div>
        )}

        {aiLoading && (
          <div className="flex items-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#635BDB]" />
            <span>Running {activeTaskLabel || 'AI analysis'} for {languageName}…</span>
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

            {generatedCode && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Generated {languageName} Code
                  </p>
                  {onApplyGeneratedCode && (
                    <button
                      type="button"
                      onClick={() => onApplyGeneratedCode(generatedCode)}
                      className="inline-flex items-center gap-1 rounded bg-[#635BDB] px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-[#5249c9]"
                    >
                      <Check className="h-3 w-3" /> Apply to Editor
                    </button>
                  )}
                </div>
                <pre className="max-h-48 overflow-auto rounded-[8px] border border-[#1F2937] bg-[#111827] p-2.5 font-mono text-[11px] text-slate-100">
                  {generatedCode}
                </pre>
              </div>
            )}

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
              Choose an action above to explain, debug, optimize, compare, or generate {languageName} code via the LangGraph AI service.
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
