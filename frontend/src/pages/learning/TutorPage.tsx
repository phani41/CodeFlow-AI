import { useEffect, useState } from 'react';
import { Code2, MessageSquare, Plus, Save, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { AIChat } from '../../features/ai/AIChat';
import { tutorApi } from '../../services/apiService';
import { useAppStore } from '../../store/useAppStore';
import { formatRelativeDate } from '../../utils/format';
import { cn } from '../../utils/cn';

const TUTOR_LANGUAGES = [
  'JavaScript',
  'TypeScript',
  'Python',
  'Java',
  'C',
  'C++',
  'Go',
  'SQL',
  'HTML',
  'CSS',
  'Rust',
  'C#',
  'PHP',
  'Ruby',
  'Kotlin',
  'Swift',
  'Dart',
  'Bash',
];

export function TutorPage() {
  const conversations = useAppStore((s) => s.conversations);
  const loadingConvs = useAppStore((s) => Boolean(s.loading.conversations));
  const convError = useAppStore((s) => s.errors.conversations);
  const playgroundDraft = useAppStore((s) => s.playgroundDraft);
  const playgroundLanguage = useAppStore((s) => s.playgroundLanguage);
  const profileLanguage = useAppStore((s) => s.profile.preferredLanguage);
  const fetchConversations = useAppStore((s) => s.fetchConversations);
  const fetchConversationDetail = useAppStore((s) => s.fetchConversationDetail);
  const createConversation = useAppStore((s) => s.createConversation);
  const updateConversationCode = useAppStore((s) => s.updateConversationCode);
  const deleteConversation = useAppStore((s) => s.deleteConversation);
  const fetchProgress = useAppStore((s) => s.fetchProgress);
  const notify = useAppStore((s) => s.notify);

  const [activeId, setActiveId] = useState<string>('');
  const [attachedCode, setAttachedCode] = useState('');
  const [language, setLanguage] = useState<string>(
    playgroundLanguage || profileLanguage || 'Python'
  );
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  useEffect(() => {
    void fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (!activeId && conversations.length > 0) {
      setActiveId(conversations[0].id);
    }
  }, [activeId, conversations]);

  useEffect(() => {
    if (!activeId) return;
    let mounted = true;
    void fetchConversationDetail(activeId)
      .then((conv) => {
        if (mounted) setAttachedCode(conv.attachedCode || '');
      })
      .catch(() => {
        // Error surfaced in store if needed
      });
    return () => {
      mounted = false;
    };
  }, [activeId, fetchConversationDetail]);

  const activeConv = conversations.find((c) => c.id === activeId);

  const handleNewConversation = async () => {
    setSendError(null);
    try {
      const created = await createConversation(
        `${language} tutoring thread`,
        playgroundDraft
      );
      setActiveId(created.id);
      setAttachedCode(created.attachedCode || playgroundDraft);
      notify('Started a new AI Tutor thread.', 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create conversation.';
      setSendError(msg);
      notify(msg, 'error');
    }
  };

  const handleSaveContextCode = async () => {
    if (!activeConv) return;
    try {
      await updateConversationCode(activeConv.id, attachedCode);
      notify('Attached code context saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update attached code.', 'error');
    }
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await deleteConversation(id);
      if (activeId === id) {
        const next = conversations.find((c) => c.id !== id);
        setActiveId(next?.id || '');
        setAttachedCode(next?.attachedCode || '');
      }
      notify('Conversation deleted.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete thread.', 'error');
    }
  };

  const handleSend = async (question: string) => {
    if (busy) return;
    setBusy(true);
    setSendError(null);

    try {
      let targetId = activeId;
      if (!targetId) {
        const created = await createConversation(question.slice(0, 48), attachedCode || playgroundDraft);
        targetId = created.id;
        setActiveId(targetId);
      }

      await tutorApi.invokeAi('tutor', {
        conversationId: targetId,
        language,
        question,
        code: attachedCode || activeConv?.attachedCode || playgroundDraft,
      });

      await fetchConversationDetail(targetId);
      void fetchProgress();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI Tutor service request failed.';
      setSendError(msg);
      notify(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Conversational AI Learning"
        title="AI Tutor"
        description="Ask step-by-step questions across Python, Java, C, C++, Go, SQL, TypeScript, JavaScript, HTML, CSS, and more."
        action={
          <Button onClick={() => void handleNewConversation()}>
            <Plus className="h-4 w-4" /> New Conversation
          </Button>
        }
      />

      {(convError || sendError) && (
        <ApiErrorBanner
          message={sendError || convError || 'Unable to load tutor conversations.'}
          onRetry={() => void fetchConversations()}
        />
      )}

      <div className="grid gap-4 xl:grid-cols-12">
        <aside className="space-y-3 rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card xl:col-span-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Conversations
            </span>
            <Badge variant="default">{conversations.length}</Badge>
          </div>

          {loadingConvs && conversations.length === 0 ? (
            <LoadingSkeleton rows={3} />
          ) : conversations.length === 0 ? (
            <EmptyState
              icon={<MessageSquare className="h-5 w-5" />}
              title="No tutoring threads yet"
              description="Click New Conversation or type a question in the chat to start a persisted session."
            />
          ) : (
            <div className="space-y-2">
              {conversations.map((conv) => {
                const active = conv.id === activeConv?.id;
                return (
                  <div
                    key={conv.id}
                    className={cn(
                      'flex items-start justify-between gap-1 rounded-[10px] border p-2.5 transition-colors',
                      active
                        ? 'border-[#635BDB]/50 bg-[#EEF0FF]'
                        : 'border-[#E5E7EB] bg-[#F8FAFC] hover:bg-white'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(conv.id);
                        setAttachedCode(conv.attachedCode || '');
                        setSendError(null);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <MessageSquare
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            active ? 'text-[#635BDB]' : 'text-[#64748B]'
                          )}
                        />
                        <p className="truncate text-xs font-semibold text-[#172033]">
                          {conv.title}
                        </p>
                      </div>
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        Updated {formatRelativeDate(conv.updatedAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${conv.title}`}
                      onClick={() => void handleDeleteConversation(conv.id)}
                      className="rounded p-1 text-[#64748B] hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        <div className="xl:col-span-6">
          <AIChat
            messages={activeConv?.messages ?? []}
            busy={busy}
            onSend={(q) => void handleSend(q)}
            onCopySuccess={() => notify('Copied AI response to clipboard.')}
          />
        </div>

        <aside className="space-y-4 rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card xl:col-span-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-[#635BDB]" />
              <h2 className="text-sm font-bold text-[#172033]">Attached Context</h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setAttachedCode(playgroundDraft);
                if (playgroundLanguage) setLanguage(playgroundLanguage);
                notify('Attached code & language from Playground.');
              }}
              className="text-[11px] font-semibold text-[#635BDB] hover:underline"
            >
              Sync Playground
            </button>
          </div>

          <div>
            <label htmlFor="tutor-language-select" className="block text-[11px] font-semibold text-[#64748B]">
              Programming Language
            </label>
            <select
              id="tutor-language-select"
              aria-label="Programming Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="mt-1 h-9 w-full rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#172033]"
            >
              {TUTOR_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={10}
            value={attachedCode}
            onChange={(e) => setAttachedCode(e.target.value)}
            placeholder={`Paste ${language} code you want the AI Tutor to analyze alongside your messages…`}
            className="w-full rounded-[10px] border border-[#1F2937] bg-[#111827] p-3 font-mono text-xs text-slate-200 outline-none focus:border-[#635BDB]"
          />

          {activeConv && (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => void handleSaveContextCode()}
            >
              <Save className="h-3.5 w-3.5" /> Save Context to Thread
            </Button>
          )}
        </aside>
      </div>
    </div>
  );
}
