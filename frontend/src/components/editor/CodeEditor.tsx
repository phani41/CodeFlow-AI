import { useEffect, useRef } from 'react';
import Editor, { type Monaco } from '@monaco-editor/react';
import type { editor as MonacoEditor } from 'monaco-editor';
import { cn } from '../../utils/cn';

interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  language?: string;
  height?: string;
  readOnly?: boolean;
  themeMode?: 'dark' | 'midnight' | 'light';
  fontSize?: number;
  activeLine?: number;
  prevLine?: number;
  nextLine?: number;
  diffAddedLines?: number[];
  diffRemovedLines?: number[];
  errorLine?: number;
  filename?: string;
  headerRight?: React.ReactNode;
  className?: string;
}

export function CodeEditor({
  value,
  onChange,
  language = 'javascript',
  height = '360px',
  readOnly = false,
  themeMode = 'dark',
  fontSize = 14,
  activeLine,
  prevLine,
  nextLine,
  diffAddedLines = [],
  diffRemovedLines = [],
  errorLine,
  filename,
  headerRight,
  className,
}: CodeEditorProps) {
  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const decorationsRef = useRef<string[]>([]);

  const monacoThemeName =
    themeMode === 'light'
      ? 'vs'
      : themeMode === 'midnight'
      ? 'codeflow-midnight'
      : 'codeflow-dark';

  const applyDecorations = () => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const nextDecorations: MonacoEditor.IModelDeltaDecoration[] = [];

    if (prevLine) {
      nextDecorations.push({
        range: new monaco.Range(prevLine, 1, prevLine, 1),
        options: { isWholeLine: true, className: 'trace-prev-line' },
      });
    }
    if (nextLine) {
      nextDecorations.push({
        range: new monaco.Range(nextLine, 1, nextLine, 1),
        options: { isWholeLine: true, className: 'trace-next-line' },
      });
    }
    if (activeLine) {
      nextDecorations.push({
        range: new monaco.Range(activeLine, 1, activeLine, 1),
        options: { isWholeLine: true, className: 'trace-active-line' },
      });
      editor.revealLineInCenterIfOutsideViewport(activeLine);
    }
    for (const line of diffAddedLines) {
      nextDecorations.push({
        range: new monaco.Range(line, 1, line, 1),
        options: { isWholeLine: true, className: 'diff-added-line' },
      });
    }
    for (const line of diffRemovedLines) {
      nextDecorations.push({
        range: new monaco.Range(line, 1, line, 1),
        options: { isWholeLine: true, className: 'diff-removed-line' },
      });
    }
    if (errorLine) {
      nextDecorations.push({
        range: new monaco.Range(errorLine, 1, errorLine, 1),
        options: { isWholeLine: true, className: 'diff-removed-line' },
      });
    }

    decorationsRef.current = editor.deltaDecorations(decorationsRef.current, nextDecorations);
  };

  useEffect(() => {
    applyDecorations();
  }, [activeLine, prevLine, nextLine, diffAddedLines, diffRemovedLines, errorLine, value]);

  const handleMount = (editor: MonacoEditor.IStandaloneCodeEditor, monaco: Monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    monaco.editor.defineTheme('codeflow-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#111827',
        'editorGutter.background': '#111827',
        'editorLineNumber.foreground': '#64748B',
        'editorLineNumber.activeForeground': '#E2E8F0',
        'editor.lineHighlightBackground': '#1E293B55',
      },
    });

    monaco.editor.defineTheme('codeflow-midnight', {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#0B1120',
        'editorGutter.background': '#0B1120',
        'editorLineNumber.foreground': '#475569',
        'editorLineNumber.activeForeground': '#C4B5FD',
      },
    });

    monaco.editor.setTheme(monacoThemeName);
    applyDecorations();
  };

  const isLight = themeMode === 'light';

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-[12px] border',
        isLight
          ? 'border-[#E5E7EB] bg-white'
          : 'border-[#1F2937] bg-[#111827]',
        className
      )}
    >
      {(filename || headerRight) && (
        <div
          className={cn(
            'flex h-10 items-center justify-between border-b px-3.5 text-xs',
            isLight
              ? 'border-[#E5E7EB] bg-[#F8FAFC] text-[#475569]'
              : 'border-[#1F2937] bg-[#0F172A] text-slate-300'
          )}
        >
          <div className="flex items-center gap-2 font-mono">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
            </span>
            {filename && <span className="ml-1.5 font-medium">{filename}</span>}
          </div>
          <div className="flex items-center gap-2">{headerRight}</div>
        </div>
      )}
      <div style={{ height }} className="w-full min-w-0">
        <Editor
          height="100%"
          language={language.toLowerCase()}
          theme={monacoThemeName}
          value={value}
          onChange={(next) => onChange?.(next ?? '')}
          onMount={handleMount}
          options={{
            readOnly,
            fontSize,
            lineHeight: Math.round(fontSize * 1.6),
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            padding: { top: 14, bottom: 14 },
            tabSize: 2,
            renderLineHighlight: 'line',
            wordWrap: 'on',
          }}
        />
      </div>
    </div>
  );
}
