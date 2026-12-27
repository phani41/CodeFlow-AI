import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookmarkPlus,
  CheckCircle2,
  Code2,
  FileCode2,
  GitBranch,
  Loader2,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { Terminal } from '../../components/editor/Terminal';
import { STARTER_PROGRAMS } from '../../data/starterTemplates';
import { codingApi, tutorApi } from '../../services/apiService';
import { useAppStore } from '../../store/useAppStore';
import type { AiTaskResponse, LanguageOption, StarterProgram, SavedSnippet } from '../../types/domain';
import { cn } from '../../utils/cn';

export function PlaygroundPage() {
  const settings = useAppStore((s) => s.settings);
  const snippets = useAppStore((s) => s.snippets);
  const playgroundDraft = useAppStore((s) => s.playgroundDraft);
  const playgroundTitle = useAppStore((s) => s.playgroundTitle);
  const playgroundFilename = useAppStore((s) => s.playgroundFilename);
  const playgroundInput = useAppStore((s) => s.playgroundInput);
  const loading = useAppStore((s) => s.loading);
  const errors = useAppStore((s) => s.errors);
  const setPlaygroundDraft = useAppStore((s) => s.setPlaygroundDraft);
  const addExecutedSession = useAppStore((s) => s.addExecutedSession);
  const fetchSnippets = useAppStore((s) => s.fetchSnippets);
  const loadDraftSnippet = useAppStore((s) => s.loadDraftSnippet);
  const saveDraftSnippet = useAppStore((s) => s.saveDraftSnippet);
  const createSavedSnippet = useAppStore((s) => s.createSavedSnippet);
  const deleteSavedSnippet = useAppStore((s) => s.deleteSavedSnippet);
  const notify = useAppStore((s) => s.notify);

  const [selectedStarter, setSelectedStarter] = useState<StarterProgram>(STARTER_PROGRAMS[0]);
  const [language, setLanguage] = useState<LanguageOption>('JavaScript');
  const [editorTheme, setEditorTheme] = useState<'dark' | 'midnight' | 'light'>(settings.editorTheme);
  const [output, setOutput] = useState('');
  const [execError, setExecError] = useState<string | undefined>(undefined);
  const [runError, setRunError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | undefined>(undefined);
  const [lastTraceId, setLastTraceId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [savingSnippet, setSavingSnippet] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiInsight, setAiInsight] = useState<AiTaskResponse | null>(null);

  useEffect(() => {
    void fetchSnippets();
    void loadDraftSnippet();
  }, [fetchSnippets, loadDraftSnippet]);

  const handleSelectStarter = (sample: StarterProgram) => {
    setSelectedStarter(sample);
    setPlaygroundDraft(sample.code, sample.title, sample.filename, sample.defaultInput);
    setOutput('');
    setExecError(undefined);
    setRunError(null);
    setStatusNote(undefined);
    setLastTraceId(null);
    setAiInsight(null);
    setAiError(null);
    notify(`Loaded starter template ${sample.filename}`, 'info');
  };

  const handleSelectSaved = (snippet: SavedSnippet) => {
    setLanguage(snippet.language);
    setPlaygroundDraft(snippet.code, snippet.title, snippet.filename, snippet.defaultInput || '[]');
    setOutput('');
    setExecError(undefined);
    setRunError(null);
    setStatusNote(undefined);
    setLastTraceId(null);
    notify(`Loaded saved snippet ${snippet.filename}`, 'info');
  };

  const parseInputArray = (): unknown[] | null => {
    const raw = playgroundInput.trim() || '[]';
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        setExecError('InputError: Program input must be a JSON array, e.g. [4, 10].');
        return null;
      }
      return parsed;
    } catch {
      setExecError('InputError: Invalid JSON array syntax in Input tab.');
      return null;
    }
  };

  const handleRun = async () => {
    if (language !== 'JavaScript') {
      const msg = `Sandboxed execution currently supports JavaScript only. Switch language to JavaScript to run ${playgroundFilename}.`;
      setRunError(msg);
      setExecError(msg);
      return;
    }
    if (!playgroundDraft.trim()) {
      setExecError('Editor is empty. Add JavaScript statements before running.');
      return;
    }

    const parsedInput = parseInputArray();
    if (parsedInput === null) return;

    setRunning(true);
    setRunError(null);
    setExecError(undefined);
    try {
      const res = await codingApi.executeCode({
        code: playgroundDraft,
        input: parsedInput,
        title: playgroundTitle || playgroundFilename,
        kind: 'Playground',
        language,
      });

      setOutput(res.output);
      setExecError(res.error);
      setLastTraceId(res.traceId);
      setStatusNote(
        `Executed inside isolated container · Captured ${res.trace.length} trace step(s)${
          res.truncated ? ' (truncated at trace limit)' : ''
        }.`
      );

      addExecutedSession(
        {
          id: res.sessionId,
          title: playgroundTitle || playgroundFilename,
          kind: 'Playground',
          language,
          createdAt: new Date().toISOString(),
          executionStatus: res.ok ? 'Completed' : 'Runtime Error',
          predictionResult: 'Not Predicted',
          traceId: res.traceId,
          metadata: { traceId: res.traceId },
          code: playgroundDraft,
          input: parsedInput,
          output: res.output,
          errorMessage: res.error ?? null,
        },
        {
          id: res.traceId,
          sessionId: res.sessionId,
          title: playgroundTitle || playgroundFilename,
          language,
          code: playgroundDraft,
          steps: res.trace,
          truncated: res.truncated,
          createdAt: new Date().toISOString(),
        }
      );

      if (res.ok) {
        notify('Execution completed and trace saved to Supabase.');
      } else {
        notify('Runtime error captured in trace.', 'error');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Execution request failed.';
      setRunError(msg);
      setExecError(msg);
      notify(msg, 'error');
    } finally {
      setRunning(false);
    }
  };

  const handleReset = () => {
    setPlaygroundDraft(
      selectedStarter.code,
      selectedStarter.title,
      selectedStarter.filename,
      selectedStarter.defaultInput
    );
    setOutput('');
    setExecError(undefined);
    setRunError(null);
    setStatusNote(undefined);
    setLastTraceId(null);
    notify('Editor reset to selected starter template.', 'info');
  };

  const handleSaveDraft = async () => {
    try {
      await saveDraftSnippet({
        title: playgroundTitle,
        filename: playgroundFilename,
        language,
        code: playgroundDraft,
        defaultInput: playgroundInput,
      });
      notify('Playground draft saved to Supabase.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save draft.', 'error');
    }
  };

  const handleSaveAsSnippet = async () => {
    if (!playgroundDraft.trim()) return;
    setSavingSnippet(true);
    try {
      await createSavedSnippet({
        title: playgroundTitle || 'Saved Snippet',
        filename: playgroundFilename || 'scratchpad.js',
        language,
        code: playgroundDraft,
        defaultInput: playgroundInput || '[]',
      });
      notify('Snippet saved to your account.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save snippet.', 'error');
    } finally {
      setSavingSnippet(false);
    }
  };

  const handleAskInsights = async () => {
    if (!playgroundDraft.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await tutorApi.invokeAi('code-analysis', {
        code: playgroundDraft,
        topic: selectedStarter.category,
      });
      setAiInsight(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI analysis request failed.';
      setAiError(msg);
      setAiInsight(null);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Interactive Coding Workspace"
        title="Code Playground"
        description="Write JavaScript, run it inside the isolated backend container, persist execution traces, and inspect code insights."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {lastTraceId && (
              <Link to={`/visualizer/${lastTraceId}`}>
                <Button variant="outline" size="sm">
                  <GitBranch className="h-4 w-4 text-[#635BDB]" />
                  Inspect Execution Trace
                </Button>
              </Link>
            )}
            <Button variant="outline" size="sm" onClick={handleReset} disabled={running}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </Button>
            <Button variant="outline" size="sm" onClick={() => void handleSaveDraft()} disabled={running}>
              <Save className="h-3.5 w-3.5" /> Save Draft
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleSaveAsSnippet()}
              disabled={savingSnippet}
            >
              <BookmarkPlus className="h-3.5 w-3.5" /> {savingSnippet ? 'Saving…' : 'Bookmark'}
            </Button>
            <Button size="sm" onClick={() => void handleRun()} disabled={running}>
              {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              {running ? 'Running…' : 'Run Code'}
            </Button>
          </div>
        }
      />

      {runError && <ApiErrorBanner title="Code execution failed" message={runError} />}

      <div className="grid gap-4 xl:grid-cols-12">
        <aside className="space-y-4 rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card xl:col-span-3">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Starter Templates
              </span>
              <Badge variant="primary">{language}</Badge>
            </div>
            <div className="space-y-1.5">
              {STARTER_PROGRAMS.map((sample) => {
                const active = sample.filename === playgroundFilename;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleSelectStarter(sample)}
                    className={cn(
                      'flex w-full items-start gap-2.5 rounded-[10px] border p-2.5 text-left transition-colors',
                      active
                        ? 'border-[#635BDB]/50 bg-[#EEF0FF] text-[#172033]'
                        : 'border-transparent hover:border-[#E5E7EB] hover:bg-[#F8FAFC]'
                    )}
                  >
                    <FileCode2
                      className={cn(
                        'mt-0.5 h-4 w-4 shrink-0',
                        active ? 'text-[#635BDB]' : 'text-[#64748B]'
                      )}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-semibold">{sample.filename}</p>
                      <p className="truncate text-[11px] text-[#64748B]">{sample.title}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#E5E7EB] pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Saved Snippets
              </span>
              <Badge variant="default">{snippets.length}</Badge>
            </div>
            {errors.snippets ? (
              <p className="text-xs text-red-600">{errors.snippets}</p>
            ) : loading.snippets ? (
              <p className="text-xs text-[#64748B]">Loading saved snippets…</p>
            ) : snippets.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No saved snippets yet. Click Bookmark to save your current editor code.
              </p>
            ) : (
              <div className="space-y-1.5">
                {snippets.map((snip) => (
                  <div
                    key={snip.id}
                    className="flex items-center justify-between gap-1 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSaved(snip)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate font-mono text-xs font-semibold text-[#172033]">
                        {snip.filename}
                      </p>
                      <p className="truncate text-[11px] text-[#64748B]">{snip.title}</p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${snip.title}`}
                      onClick={() => void deleteSavedSnippet(snip.id)}
                      className="rounded p-1 text-[#64748B] hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        <div className="space-y-4 xl:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#E5E7EB] bg-white px-4 py-2.5 shadow-card">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <Code2 className="h-4 w-4 text-[#635BDB]" />
              <span className="font-semibold text-[#172033]">{playgroundTitle}</span>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageOption)}
                className="h-8 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#172033]"
              >
                <option value="JavaScript">JavaScript</option>
                <option value="Python">Python (Container planned)</option>
                <option value="TypeScript">TypeScript (Container planned)</option>
              </select>

              <select
                aria-label="Editor theme"
                value={editorTheme}
                onChange={(e) =>
                  setEditorTheme(e.target.value as 'dark' | 'midnight' | 'light')
                }
                className="h-8 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#172033]"
              >
                <option value="dark">Dark (#111827)</option>
                <option value="midnight">Midnight</option>
                <option value="light">Light</option>
              </select>
            </div>
          </div>

          <CodeEditor
            value={playgroundDraft}
            onChange={(val) => setPlaygroundDraft(val)}
            filename={playgroundFilename}
            language={language.toLowerCase()}
            themeMode={editorTheme}
            fontSize={settings.editorFontSize}
            height="370px"
          />

          <Terminal
            output={output}
            error={execError}
            inputValue={playgroundInput}
            onInputChange={(val) =>
              setPlaygroundDraft(playgroundDraft, playgroundTitle, playgroundFilename, val)
            }
            statusNote={statusNote}
            onClear={() => {
              setOutput('');
              setExecError(undefined);
              setRunError(null);
              setStatusNote(undefined);
            }}
          />
        </div>

        <aside className="space-y-4 rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card xl:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#172033]">AI Assistant</h2>
                <p className="text-[11px] text-[#64748B]">Code structure & concept review</p>
              </div>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            disabled={aiLoading}
            onClick={() => void handleAskInsights()}
          >
            {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {aiLoading ? 'Analyzing…' : 'Analyze Current Code'}
          </Button>

          {aiError && <ApiErrorBanner title="AI Service Error" message={aiError} />}

          {aiInsight ? (
            <div className="space-y-3">
              {aiInsight.mode === 'local_retrieval' && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                  Retrieval summary mode (configure OPENAI_API_KEY in ai-service for LLM reasoning).
                </p>
              )}
              {aiInsight.concepts && aiInsight.concepts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {aiInsight.concepts.map((c) => (
                    <Badge key={c} variant="primary">
                      {c}
                    </Badge>
                  ))}
                </div>
              )}
              {aiInsight.explanation && (
                <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#172033]">
                  {aiInsight.explanation}
                </div>
              )}
              {aiInsight.suggestions && aiInsight.suggestions.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    Suggestions
                  </p>
                  {aiInsight.suggestions.map((item) => (
                    <div
                      key={item}
                      className="flex items-start gap-2 rounded-[10px] border border-[#E5E7EB] bg-white p-2.5 text-xs text-[#64748B]"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A37A]" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            !aiError && (
              <p className="rounded-[10px] border border-dashed border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#64748B]">
                Click <strong>Analyze Current Code</strong> to send your editor snippet to the LangGraph AI service for concept breakdown and suggestions.
              </p>
            )
          )}

          <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3">
            <p className="text-xs font-semibold text-[#172033]">Want deeper help?</p>
            <p className="mt-1 text-[11px] text-[#64748B]">
              Open AI Tutor to discuss this snippet in a persistent conversation thread.
            </p>
            <Link to="/ai-tutor" className="mt-2.5 inline-block">
              <Button size="sm" variant="outline">
                Open AI Tutor
              </Button>
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
