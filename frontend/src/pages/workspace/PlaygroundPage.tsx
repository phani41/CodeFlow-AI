import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  FileCode2,
  FolderOpen,
  Play,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { Terminal } from '../../components/editor/Terminal';
import { workspaceService } from '../../services/mockServices';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../utils/cn';

export function PlaygroundPage() {
  const samples = workspaceService.getSamples();
  const playgroundDraft = useAppStore((s) => s.playgroundDraft);
  const playgroundTitle = useAppStore((s) => s.playgroundTitle);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const setPlaygroundDraft = useAppStore((s) => s.setPlaygroundDraft);
  const addSession = useAppStore((s) => s.addSession);
  const notify = useAppStore((s) => s.notify);

  const [selectedSampleId, setSelectedSampleId] = useState(samples[0].id);
  const [code, setCode] = useState(playgroundDraft || samples[0].code);
  const [title, setTitle] = useState(playgroundTitle || samples[0].title);
  const [language, setLanguage] = useState<'JavaScript'>('JavaScript');
  const [inputText, setInputText] = useState(samples[0].defaultInput);
  const [output, setOutput] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [statusNote, setStatusNote] = useState('');
  const [activeTraceId, setActiveTraceId] = useState(samples[0].traceId);
  const [editorHeight, setEditorHeight] = useState(370);
  const [aiNote, setAiNote] = useState('');

  const activeSample = samples.find((s) => s.id === selectedSampleId) || samples[0];

  const loadSample = (sampleId: string) => {
    const found = samples.find((s) => s.id === sampleId);
    if (!found) return;
    setSelectedSampleId(found.id);
    setCode(found.code);
    setTitle(found.title);
    setInputText(found.defaultInput);
    setOutput('');
    setError(undefined);
    setStatusNote('');
    setActiveTraceId(found.traceId);
    setAiNote('');
    setPlaygroundDraft(found.code, found.title);
  };

  const handleRun = () => {
    const outcome = workspaceService.runDemoCode(code, inputText);
    setOutput(outcome.output);
    setError(outcome.error);
    setStatusNote(outcome.simulatedNote);
    setActiveTraceId(outcome.traceId);
    setPlaygroundDraft(code, title);
    notify(
      outcome.ok ? 'Simulated execution completed.' : 'Simulation flagged an input or syntax error.',
      outcome.ok ? 'success' : 'error'
    );
  };

  const handleReset = () => {
    setCode(activeSample.code);
    setInputText(activeSample.defaultInput);
    setOutput('');
    setError(undefined);
    setStatusNote('');
    notify('Editor reset to sample starter code.', 'info');
  };

  const handleSave = () => {
    addSession({
      id: `sess-${Date.now()}`,
      title: title || 'Custom Playground Snippet',
      kind: 'Playground',
      language,
      date: new Date().toISOString(),
      predictionResult: 'Not Predicted',
      executionStatus: error ? 'Runtime Error' : 'Simulated',
      traceId: activeTraceId,
      code,
      output: output || '(Saved before execution)',
    });
    setPlaygroundDraft(code, title);
    notify('Session saved to History!');
  };

  const handleAskInsights = () => {
    const lineCount = code.split('\n').length;
    setAiNote(
      `Demo Code Analysis (${lineCount} lines): Focus on how "${title}" updates state across ${
        code.includes('for') ? 'loop iterations' : code.includes('if') ? 'conditional branches' : 'variable bindings'
      }. Open the Execution Visualizer to step through each snapshot.`
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Interactive Workspace · Demo Runner"
        title="Code Playground"
        description="Write JavaScript, inspect simulated console output, and launch step-by-step visualization. Simulated demo mode (no backend execution engine connected)."
        action={
          <>
            <Button variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </Button>
            <Button variant="outline" size="sm" onClick={handleSave}>
              <Save className="h-3.5 w-3.5" /> Save Session
            </Button>
            <Button size="sm" onClick={handleRun}>
              <Play className="h-3.5 w-3.5" /> Run Code
            </Button>
          </>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#E5E7EB] bg-white px-4 py-3 shadow-card">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="pg-lang" className="text-xs font-semibold text-[#64748B]">
              Language
            </label>
            <select
              id="pg-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'JavaScript')}
              className="h-8 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#172033]"
            >
              <option value="JavaScript">JavaScript (Active)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="pg-sample" className="text-xs font-semibold text-[#64748B]">
              Sample
            </label>
            <select
              id="pg-sample"
              value={selectedSampleId}
              onChange={(e) => loadSample(e.target.value)}
              className="h-8 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#172033]"
            >
              {samples.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.category}: {s.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Editor Theme:</span>
            <select
              aria-label="Editor theme control"
              value={settings.editorTheme}
              onChange={(e) =>
                updateSettings({
                  editorTheme: e.target.value as 'dark' | 'midnight' | 'light',
                })
              }
              className="h-8 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-2 text-xs font-medium text-[#172033]"
            >
              <option value="dark">Dark (#111827)</option>
              <option value="midnight">Midnight</option>
              <option value="light">Light</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setEditorHeight((h) => (h === 370 ? 480 : 370))}
            className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#172033]"
          >
            {editorHeight === 370 ? 'Expand Editor' : 'Compact Editor'}
          </button>
        </div>
      </div>

      {/* Main 3-panel IDE Layout */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* Left: File Explorer & Samples */}
        <aside className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card xl:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#64748B]">
              <FolderOpen className="h-3.5 w-3.5 text-[#635BDB]" />
              Explorer
            </span>
            <Badge variant="primary">{samples.length} files</Badge>
          </div>

          <div className="space-y-1.5">
            {samples.map((sample) => {
              const active = sample.id === selectedSampleId;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => loadSample(sample.id)}
                  className={cn(
                    'flex w-full items-start gap-2.5 rounded-[10px] px-3 py-2.5 text-left transition-colors',
                    active
                      ? 'bg-[#EEF0FF] text-[#635BDB]'
                      : 'text-[#172033] hover:bg-[#F8FAFC]'
                  )}
                >
                  <FileCode2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-semibold">{sample.filename}</p>
                    <p className="truncate text-[11px] text-[#64748B]">{sample.category}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-5 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
            <p className="font-semibold text-[#172033]">Demo Execution Notice</p>
            <p className="mt-1 leading-relaxed">
              Runs use predefined responses and local preview parsing. Sandboxed Docker execution connects in Phase 2.
            </p>
          </div>
        </aside>

        {/* Center: Monaco Editor + Bottom Console */}
        <div className="space-y-4 xl:col-span-6">
          <CodeEditor
            value={code}
            onChange={setCode}
            filename={activeSample.filename}
            height={`${editorHeight}px`}
            themeMode={settings.editorTheme}
            fontSize={settings.editorFontSize}
            headerRight={
              <span className="rounded bg-[#635BDB]/20 px-2 py-0.5 font-sans text-[11px] font-medium text-[#C4B5FD]">
                {code.split('\n').length} lines
              </span>
            }
          />

          <Terminal
            output={output}
            error={error}
            inputValue={inputText}
            onInputChange={setInputText}
            statusNote={statusNote}
            onClear={() => {
              setOutput('');
              setError(undefined);
              setStatusNote('');
            }}
          />
        </div>

        {/* Right: AI Assistant & Code Insights */}
        <aside className="flex flex-col gap-4 rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card xl:col-span-3">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#172033]">AI Insights</h2>
                <p className="text-[11px] text-[#64748B]">Simulated assistant</p>
              </div>
            </div>
            <Badge variant="secondary">Demo</Badge>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#172033]">Detected Concepts</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {activeSample.concepts.map((c) => (
                <Badge key={c} variant="primary">
                  {c}
                </Badge>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#172033]">Key Observations</p>
            <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[#64748B]">
              {activeSample.insights.map((insight) => (
                <li
                  key={insight}
                  className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-2.5"
                >
                  {insight}
                </li>
              ))}
            </ul>
          </div>

          <Button variant="secondary" size="sm" onClick={handleAskInsights} className="w-full">
            <Sparkles className="h-3.5 w-3.5" /> Explain Current Code
          </Button>

          {aiNote && (
            <div className="rounded-[10px] border border-[#635BDB]/25 bg-[#EEF0FF]/60 p-3 text-xs leading-relaxed text-[#172033]">
              {aiNote}
            </div>
          )}

          <div className="mt-auto space-y-2 border-t border-[#E5E7EB] pt-3">
            <Link
              to={`/visualizer/${activeTraceId}`}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-[10px] bg-[#172033] text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Activity className="h-3.5 w-3.5" /> Visualize Execution
            </Link>
            <Link
              to="/ai-tutor"
              className="flex h-9 w-full items-center justify-center gap-2 rounded-[10px] border border-[#E5E7EB] text-xs font-semibold text-[#172033] hover:bg-[#F8FAFC]"
            >
              Ask AI Tutor
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
