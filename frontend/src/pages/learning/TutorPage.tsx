import { useState } from 'react';
import { Code2, MessageSquare, Plus } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { AIChat } from '../../features/ai/AIChat';
import { aiLearningService } from '../../services/mockServices';
import { useAppStore } from '../../store/useAppStore';
import { formatRelativeDate } from '../../utils/format';
import { cn } from '../../utils/cn';

export function TutorPage() {
  const conversations = useAppStore((s) => s.conversations);
  const addTutorMessage = useAppStore((s) => s.addTutorMessage);
  const createConversation = useAppStore((s) => s.createConversation);
  const updateConversationCode = useAppStore((s) => s.updateConversationCode);
  const notify = useAppStore((s) => s.notify);

  const [activeId, setActiveId] = useState(conversations[0]?.id || '');
  const [busy, setBusy] = useState(false);

  const activeConv =
    conversations.find((c) => c.id === activeId) || conversations[0];

  const handleNewConversation = () => {
    const newId = createConversation('New tutoring thread', '');
    setActiveId(newId);
    notify('Started a new AI Tutor conversation.', 'info');
  };

  const handleSend = async (question: string) => {
    if (!activeConv) return;
    addTutorMessage(activeConv.id, {
      id: `msg-${Date.now()}`,
      role: 'student',
      content: question,
      timestamp: new Date().toISOString(),
    });
    setBusy(true);
    const reply = await aiLearningService.askDemoTutor(question, activeConv.attachedCode);
    addTutorMessage(activeConv.id, reply);
    setBusy(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Conversational Learning · Demo Mode"
        title="AI Tutor"
        description="Ask questions about loops, conditions, errors, or call stacks. Attach a code snippet for contextual mock guidance."
        action={
          <Button onClick={handleNewConversation}>
            <Plus className="h-4 w-4" /> New Conversation
          </Button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-12">
        {/* Left: Chat History Sidebar */}
        <aside className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card xl:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
              Chat History
            </h2>
            <span className="text-xs text-[#64748B]">{conversations.length}</span>
          </div>

          <div className="space-y-1.5">
            {conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => setActiveId(conv.id)}
                className={cn(
                  'flex w-full items-start gap-2.5 rounded-[10px] px-3 py-2.5 text-left transition-colors',
                  conv.id === activeConv?.id
                    ? 'bg-[#EEF0FF] text-[#635BDB]'
                    : 'text-[#172033] hover:bg-[#F8FAFC]'
                )}
              >
                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">{conv.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    {conv.messages.length} msgs · {formatRelativeDate(conv.updatedAt)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </aside>

        {/* Center: Conversation */}
        <section className="xl:col-span-6">
          {activeConv && (
            <AIChat
              messages={activeConv.messages}
              busy={busy}
              onSend={handleSend}
              onCopySuccess={() => notify('Copied tutor response to clipboard.')}
            />
          )}
        </section>

        {/* Right: Code Context Attachment */}
        <aside className="space-y-3 rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card xl:col-span-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
                <Code2 className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#172033]">Code Context</h2>
                <p className="text-[11px] text-[#64748B]">Attached snippet</p>
              </div>
            </div>
          </div>

          {activeConv && (
            <CodeEditor
              value={activeConv.attachedCode}
              onChange={(next) => updateConversationCode(activeConv.id, next)}
              height="280px"
              filename="context.js"
            />
          )}

          <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#64748B]">
            <p className="font-semibold text-[#172033]">Demonstration Notice</p>
            <p className="mt-1">
              Replies are simulated locally using pattern matching on your question and attached code snippet. Live LangGraph + LLM agents connect in Phase 2.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
