import { useState } from 'react';
import { BookOpen, Check, Copy, Send, Sparkles } from 'lucide-react';
import type { TutorMessage } from '../../types/domain';
import { SUGGESTED_TUTOR_QUESTIONS } from '../../data/starterTemplates';
import { formatShortTime } from '../../utils/format';
import { cn } from '../../utils/cn';
import { Button } from '../../components/ui/Button';

interface AIChatProps {
  messages: TutorMessage[];
  busy: boolean;
  onSend: (question: string) => void;
  onCopySuccess?: () => void;
}

function formatSourceLabel(src: string | { source?: string; topic?: string }): string {
  if (typeof src === 'string') return src;
  return src.source || src.topic || 'Reference';
}

export function AIChat({ messages, busy, onSend, onCopySuccess }: AIChatProps) {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || busy) return;
    onSend(input.trim());
    setInput('');
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback ignored if blocked in headless environment
    }
    setCopiedId(id);
    onCopySuccess?.();
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="flex h-[600px] flex-col overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-white shadow-card">
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[#172033]">CodeFlow AI Tutor</h2>
            <p className="text-[11px] text-[#64748B]">
              Grounded in LangGraph agents and ChromaDB programming notes
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[#EEF0FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#635BDB]">
          LangGraph AI
        </span>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="grid h-12 w-12 place-items-center rounded-[14px] bg-[#EEF0FF] text-[#635BDB]">
              <Sparkles className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#172033]">Ask anything about your code</h3>
            <p className="mt-1 max-w-md text-xs text-[#64748B]">
              Choose a suggested prompt below or attach a code snippet on the right for persisted AI guidance.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {SUGGESTED_TUTOR_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSend(q)}
                  className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#172033] transition-colors hover:border-[#635BDB]/40 hover:bg-[#EEF0FF]/60"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isStudent = msg.role === 'student';
            const msgTime = msg.createdAt || msg.timestamp || '';
            const sourceLabels = (msg.sources ?? []).map(formatSourceLabel).filter(Boolean);
            return (
              <div
                key={msg.id}
                className={cn('flex gap-3', isStudent ? 'justify-end' : 'justify-start')}
              >
                <div
                  className={cn(
                    'max-w-[85%] rounded-[12px] px-4 py-3 text-sm',
                    isStudent
                      ? 'bg-[#635BDB] text-white'
                      : 'border border-[#E5E7EB] bg-[#F8FAFC] text-[#172033]'
                  )}
                >
                  <div className="mb-1 flex items-center justify-between gap-4 text-[11px] opacity-80">
                    <span className="font-semibold">{isStudent ? 'You' : 'CodeFlow AI Tutor'}</span>
                    {msgTime && <span>{formatShortTime(msgTime)}</span>}
                  </div>
                  <p className="whitespace-pre-wrap text-xs leading-relaxed sm:text-[13px]">
                    {msg.content}
                  </p>

                  {msg.codeSnippet && (
                    <pre className="mt-2.5 overflow-x-auto rounded-[10px] bg-[#111827] p-3 font-mono text-xs text-slate-200">
                      <code>{msg.codeSnippet}</code>
                    </pre>
                  )}

                  {!isStudent && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
                        {sourceLabels.length > 0 && (
                          <>
                            <BookOpen className="h-3 w-3 text-[#635BDB]" />
                            <span>Notes: {sourceLabels.join(', ')}</span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            msg.id,
                            `${msg.content}${msg.codeSnippet ? `\n\n${msg.codeSnippet}` : ''}`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#64748B] hover:bg-white hover:text-[#172033]"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3 text-[#16A37A]" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copy
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {busy && (
          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <span className="h-2 w-2 animate-bounce rounded-full bg-[#635BDB]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-[#635BDB] [animation-delay:0.15s]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-[#8B7CF6] [animation-delay:0.3s]" />
            <span>Querying CodeFlow AI Tutor…</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="border-t border-[#E5E7EB] bg-white p-3">
        <div className="flex flex-wrap gap-1.5 pb-2">
          {SUGGESTED_TUTOR_QUESTIONS.slice(0, 3).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onSend(q)}
              className="rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 text-[11px] text-[#64748B] hover:border-[#635BDB]/40 hover:text-[#635BDB]"
            >
              {q}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder="Ask a question about execution, variables, loops, or bugs…"
            className="flex-1 resize-none rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-sm text-[#172033] outline-none focus:border-[#635BDB] focus:bg-white"
          />
          <Button type="submit" disabled={busy || !input.trim()} className="h-10 shrink-0">
            <Send className="h-4 w-4" />
            Send
          </Button>
        </div>
      </form>
    </div>
  );
}
