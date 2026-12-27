import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { editor as MonacoEditor } from 'monaco-editor';
import {
  BookmarkPlus,
  Check,
  Code2,
  Loader2,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Play,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Square,
  Wand2,
  WrapText,
  X,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { WorkspaceExplorerPanel } from '../../components/playground/WorkspaceExplorerPanel';
import { UniversalConsolePanel } from '../../components/playground/UniversalConsolePanel';
import {
  PlaygroundAiPanel,
  type PlaygroundAiTask,
} from '../../components/playground/PlaygroundAiPanel';
import { tutorApi, workspaceApi } from '../../services/apiService';
import { useAppStore } from '../../store/useAppStore';
import type {
  AiTaskResponse,
  LanguageRuntimeConfig,
  PackageManagerId,
  SavedSnippet,
  WorkspaceExecutionResult,
  WorkspaceFile,
  WorkspaceProjectDetail,
} from '../../types/domain';
import { cn } from '../../utils/cn';

const FALLBACK_LANGUAGES: LanguageRuntimeConfig[] = [
  { id: 'javascript', displayName: 'JavaScript', monacoLanguage: 'javascript', fileExtensions: ['.js'], defaultEntryFile: 'main.js', supportedVersions: ['22', '20', '18'], defaultVersion: '22', dockerImage: 'node:22-alpine', executionMode: 'container', compiled: false, executeCommand: 'node main.js', entryPointRule: '', packageManagers: ['npm', 'pnpm', 'yarn'], stdinSupported: true, timeoutMs: 5000, memoryMb: 128, cpus: '0.5', pidsLimit: 64, supportsAstTrace: true },
  { id: 'typescript', displayName: 'TypeScript', monacoLanguage: 'typescript', fileExtensions: ['.ts'], defaultEntryFile: 'main.ts', supportedVersions: ['5.7', '5.5'], defaultVersion: '5.7', dockerImage: 'node:22-alpine', executionMode: 'container', compiled: true, executeCommand: 'node main.js', entryPointRule: '', packageManagers: ['npm', 'pnpm', 'yarn'], stdinSupported: true, timeoutMs: 8000, memoryMb: 256, cpus: '0.75', pidsLimit: 64, supportsAstTrace: false },
  { id: 'python', displayName: 'Python', monacoLanguage: 'python', fileExtensions: ['.py'], defaultEntryFile: 'main.py', supportedVersions: ['3.12', '3.11', '3.10'], defaultVersion: '3.12', dockerImage: 'python:3.12-alpine', executionMode: 'container', compiled: false, executeCommand: 'python3 main.py', entryPointRule: '', packageManagers: ['pip', 'poetry'], stdinSupported: true, timeoutMs: 6000, memoryMb: 192, cpus: '0.5', pidsLimit: 64, supportsAstTrace: false },
  { id: 'java', displayName: 'Java', monacoLanguage: 'java', fileExtensions: ['.java'], defaultEntryFile: 'Main.java', supportedVersions: ['21', '17'], defaultVersion: '21', dockerImage: 'eclipse-temurin:21-jdk-alpine', executionMode: 'container', compiled: true, executeCommand: 'java Main', entryPointRule: '', packageManagers: ['maven', 'gradle'], stdinSupported: true, timeoutMs: 10000, memoryMb: 384, cpus: '1.0', pidsLimit: 64, supportsAstTrace: false },
  { id: 'c', displayName: 'C', monacoLanguage: 'c', fileExtensions: ['.c'], defaultEntryFile: 'main.c', supportedVersions: ['gcc-14', 'gcc-13'], defaultVersion: 'gcc-14', dockerImage: 'gcc:14', executionMode: 'container', compiled: true, executeCommand: '/tmp/app.out', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 8000, memoryMb: 192, cpus: '0.75', pidsLimit: 64, supportsAstTrace: false },
  { id: 'cpp', displayName: 'C++', monacoLanguage: 'cpp', fileExtensions: ['.cpp'], defaultEntryFile: 'main.cpp', supportedVersions: ['g++-14 (C++20)', 'g++-13 (C++17)'], defaultVersion: 'g++-14 (C++20)', dockerImage: 'gcc:14', executionMode: 'container', compiled: true, executeCommand: '/tmp/app.out', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 8000, memoryMb: 256, cpus: '0.75', pidsLimit: 64, supportsAstTrace: false },
  { id: 'csharp', displayName: 'C#', monacoLanguage: 'csharp', fileExtensions: ['.cs'], defaultEntryFile: 'Program.cs', supportedVersions: ['8.0', '9.0'], defaultVersion: '8.0', dockerImage: 'mcr.microsoft.com/dotnet/sdk:8.0-alpine', executionMode: 'container', compiled: true, executeCommand: 'dotnet run', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 12000, memoryMb: 512, cpus: '1.0', pidsLimit: 96, supportsAstTrace: false },
  { id: 'go', displayName: 'Go', monacoLanguage: 'go', fileExtensions: ['.go'], defaultEntryFile: 'main.go', supportedVersions: ['1.23', '1.22'], defaultVersion: '1.23', dockerImage: 'golang:1.23-alpine', executionMode: 'container', compiled: true, executeCommand: '/tmp/app.out', entryPointRule: '', packageManagers: ['go'], stdinSupported: true, timeoutMs: 8000, memoryMb: 256, cpus: '0.75', pidsLimit: 64, supportsAstTrace: false },
  { id: 'rust', displayName: 'Rust', monacoLanguage: 'rust', fileExtensions: ['.rs'], defaultEntryFile: 'main.rs', supportedVersions: ['1.82', '1.80'], defaultVersion: '1.82', dockerImage: 'rust:1.82-alpine', executionMode: 'container', compiled: true, executeCommand: '/tmp/app.out', entryPointRule: '', packageManagers: ['cargo'], stdinSupported: true, timeoutMs: 12000, memoryMb: 512, cpus: '1.0', pidsLimit: 64, supportsAstTrace: false },
  { id: 'php', displayName: 'PHP', monacoLanguage: 'php', fileExtensions: ['.php'], defaultEntryFile: 'index.php', supportedVersions: ['8.3', '8.2'], defaultVersion: '8.3', dockerImage: 'php:8.3-cli-alpine', executionMode: 'container', compiled: false, executeCommand: 'php index.php', entryPointRule: '', packageManagers: ['composer'], stdinSupported: true, timeoutMs: 6000, memoryMb: 128, cpus: '0.5', pidsLimit: 64, supportsAstTrace: false },
  { id: 'ruby', displayName: 'Ruby', monacoLanguage: 'ruby', fileExtensions: ['.rb'], defaultEntryFile: 'main.rb', supportedVersions: ['3.3', '3.2'], defaultVersion: '3.3', dockerImage: 'ruby:3.3-alpine', executionMode: 'container', compiled: false, executeCommand: 'ruby main.rb', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 6000, memoryMb: 128, cpus: '0.5', pidsLimit: 64, supportsAstTrace: false },
  { id: 'kotlin', displayName: 'Kotlin', monacoLanguage: 'kotlin', fileExtensions: ['.kt'], defaultEntryFile: 'Main.kt', supportedVersions: ['2.0', '1.9'], defaultVersion: '2.0', dockerImage: 'zenika/kotlin:2-jdk21-alpine', executionMode: 'container', compiled: true, executeCommand: 'java -jar /tmp/app.jar', entryPointRule: '', packageManagers: ['gradle', 'maven'], stdinSupported: true, timeoutMs: 12000, memoryMb: 512, cpus: '1.0', pidsLimit: 64, supportsAstTrace: false },
  { id: 'swift', displayName: 'Swift', monacoLanguage: 'swift', fileExtensions: ['.swift'], defaultEntryFile: 'main.swift', supportedVersions: ['6.0', '5.10'], defaultVersion: '6.0', dockerImage: 'swift:6.0-slim', executionMode: 'container', compiled: true, executeCommand: '/tmp/app.out', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 12000, memoryMb: 384, cpus: '1.0', pidsLimit: 64, supportsAstTrace: false },
  { id: 'dart', displayName: 'Dart', monacoLanguage: 'dart', fileExtensions: ['.dart'], defaultEntryFile: 'main.dart', supportedVersions: ['3.5', '3.4'], defaultVersion: '3.5', dockerImage: 'dart:3.5-sdk', executionMode: 'container', compiled: false, executeCommand: 'dart run main.dart', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 10000, memoryMb: 256, cpus: '0.75', pidsLimit: 64, supportsAstTrace: false },
  { id: 'sql', displayName: 'SQL', monacoLanguage: 'sql', fileExtensions: ['.sql'], defaultEntryFile: 'query.sql', supportedVersions: ['SQLite 3'], defaultVersion: 'SQLite 3', dockerImage: 'nouchka/sqlite3:latest', executionMode: 'container', compiled: false, executeCommand: 'sqlite3 :memory:', entryPointRule: '', packageManagers: [], stdinSupported: false, timeoutMs: 5000, memoryMb: 128, cpus: '0.5', pidsLimit: 32, supportsAstTrace: false },
  { id: 'html', displayName: 'HTML', monacoLanguage: 'html', fileExtensions: ['.html'], defaultEntryFile: 'index.html', supportedVersions: ['HTML5 Sandbox Preview'], defaultVersion: 'HTML5 Sandbox Preview', dockerImage: 'browser-sandbox', executionMode: 'browser-preview', compiled: false, executeCommand: 'sandbox-iframe', entryPointRule: '', packageManagers: [], stdinSupported: false, timeoutMs: 3000, memoryMb: 64, cpus: '0.25', pidsLimit: 16, supportsAstTrace: false },
  { id: 'css', displayName: 'CSS', monacoLanguage: 'css', fileExtensions: ['.css'], defaultEntryFile: 'styles.css', supportedVersions: ['CSS3 Preview'], defaultVersion: 'CSS3 Preview', dockerImage: 'browser-sandbox', executionMode: 'browser-preview', compiled: false, executeCommand: 'sandbox-iframe', entryPointRule: '', packageManagers: [], stdinSupported: false, timeoutMs: 3000, memoryMb: 64, cpus: '0.25', pidsLimit: 16, supportsAstTrace: false },
  { id: 'json', displayName: 'JSON', monacoLanguage: 'json', fileExtensions: ['.json'], defaultEntryFile: 'data.json', supportedVersions: ['RFC 8259'], defaultVersion: 'RFC 8259', dockerImage: 'editor-only', executionMode: 'editor-only', compiled: false, executeCommand: 'validate-only', entryPointRule: '', packageManagers: [], stdinSupported: false, timeoutMs: 1000, memoryMb: 64, cpus: '0.25', pidsLimit: 16, supportsAstTrace: false },
  { id: 'yaml', displayName: 'YAML', monacoLanguage: 'yaml', fileExtensions: ['.yaml', '.yml'], defaultEntryFile: 'config.yaml', supportedVersions: ['YAML 1.2'], defaultVersion: 'YAML 1.2', dockerImage: 'editor-only', executionMode: 'editor-only', compiled: false, executeCommand: 'validate-only', entryPointRule: '', packageManagers: [], stdinSupported: false, timeoutMs: 1000, memoryMb: 64, cpus: '0.25', pidsLimit: 16, supportsAstTrace: false },
  { id: 'bash', displayName: 'Bash', monacoLanguage: 'shell', fileExtensions: ['.sh'], defaultEntryFile: 'script.sh', supportedVersions: ['GNU Bash 5.2'], defaultVersion: 'GNU Bash 5.2', dockerImage: 'bash:5.2-alpine3.20', executionMode: 'container', compiled: false, executeCommand: 'bash script.sh', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 5000, memoryMb: 64, cpus: '0.5', pidsLimit: 32, supportsAstTrace: false },
  { id: 'shell', displayName: 'Shell', monacoLanguage: 'shell', fileExtensions: ['.sh'], defaultEntryFile: 'script.sh', supportedVersions: ['POSIX sh'], defaultVersion: 'POSIX sh', dockerImage: 'alpine:3.20', executionMode: 'container', compiled: false, executeCommand: 'sh script.sh', entryPointRule: '', packageManagers: [], stdinSupported: true, timeoutMs: 5000, memoryMb: 64, cpus: '0.5', pidsLimit: 32, supportsAstTrace: false },
  { id: 'markdown', displayName: 'Markdown', monacoLanguage: 'markdown', fileExtensions: ['.md'], defaultEntryFile: 'README.md', supportedVersions: ['CommonMark / GFM'], defaultVersion: 'CommonMark / GFM', dockerImage: 'browser-sandbox', executionMode: 'browser-preview', compiled: false, executeCommand: 'markdown-preview', entryPointRule: '', packageManagers: [], stdinSupported: false, timeoutMs: 1000, memoryMb: 64, cpus: '0.25', pidsLimit: 16, supportsAstTrace: false },
];

function inferLanguageId(langOrExt: string, runtimes: LanguageRuntimeConfig[]): string {
  const clean = langOrExt.trim().toLowerCase();
  const matched = runtimes.find(
    (r) =>
      r.id === clean ||
      r.displayName.toLowerCase() === clean ||
      r.fileExtensions.some((ext) => clean.endsWith(ext))
  );
  return matched?.id ?? clean;
}

export function PlaygroundPage() {
  const navigate = useNavigate();
  const settings = useAppStore((s) => s.settings);
  const snippets = useAppStore((s) => s.snippets);
  const sessions = useAppStore((s) => s.sessions);
  const workspaces = useAppStore((s) => s.workspaces);
  const runtimeRegistry = useAppStore((s) => s.runtimeRegistry);
  const loading = useAppStore((s) => s.loading);
  const errors = useAppStore((s) => s.errors);
  const playgroundDraft = useAppStore((s) => s.playgroundDraft);
  const playgroundFilename = useAppStore((s) => s.playgroundFilename);
  const setPlaygroundDraft = useAppStore((s) => s.setPlaygroundDraft);
  const fetchSnippets = useAppStore((s) => s.fetchSnippets);
  const fetchSessions = useAppStore((s) => s.fetchSessions);
  const fetchWorkspaces = useAppStore((s) => s.fetchWorkspaces);
  const fetchRuntimeRegistry = useAppStore((s) => s.fetchRuntimeRegistry);
  const createSavedSnippet = useAppStore((s) => s.createSavedSnippet);
  const deleteSavedSnippet = useAppStore((s) => s.deleteSavedSnippet);
  const createConversation = useAppStore((s) => s.createConversation);
  const notify = useAppStore((s) => s.notify);

  const languages = runtimeRegistry?.languages ?? FALLBACK_LANGUAGES;
  const frameworks = runtimeRegistry?.frameworks ?? [];
  const dockerAvailable = Boolean(runtimeRegistry?.dockerAvailable);

  // Active workspace project & file buffers
  const [activeProject, setActiveProject] = useState<WorkspaceProjectDetail | null>(null);
  const [openFileIds, setOpenFileIds] = useState<string[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [draftBuffers, setDraftBuffers] = useState<Record<string, string>>({});
  const [scratchCode, setScratchCode] = useState(() => playgroundDraft || '');
  const [scratchFilename, setScratchFilename] = useState(() =>
    playgroundDraft ? playgroundFilename || 'session.js' : 'main.py'
  );

  // Toolbar & editor settings
  const [languageId, setLanguageId] = useState<string>('python');
  const [runtimeVersion, setRuntimeVersion] = useState<string>('3.12');
  const [editorTheme, setEditorTheme] = useState<'dark' | 'midnight' | 'light'>(settings.editorTheme);
  const [themeInitialized, setThemeInitialized] = useState(false);
  const [fontSize, setFontSize] = useState<number>(settings.editorFontSize);
  const [wordWrap, setWordWrap] = useState<'on' | 'off'>('on');
  const [selectedText, setSelectedText] = useState('');
  const monacoEditorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);

  // Execution & console state
  const [stdinValue, setStdinValue] = useState('');
  const [running, setRunning] = useState(false);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [executionResult, setExecutionResult] = useState<WorkspaceExecutionResult | null>(null);
  const [terminalLines, setTerminalLines] = useState<string[]>([]);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  // AI panel state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResponse, setAiResponse] = useState<AiTaskResponse | null>(null);
  const [activeAiTaskLabel, setActiveAiTaskLabel] = useState<string | null>(null);

  // Panel visibility & sizing (desktop collapsible + resizable, mobile switcher)
  const [showLeft, setShowLeft] = useState(true);
  const [showRight, setShowRight] = useState(true);
  const [showBottom, setShowBottom] = useState(true);
  const [leftWidth, setLeftWidth] = useState(270);
  const [rightWidth, setRightWidth] = useState(310);
  const [bottomHeight, setBottomHeight] = useState(220);
  const [mobileView, setMobileView] = useState<'explorer' | 'editor' | 'console' | 'ai'>('editor');

  // Modals: New Workspace Project & Save As Snippet
  const [newProjModalOpen, setNewProjModalOpen] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjLanguage, setNewProjLanguage] = useState('python');
  const [newProjFramework, setNewProjFramework] = useState('');
  const [newProjEntry, setNewProjEntry] = useState('main.py');
  const [creatingProj, setCreatingProj] = useState(false);

  const [saveAsModalOpen, setSaveAsModalOpen] = useState(false);
  const [saveAsTitle, setSaveAsTitle] = useState('');
  const [saveAsFilename, setSaveAsFilename] = useState('');
  const [saveAsDescription, setSaveAsDescription] = useState('');
  const [saveAsVisibility, setSaveAsVisibility] = useState<'private' | 'unlisted' | 'public'>('private');
  const [savingSnippet, setSavingSnippet] = useState(false);
  const [savingFile, setSavingFile] = useState(false);

  useEffect(() => {
    if (!themeInitialized && settings) {
      setEditorTheme(settings.editorTheme);
      setFontSize(settings.editorFontSize);
      setThemeInitialized(true);
    }
  }, [settings, themeInitialized]);

  const loadProjectIntoIde = useCallback(
    async (projectId: string) => {
      setWorkspaceError(null);
      try {
        const detail = await workspaceApi.getProjectDetail(projectId);
        setActiveProject(detail);
        setLanguageId(detail.language);
        setRuntimeVersion(detail.runtimeVersion);

        const nonFolders = detail.files.filter((f) => !f.isFolder);
        const entry =
          nonFolders.find((f) => f.path === detail.entryFile) || nonFolders[0] || null;
        if (entry) {
          setOpenFileIds([entry.id]);
          setActiveFileId(entry.id);
        } else {
          setOpenFileIds([]);
          setActiveFileId(null);
        }
        setDraftBuffers({});
      } catch (err) {
        setWorkspaceError(err instanceof Error ? err.message : 'Unable to load workspace project.');
      }
    },
    []
  );

  useEffect(() => {
    void fetchRuntimeRegistry();
    void fetchSnippets();
    void fetchSessions({ kind: 'Playground' });
    const handedOffCode = Boolean(playgroundDraft.trim());
    if (handedOffCode) {
      setLanguageId(inferLanguageId(playgroundFilename, languages));
      setPlaygroundDraft('');
    }
    void fetchWorkspaces().then((list) => {
      if (list.length > 0 && !activeProject && !handedOffCode) {
        void loadProjectIntoIde(list[0].id);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeFile: WorkspaceFile | null = useMemo(() => {
    if (!activeProject || !activeFileId) return null;
    return activeProject.files.find((f) => f.id === activeFileId) ?? null;
  }, [activeProject, activeFileId]);

  const dirtyFileIds = useMemo(() => {
    const set = new Set<string>();
    if (!activeProject) return set;
    for (const f of activeProject.files) {
      if (!f.isFolder && draftBuffers[f.id] !== undefined && draftBuffers[f.id] !== f.content) {
        set.add(f.id);
      }
    }
    return set;
  }, [activeProject, draftBuffers]);

  const currentCode = activeFile
    ? draftBuffers[activeFile.id] ?? activeFile.content
    : scratchCode;

  const currentFilename = activeFile ? activeFile.path : scratchFilename;

  const currentRuntime = useMemo(
    () => languages.find((l) => l.id === languageId) ?? languages[0],
    [languages, languageId]
  );

  const activeFramework = useMemo(
    () => frameworks.find((fw) => fw.id === activeProject?.framework),
    [frameworks, activeProject?.framework]
  );

  const handleEditorChange = (nextVal: string) => {
    if (activeFile) {
      setDraftBuffers((prev) => ({ ...prev, [activeFile.id]: nextVal }));
    } else {
      setScratchCode(nextVal);
    }
  };

  // Non-destructive language switching: NEVER resets or overwrites editor code!
  const handleSelectLanguage = (nextLangId: string) => {
    const rt = languages.find((l) => l.id === nextLangId);
    setLanguageId(nextLangId);
    if (rt) {
      setRuntimeVersion(rt.defaultVersion);
    }
    if (activeFile && activeProject) {
      void workspaceApi
        .updateFile(activeProject.id, activeFile.id, { language: nextLangId })
        .then((updated) => {
          setActiveProject((prev) =>
            prev
              ? {
                  ...prev,
                  files: prev.files.map((f) => (f.id === updated.id ? updated : f)),
                }
              : prev
          );
        })
        .catch(() => {
          // Keep non-destructive local language state if offline
        });
    }
  };

  const handleOpenFile = (fileId: string) => {
    setOpenFileIds((prev) => (prev.includes(fileId) ? prev : [...prev, fileId]));
    setActiveFileId(fileId);
    const target = activeProject?.files.find((f) => f.id === fileId);
    if (target) {
      const inferred = target.language || inferLanguageId(target.path, languages);
      if (languages.some((l) => l.id === inferred)) {
        setLanguageId(inferred);
        const rt = languages.find((l) => l.id === inferred);
        if (rt) setRuntimeVersion(rt.defaultVersion);
      }
    }
    setMobileView('editor');
  };

  const handleCloseTab = (fileId: string) => {
    setOpenFileIds((prev) => {
      const next = prev.filter((id) => id !== fileId);
      if (activeFileId === fileId) {
        setActiveFileId(next[next.length - 1] ?? null);
      }
      return next;
    });
  };

  const handleSaveCurrentFile = async () => {
    if (!activeProject || !activeFile) {
      setSaveAsTitle(currentFilename || 'Saved Snippet');
      setSaveAsFilename(currentFilename || 'main.txt');
      setSaveAsModalOpen(true);
      return;
    }

    setSavingFile(true);
    try {
      const updated = await workspaceApi.updateFile(activeProject.id, activeFile.id, {
        content: currentCode,
        language: languageId,
      });
      setActiveProject((prev) =>
        prev
          ? {
              ...prev,
              files: prev.files.map((f) => (f.id === updated.id ? updated : f)),
            }
          : prev
      );
      setDraftBuffers((prev) => {
        const copy = { ...prev };
        delete copy[activeFile.id];
        return copy;
      });
      notify(`Saved ${updated.path} to Supabase.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save file.', 'error');
    } finally {
      setSavingFile(false);
    }
  };

  const handleResetActiveFile = () => {
    if (activeFile) {
      setDraftBuffers((prev) => {
        const copy = { ...prev };
        delete copy[activeFile.id];
        return copy;
      });
      notify(`Reverted ${activeFile.path} to last saved version.`, 'info');
    } else {
      setScratchCode('');
      notify('Cleared unsaved scratch editor.', 'info');
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjName.trim()) return;
    const rt = languages.find((l) => l.id === newProjLanguage);
    setCreatingProj(true);
    try {
      const created = await workspaceApi.createProject({
        name: newProjName.trim(),
        language: newProjLanguage,
        runtimeVersion: rt?.defaultVersion,
        framework: newProjFramework || null,
        entryFile: newProjEntry.trim() || rt?.defaultEntryFile || 'main.txt',
      });
      setActiveProject(created);
      setLanguageId(created.language);
      setRuntimeVersion(created.runtimeVersion);
      const entry = created.files.find((f) => !f.isFolder);
      if (entry) {
        setOpenFileIds([entry.id]);
        setActiveFileId(entry.id);
      } else {
        setOpenFileIds([]);
        setActiveFileId(null);
      }
      setDraftBuffers({});
      setNewProjModalOpen(false);
      setNewProjName('');
      await fetchWorkspaces();
      notify(`Created workspace "${created.name}".`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create workspace project.', 'error');
    } finally {
      setCreatingProj(false);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      await workspaceApi.deleteProject(projectId);
      const remaining = await fetchWorkspaces();
      if (remaining.length > 0) {
        await loadProjectIntoIde(remaining[0].id);
      } else {
        setActiveProject(null);
        setOpenFileIds([]);
        setActiveFileId(null);
        setDraftBuffers({});
      }
      notify('Workspace project deleted.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete workspace.', 'error');
    }
  };

  const handleCreateFile = async (path: string, isFolder: boolean) => {
    if (!activeProject) return;
    try {
      const created = await workspaceApi.createFile(activeProject.id, {
        path,
        isFolder,
        content: '',
      });
      await loadProjectIntoIde(activeProject.id);
      if (!created.isFolder) {
        setOpenFileIds((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
        setActiveFileId(created.id);
      }
      notify(`Created ${isFolder ? 'folder' : 'file'} ${created.path}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not create item.', 'error');
    }
  };

  const handleRenameFile = async (file: WorkspaceFile, nextPath: string) => {
    if (!activeProject) return;
    try {
      await workspaceApi.updateFile(activeProject.id, file.id, { path: nextPath });
      await loadProjectIntoIde(activeProject.id);
      notify(`Renamed to ${nextPath}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Rename failed.', 'error');
    }
  };

  const handleDeleteFile = async (file: WorkspaceFile) => {
    if (!activeProject) return;
    try {
      await workspaceApi.deleteFile(activeProject.id, file.id);
      setOpenFileIds((prev) => prev.filter((id) => id !== file.id));
      if (activeFileId === file.id) setActiveFileId(null);
      await loadProjectIntoIde(activeProject.id);
      notify(`Deleted ${file.path}.`, 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleUploadFiles = async (files: Array<{ path: string; content: string }>) => {
    if (!activeProject) return;
    try {
      await workspaceApi.uploadFiles(activeProject.id, files);
      await loadProjectIntoIde(activeProject.id);
      notify(`Uploaded ${files.length} file(s).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'File upload failed.', 'error');
    }
  };

  const handleUpdateProjectConfig = async (patch: Parameters<typeof workspaceApi.updateProject>[1]) => {
    if (!activeProject) return;
    try {
      const updated = await workspaceApi.updateProject(activeProject.id, patch);
      setActiveProject((prev) => (prev ? { ...prev, ...updated } : prev));
      if (patch.language) setLanguageId(updated.language);
      if (patch.runtimeVersion) setRuntimeVersion(updated.runtimeVersion);
      await fetchWorkspaces();
      notify('Project configuration updated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update project settings.', 'error');
    }
  };

  const handleAddDependency = async (input: {
    packageName: string;
    version: string;
    manager: PackageManagerId;
    isDev: boolean;
    installInContainer: boolean;
  }) => {
    if (!activeProject) return;
    try {
      const res = await workspaceApi.addDependency(activeProject.id, input);
      setActiveProject((prev) => (prev ? { ...prev, ...res.project } : prev));
      if (res.installResult) {
        setTerminalLines((prev) => [
          ...prev,
          `$ ${input.manager} install ${input.packageName}@${input.version}`,
          ...(res.installResult?.stdout ? res.installResult.stdout.split('\n') : []),
          ...(res.installResult?.stderr ? res.installResult.stderr.split('\n') : []),
        ]);
      }
      notify(
        res.installResult && !res.installResult.available
          ? `Saved ${input.packageName} to project manifest (Docker required for container install).`
          : `Added dependency ${input.packageName}.`,
        res.installResult && !res.installResult.available ? 'info' : 'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add dependency.', 'error');
    }
  };

  const handleRemoveDependency = async (packageName: string) => {
    if (!activeProject) return;
    try {
      const res = await workspaceApi.removeDependency(activeProject.id, packageName);
      setActiveProject((prev) => (prev ? { ...prev, ...res.project } : prev));
      notify(`Removed ${packageName}.`, 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to remove dependency.', 'error');
    }
  };

  const handleRunCode = async () => {
    const rt = currentRuntime;
    const runId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // Ensure a project exists so execution always tracks files & runtime cleanly;
    // if user is running from scratchpad without creating a project first, prompt or create one seamlessly.
    let targetProject = activeProject;
    if (!targetProject) {
      if (!currentCode.trim() && rt?.executionMode === 'container') {
        notify('Write code in the editor or create a workspace file before running.', 'error');
        return;
      }
      try {
        targetProject = await workspaceApi.createProject({
          name: `${rt?.displayName ?? languageId} Workspace`,
          language: languageId,
          runtimeVersion,
          entryFile: scratchFilename || rt?.defaultEntryFile || 'main.txt',
          initialFiles: [
            {
              path: scratchFilename || rt?.defaultEntryFile || 'main.txt',
              isFolder: false,
              language: languageId,
              content: currentCode,
            },
          ],
        });
        setActiveProject(targetProject);
        const createdFile = targetProject.files[0];
        if (createdFile) {
          setOpenFileIds([createdFile.id]);
          setActiveFileId(createdFile.id);
        }
        await fetchWorkspaces();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not prepare workspace for run.', 'error');
        return;
      }
    }

    setRunning(true);
    setActiveRunId(runId);
    setShowBottom(true);

    const filesOverride = targetProject.files.map((f) => ({
      path: f.path,
      isFolder: f.isFolder,
      content: f.isFolder ? '' : draftBuffers[f.id] ?? f.content,
    }));

    setTerminalLines((prev) => [
      ...prev,
      `\r\n[CodeFlow Runner] Preparing ${rt?.displayName ?? languageId} (${runtimeVersion}) · entry: ${
        activeFile?.path || targetProject.entryFile
      }`,
    ]);

    try {
      const res = await workspaceApi.executeWorkspace(targetProject.id, {
        runId,
        language: languageId,
        runtimeVersion,
        entryFile: activeFile && !activeFile.isFolder ? activeFile.path : targetProject.entryFile,
        stdin: stdinValue,
        filesOverride,
      });

      setExecutionResult(res);
      setTerminalLines((prev) => [
        ...prev,
        ...(res.commandSummary ? [`$ ${res.commandSummary}`] : []),
        ...(res.stdout ? res.stdout.split('\n') : []),
        ...(res.stderr ? res.stderr.split('\n').map((l) => `[stderr] ${l}`) : []),
        ...(res.unavailableReason ? [`[unavailable] ${res.unavailableReason}`] : []),
        `[exit ${res.exitCode ?? 'n/a'} · ${res.durationMs}ms · ${res.status}]`,
      ]);

      if (res.executionAvailable) {
        void fetchSessions({ kind: 'Playground' });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Workspace execution request failed.';
      setTerminalLines((prev) => [...prev, `[error] ${msg}`]);
      notify(msg, 'error');
    } finally {
      setRunning(false);
      setActiveRunId(null);
    }
  };

  const handleStopExecution = async () => {
    if (!activeProject || !activeRunId) return;
    try {
      await workspaceApi.stopWorkspace(activeProject.id, activeRunId);
      setTerminalLines((prev) => [...prev, '[stopped] Cancellation signal sent to container.']);
      notify('Requested container stop.', 'info');
    } catch {
      // Ignore if already exited
    }
  };

  const handleSaveAsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveAsTitle.trim() || !currentCode.trim()) return;
    setSavingSnippet(true);
    try {
      await createSavedSnippet({
        title: saveAsTitle.trim(),
        filename: saveAsFilename.trim() || currentFilename || 'snippet.txt',
        description: saveAsDescription.trim(),
        visibility: saveAsVisibility,
        language: currentRuntime?.displayName ?? languageId,
        code: currentCode,
        defaultInput: stdinValue,
      });
      setSaveAsModalOpen(false);
      setSaveAsDescription('');
      notify('Saved snippet bookmark.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save snippet.', 'error');
    } finally {
      setSavingSnippet(false);
    }
  };

  const handleLoadSnippet = async (snip: SavedSnippet) => {
    const inferred = inferLanguageId(snip.language, languages);
    if (!activeProject) {
      setLanguageId(inferred);
      setScratchFilename(snip.filename);
      setScratchCode(snip.code);
      setStdinValue(snip.defaultInput === '[]' ? '' : snip.defaultInput);
      notify(`Loaded snippet ${snip.filename}.`, 'info');
      return;
    }

    const existing = activeProject.files.find((f) => f.path === snip.filename);
    if (existing) {
      setDraftBuffers((prev) => ({ ...prev, [existing.id]: snip.code }));
      handleOpenFile(existing.id);
      notify(`Loaded snippet into ${existing.path}.`, 'info');
      return;
    }

    try {
      const created = await workspaceApi.createFile(activeProject.id, {
        path: snip.filename,
        isFolder: false,
        language: inferred,
        content: snip.code,
      });
      await loadProjectIntoIde(activeProject.id);
      handleOpenFile(created.id);
      notify(`Created ${created.path} from saved snippet.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not open snippet in workspace.', 'error');
    }
  };

  const handleRunAiTask = async (task: PlaygroundAiTask, label: string) => {
    const codeTarget =
      task === 'explain-selection' && selectedText.trim() ? selectedText : currentCode;
    if (!codeTarget.trim()) {
      notify('Add code in the editor before running AI analysis.', 'error');
      return;
    }

    setAiLoading(true);
    setAiError(null);
    setActiveAiTaskLabel(label);
    setShowRight(true);
    setMobileView('ai');

    const questionByTask: Record<PlaygroundAiTask, string> = {
      'code-analysis': `Analyze this ${currentRuntime?.displayName ?? languageId} file (${currentFilename}).`,
      'explain-selection': selectedText.trim()
        ? `Explain this selected ${currentRuntime?.displayName ?? languageId} snippet in detail.`
        : `Explain this ${currentRuntime?.displayName ?? languageId} code cleanly step by step.`,
      concepts: `Explain the core ${currentRuntime?.displayName ?? languageId} programming concepts used in this code.`,
      'find-bugs': `Find potential bugs, edge-case failures, or subtle defects in this ${currentRuntime?.displayName ?? languageId} code.`,
      'suggest-improvements': `Suggest readability, safety, and idiomatic ${currentRuntime?.displayName ?? languageId} improvements.`,
      tests: `Generate normal, boundary, edge, and invalid test cases for this ${currentRuntime?.displayName ?? languageId} code.`,
      'error-explain': `Explain this ${currentRuntime?.displayName ?? languageId} compiler/runtime error and how to fix it.`,
      performance: `Analyze time/space complexity and suggest performance improvements for this ${currentRuntime?.displayName ?? languageId} code.`,
    };

    try {
      const res = await tutorApi.invokeAi(task, {
        code: codeTarget,
        language: currentRuntime?.displayName ?? languageId,
        topic: currentRuntime?.displayName ?? languageId,
        error: executionResult?.stderr || undefined,
        question: questionByTask[task],
      });
      setAiResponse(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI Assistant request failed.');
      setAiResponse(null);
    } finally {
      setAiLoading(false);
    }
  };

  const handleOpenInTutor = async () => {
    try {
      const conv = await createConversation(
        `${currentRuntime?.displayName ?? languageId}: ${currentFilename}`,
        currentCode
      );
      if (conv.id) {
        navigate('/ai-tutor');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not open AI Tutor.', 'error');
    }
  };

  const startDrag = (
    axis: 'x-left' | 'x-right' | 'y-bottom',
    e: React.MouseEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const initLeft = leftWidth;
    const initRight = rightWidth;
    const initBottom = bottomHeight;

    const onMove = (ev: MouseEvent) => {
      if (axis === 'x-left') {
        setLeftWidth(Math.min(420, Math.max(210, initLeft + (ev.clientX - startX))));
      } else if (axis === 'x-right') {
        setRightWidth(Math.min(440, Math.max(240, initRight - (ev.clientX - startX))));
      } else {
        setBottomHeight(Math.min(440, Math.max(150, initBottom - (ev.clientY - startY))));
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const openTabs: WorkspaceFile[] = activeProject
    ? openFileIds
        .map((id) => activeProject.files.find((f) => f.id === id))
        .filter((f): f is WorkspaceFile => Boolean(f && !f.isFolder))
    : [];

  return (
    <div className="flex flex-col gap-3">
      {/* Compact IDE Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#E5E7EB] bg-white px-3.5 py-2.5 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 pr-2">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
              <Code2 className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-[#172033]">Universal Code Playground</h1>
                <Badge variant={dockerAvailable ? 'success' : 'warning'}>
                  {dockerAvailable ? 'Docker Ready' : 'Docker Unavailable'}
                </Badge>
              </div>
              <p className="font-mono text-[11px] text-[#64748B]">
                {currentFilename}
                {activeFile && dirtyFileIds.has(activeFile.id) ? ' ● unsaved' : ''}
              </p>
            </div>
          </div>

          <select
            aria-label="Language"
            value={languageId}
            onChange={(e) => handleSelectLanguage(e.target.value)}
            className="h-8 rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#172033]"
          >
            {languages.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.displayName}
              </option>
            ))}
          </select>

          <select
            aria-label="Runtime version"
            value={runtimeVersion}
            onChange={(e) => setRuntimeVersion(e.target.value)}
            className="h-8 rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2 text-xs font-medium text-[#475569]"
          >
            {(currentRuntime?.supportedVersions ?? [runtimeVersion]).map((ver) => (
              <option key={ver} value={ver}>
                {ver}
              </option>
            ))}
          </select>

          <select
            aria-label="Editor theme"
            value={editorTheme}
            onChange={(e) => setEditorTheme(e.target.value as 'dark' | 'midnight' | 'light')}
            className="h-8 rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2 text-xs font-medium text-[#475569]"
          >
            <option value="dark">Dark (#111827)</option>
            <option value="midnight">Midnight</option>
            <option value="light">Light</option>
          </select>

          <select
            aria-label="Font size"
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            className="h-8 rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2 text-xs font-medium text-[#475569]"
          >
            {[12, 13, 14, 15, 16, 18].map((sz) => (
              <option key={sz} value={sz}>
                {sz}px
              </option>
            ))}
          </select>

          <button
            type="button"
            title="Toggle word wrap"
            onClick={() => setWordWrap((w) => (w === 'on' ? 'off' : 'on'))}
            className={cn(
              'grid h-8 w-8 place-items-center rounded-[8px] border',
              wordWrap === 'on'
                ? 'border-[#635BDB]/40 bg-[#EEF0FF] text-[#635BDB]'
                : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#64748B]'
            )}
          >
            <WrapText className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Format document"
            onClick={() =>
              void monacoEditorRef.current?.getAction('editor.action.formatDocument')?.run()
            }
            className="grid h-8 w-8 place-items-center rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] text-[#64748B] hover:text-[#172033]"
          >
            <Wand2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Find and replace"
            onClick={() =>
              void monacoEditorRef.current?.getAction('actions.find')?.run()
            }
            className="grid h-8 w-8 place-items-center rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] text-[#64748B] hover:text-[#172033]"
          >
            <Search className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="hidden items-center gap-1 pr-1 lg:flex">
            <button
              type="button"
              title="Toggle Explorer panel"
              onClick={() => setShowLeft((v) => !v)}
              className={cn(
                'grid h-8 w-8 place-items-center rounded-[8px] border',
                showLeft
                  ? 'border-[#635BDB]/40 bg-[#EEF0FF] text-[#635BDB]'
                  : 'border-[#E5E7EB] text-[#64748B]'
              )}
            >
              <PanelLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Toggle Console panel"
              onClick={() => setShowBottom((v) => !v)}
              className={cn(
                'grid h-8 w-8 place-items-center rounded-[8px] border',
                showBottom
                  ? 'border-[#635BDB]/40 bg-[#EEF0FF] text-[#635BDB]'
                  : 'border-[#E5E7EB] text-[#64748B]'
              )}
            >
              <PanelBottom className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Toggle AI Assistant panel"
              onClick={() => setShowRight((v) => !v)}
              className={cn(
                'grid h-8 w-8 place-items-center rounded-[8px] border',
                showRight
                  ? 'border-[#635BDB]/40 bg-[#EEF0FF] text-[#635BDB]'
                  : 'border-[#E5E7EB] text-[#64748B]'
              )}
            >
              <PanelRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleResetActiveFile}
            disabled={running}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleSaveCurrentFile()}
            disabled={savingFile}
          >
            <Save className="h-3.5 w-3.5" /> {savingFile ? 'Saving…' : 'Save'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSaveAsTitle(currentFilename || 'Saved Snippet');
              setSaveAsFilename(currentFilename || 'snippet.txt');
              setSaveAsModalOpen(true);
            }}
          >
            <BookmarkPlus className="h-3.5 w-3.5" /> Save As
          </Button>
          {running ? (
            <Button size="sm" variant="danger" onClick={() => void handleStopExecution()}>
              <Square className="h-3.5 w-3.5 fill-current" /> Stop
            </Button>
          ) : (
            <Button size="sm" onClick={() => void handleRunCode()}>
              <Play className="h-3.5 w-3.5" /> Run Code
            </Button>
          )}
        </div>
      </div>

      {workspaceError && <ApiErrorBanner message={workspaceError} />}

      {/* Mobile / Tablet Panel Switcher */}
      <div className="grid grid-cols-4 gap-1 rounded-[10px] border border-[#E5E7EB] bg-white p-1 lg:hidden">
        {(
          [
            { id: 'explorer', label: 'Explorer' },
            { id: 'editor', label: 'Editor' },
            { id: 'console', label: 'Console' },
            { id: 'ai', label: 'AI' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobileView(tab.id)}
            className={cn(
              'rounded-[8px] py-1.5 text-xs font-semibold',
              mobileView === tab.id ? 'bg-[#635BDB] text-white' : 'text-[#64748B]'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Three-Panel IDE Surface */}
      <div className="flex min-h-[680px] flex-col overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-white shadow-card lg:h-[calc(100vh-185px)] lg:flex-row">
        {/* LEFT: Workspace Explorer */}
        {showLeft && (
          <div
            style={{ width: typeof window !== 'undefined' && window.innerWidth >= 1024 ? `${leftWidth}px` : undefined }}
            className={cn(
              'min-h-0 shrink-0 border-b border-[#E5E7EB] lg:border-b-0 lg:border-r',
              mobileView !== 'explorer' && 'hidden lg:block'
            )}
          >
            <WorkspaceExplorerPanel
              projects={workspaces}
              activeProject={activeProject}
              activeFileId={activeFileId}
              dirtyFileIds={dirtyFileIds}
              languages={languages}
              frameworks={frameworks}
              snippets={snippets}
              loadingProjects={Boolean(loading.workspaces)}
              loadingSnippets={Boolean(loading.snippets)}
              snippetsError={errors.snippets}
              dockerAvailable={dockerAvailable}
              onSelectProject={(id) => void loadProjectIntoIde(id)}
              onOpenNewProjectModal={() => {
                setNewProjLanguage(languageId);
                const rt = languages.find((l) => l.id === languageId);
                setNewProjEntry(rt?.defaultEntryFile || 'main.txt');
                setNewProjModalOpen(true);
              }}
              onDeleteProject={(id) => void handleDeleteProject(id)}
              onOpenFile={handleOpenFile}
              onCreateFile={handleCreateFile}
              onRenameFile={handleRenameFile}
              onDeleteFile={handleDeleteFile}
              onSetEntryFile={(path) => handleUpdateProjectConfig({ entryFile: path })}
              onUploadFiles={handleUploadFiles}
              onLoadSnippet={(s) => void handleLoadSnippet(s)}
              onDeleteSnippet={(id) => void deleteSavedSnippet(id)}
              onBookmarkActiveFile={() => {
                setSaveAsTitle(currentFilename || 'Saved Snippet');
                setSaveAsFilename(currentFilename || 'snippet.txt');
                setSaveAsModalOpen(true);
              }}
              onUpdateProjectConfig={handleUpdateProjectConfig}
              onAddDependency={handleAddDependency}
              onRemoveDependency={handleRemoveDependency}
            />
          </div>
        )}

        {showLeft && (
          <div
            role="separator"
            aria-orientation="vertical"
            onMouseDown={(e) => startDrag('x-left', e)}
            className="hidden w-1 cursor-col-resize bg-transparent transition-colors hover:bg-[#635BDB]/40 lg:block"
          />
        )}

        {/* CENTER: Open Tabs + Monaco Editor + Bottom Console */}
        <div
          className={cn(
            'flex min-h-0 min-w-0 flex-1 flex-col',
            mobileView !== 'editor' && mobileView !== 'console' && 'hidden lg:flex'
          )}
        >
          {/* Open File Tabs */}
          <div
            className={cn(
              'flex items-center gap-1 overflow-x-auto border-b border-[#E5E7EB] bg-[#F8FAFC] px-2 py-1.5',
              mobileView === 'console' && 'hidden lg:flex'
            )}
          >
            {openTabs.length === 0 ? (
              <div className="flex items-center gap-2 px-2 py-1 text-xs font-mono text-[#64748B]">
                <span>{currentFilename}</span>
                <Badge variant="default">Scratch</Badge>
              </div>
            ) : (
              openTabs.map((tabFile) => {
                const active = tabFile.id === activeFileId;
                const dirty = dirtyFileIds.has(tabFile.id);
                return (
                  <div
                    key={tabFile.id}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1 font-mono text-xs transition-colors',
                      active
                        ? 'border-[#635BDB]/40 bg-white font-semibold text-[#172033] shadow-sm'
                        : 'border-transparent text-[#64748B] hover:bg-white/70'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenFile(tabFile.id)}
                      className="truncate max-w-[160px]"
                    >
                      {tabFile.path}
                    </button>
                    {dirty && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                    <button
                      type="button"
                      aria-label={`Close ${tabFile.path}`}
                      onClick={() => handleCloseTab(tabFile.id)}
                      className="rounded p-0.5 text-[#94A3B8] hover:bg-slate-200 hover:text-[#172033]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Monaco Editor */}
          <div
            className={cn(
              'min-h-[280px] flex-1 p-2 bg-[#F8FAFC]',
              mobileView === 'console' && 'hidden lg:block'
            )}
          >
            <CodeEditor
              value={currentCode}
              onChange={handleEditorChange}
              language={currentRuntime?.monacoLanguage ?? languageId}
              themeMode={editorTheme}
              fontSize={fontSize}
              wordWrap={wordWrap}
              height="100%"
              className="h-full"
              onSaveShortcut={() => void handleSaveCurrentFile()}
              onRunShortcut={() => void handleRunCode()}
              onSelectionChange={setSelectedText}
              onMountEditor={(editor) => {
                monacoEditorRef.current = editor;
              }}
            />
          </div>

          {showBottom && (
            <div
              role="separator"
              aria-orientation="horizontal"
              onMouseDown={(e) => startDrag('y-bottom', e)}
              className="hidden h-1 cursor-row-resize bg-[#E5E7EB] transition-colors hover:bg-[#635BDB]/60 lg:block"
            />
          )}

          {/* BOTTOM: Universal Execution Console */}
          {showBottom && (
            <div
              style={{ height: typeof window !== 'undefined' && window.innerWidth >= 1024 ? `${bottomHeight}px` : '260px' }}
              className={cn(
                'shrink-0 border-t border-[#E5E7EB] lg:border-t-0',
                mobileView === 'editor' && 'hidden lg:block'
              )}
            >
              <UniversalConsolePanel
                executionResult={executionResult}
                running={running}
                stdinValue={stdinValue}
                onStdinChange={setStdinValue}
                terminalLines={terminalLines}
                onClearConsole={() => {
                  setTerminalLines([]);
                  setExecutionResult(null);
                }}
                onStopExecution={() => void handleStopExecution()}
                sessions={sessions}
                loadingSessions={Boolean(loading.sessions)}
                onLoadSessionCode={(code, title, lang) => {
                  setLanguageId(inferLanguageId(lang, languages));
                  setScratchFilename(title);
                  setScratchCode(code);
                  setActiveFileId(null);
                }}
                activeFiles={activeProject?.files ?? []}
                activeRuntime={currentRuntime}
                activeFramework={activeFramework}
                dockerAvailable={dockerAvailable}
              />
            </div>
          )}
        </div>

        {showRight && (
          <div
            role="separator"
            aria-orientation="vertical"
            onMouseDown={(e) => startDrag('x-right', e)}
            className="hidden w-1 cursor-col-resize bg-transparent transition-colors hover:bg-[#635BDB]/40 lg:block"
          />
        )}

        {/* RIGHT: Multi-Language AI Assistant */}
        {showRight && (
          <div
            style={{ width: typeof window !== 'undefined' && window.innerWidth >= 1024 ? `${rightWidth}px` : undefined }}
            className={cn(
              'min-h-0 shrink-0 border-t border-[#E5E7EB] lg:border-l lg:border-t-0',
              mobileView !== 'ai' && 'hidden lg:block'
            )}
          >
            <PlaygroundAiPanel
              languageName={currentRuntime?.displayName ?? languageId}
              filename={currentFilename}
              selectedText={selectedText}
              lastError={executionResult?.stderr || undefined}
              aiLoading={aiLoading}
              aiError={aiError}
              aiResponse={aiResponse}
              activeTaskLabel={activeAiTaskLabel}
              onRunAiTask={(task, label) => void handleRunAiTask(task, label)}
              onOpenInTutor={() => void handleOpenInTutor()}
            />
          </div>
        )}
      </div>

      {/* New Workspace Modal */}
      <Modal
        open={newProjModalOpen}
        onClose={() => setNewProjModalOpen(false)}
        title="Create Workspace Project"
        description="Configure your programming language, runtime version, and optional framework."
        footer={
          <>
            <Button variant="outline" onClick={() => setNewProjModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={creatingProj || !newProjName.trim()}
              onClick={(e) => void handleCreateProject(e)}
            >
              {creatingProj ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Create Workspace
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleCreateProject(e)} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-[#172033]">Project name</label>
            <input
              type="text"
              required
              value={newProjName}
              onChange={(e) => setNewProjName(e.target.value)}
              placeholder="e.g. Data Structures Lab"
              className="mt-1 h-9 w-full rounded-[8px] border border-[#E5E7EB] px-3 outline-none focus:border-[#635BDB]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#172033]">Primary Language</label>
              <select
                value={newProjLanguage}
                onChange={(e) => {
                  const next = languages.find((l) => l.id === e.target.value);
                  setNewProjLanguage(e.target.value);
                  if (next) setNewProjEntry(next.defaultEntryFile);
                }}
                className="mt-1 h-9 w-full rounded-[8px] border border-[#E5E7EB] bg-white px-2.5"
              >
                {languages.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#172033]">Entry file</label>
              <input
                type="text"
                value={newProjEntry}
                onChange={(e) => setNewProjEntry(e.target.value)}
                className="mt-1 h-9 w-full rounded-[8px] border border-[#E5E7EB] px-3 font-mono outline-none focus:border-[#635BDB]"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#172033]">Optional Framework</label>
            <select
              value={newProjFramework}
              onChange={(e) => setNewProjFramework(e.target.value)}
              className="mt-1 h-9 w-full rounded-[8px] border border-[#E5E7EB] bg-white px-2.5"
            >
              <option value="">None (Standard Language Runtime)</option>
              {frameworks.map((fw) => (
                <option key={fw.id} value={fw.id}>
                  {fw.name} ({fw.configFile})
                </option>
              ))}
            </select>
          </div>
        </form>
      </Modal>

      {/* Save As Snippet Modal */}
      <Modal
        open={saveAsModalOpen}
        onClose={() => setSaveAsModalOpen(false)}
        title="Save Code Snippet"
        description="Bookmark the current file in your Supabase Saved Snippets library."
        footer={
          <>
            <Button variant="outline" onClick={() => setSaveAsModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={savingSnippet || !saveAsTitle.trim()}
              onClick={(e) => void handleSaveAsSubmit(e)}
            >
              {savingSnippet ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              Save Snippet
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSaveAsSubmit(e)} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#172033]">Snippet title</label>
            <input
              type="text"
              required
              value={saveAsTitle}
              onChange={(e) => setSaveAsTitle(e.target.value)}
              className="mt-1 h-9 w-full rounded-[8px] border border-[#E5E7EB] px-3 outline-none focus:border-[#635BDB]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#172033]">Filename</label>
              <input
                type="text"
                value={saveAsFilename}
                onChange={(e) => setSaveAsFilename(e.target.value)}
                className="mt-1 h-9 w-full rounded-[8px] border border-[#E5E7EB] px-3 font-mono outline-none focus:border-[#635BDB]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#172033]">Visibility</label>
              <select
                value={saveAsVisibility}
                onChange={(e) =>
                  setSaveAsVisibility(e.target.value as 'private' | 'unlisted' | 'public')
                }
                className="mt-1 h-9 w-full rounded-[8px] border border-[#E5E7EB] bg-white px-2.5"
              >
                <option value="private">Private</option>
                <option value="unlisted">Unlisted</option>
                <option value="public">Public</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#172033]">Description</label>
            <textarea
              rows={2}
              value={saveAsDescription}
              onChange={(e) => setSaveAsDescription(e.target.value)}
              className="mt-1 w-full rounded-[8px] border border-[#E5E7EB] p-2.5 outline-none focus:border-[#635BDB]"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
