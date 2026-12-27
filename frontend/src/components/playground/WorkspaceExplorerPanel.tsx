import { useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronRight,
  Crown,
  FileCode2,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  KeyRound,
  Lock,
  Package,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type {
  DependencyEntry,
  FrameworkConfig,
  LanguageRuntimeConfig,
  PackageManagerId,
  SavedSnippet,
  WorkspaceFile,
  WorkspaceProjectDetail,
} from '../../types/domain';
import { cn } from '../../utils/cn';

interface WorkspaceExplorerPanelProps {
  projects: { id: string; name: string; language: string; runtimeVersion: string }[];
  activeProject: WorkspaceProjectDetail | null;
  activeFileId: string | null;
  dirtyFileIds: Set<string>;
  languages: LanguageRuntimeConfig[];
  frameworks: FrameworkConfig[];
  snippets: SavedSnippet[];
  loadingProjects: boolean;
  loadingSnippets: boolean;
  snippetsError?: string | null;
  providerAvailable: boolean;
  onSelectProject: (projectId: string) => void;
  onOpenNewProjectModal: () => void;
  onDeleteProject: (projectId: string) => void;
  onOpenFile: (fileId: string) => void;
  onCreateFile: (path: string, isFolder: boolean) => Promise<void>;
  onRenameFile: (file: WorkspaceFile, nextPath: string) => Promise<void>;
  onDeleteFile: (file: WorkspaceFile) => Promise<void>;
  onSetEntryFile: (path: string) => Promise<void>;
  onUploadFiles: (files: Array<{ path: string; content: string }>) => Promise<void>;
  onLoadSnippet: (snippet: SavedSnippet) => void;
  onDeleteSnippet: (id: string) => void;
  onBookmarkActiveFile: () => void;
  onUpdateProjectConfig: (patch: {
    language?: string;
    runtimeVersion?: string;
    framework?: string | null;
    entryFile?: string;
    envVars?: Array<{ key: string; value?: string; isSecret: boolean }>;
    projectConfig?: Record<string, unknown>;
  }) => Promise<void>;
  onAddDependency: (input: {
    packageName: string;
    version: string;
    manager: PackageManagerId;
    isDev: boolean;
    installViaProvider: boolean;
  }) => Promise<void>;
  onRemoveDependency: (packageName: string) => Promise<void>;
}

const ALL_PACKAGE_MANAGERS: PackageManagerId[] = [
  'npm',
  'pnpm',
  'yarn',
  'pip',
  'poetry',
  'maven',
  'gradle',
  'composer',
  'cargo',
  'go',
];

export function WorkspaceExplorerPanel({
  projects,
  activeProject,
  activeFileId,
  dirtyFileIds,
  languages,
  frameworks,
  snippets,
  loadingProjects,
  loadingSnippets,
  snippetsError,
  providerAvailable,
  onSelectProject,
  onOpenNewProjectModal,
  onDeleteProject,
  onOpenFile,
  onCreateFile,
  onRenameFile,
  onDeleteFile,
  onSetEntryFile,
  onUploadFiles,
  onLoadSnippet,
  onDeleteSnippet,
  onBookmarkActiveFile,
  onUpdateProjectConfig,
  onAddDependency,
  onRemoveDependency,
}: WorkspaceExplorerPanelProps) {
  const [section, setSection] = useState<'workspace' | 'snippets' | 'settings'>('workspace');
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(new Set());
  const [creatingMode, setCreatingMode] = useState<'file' | 'folder' | null>(null);
  const [newPathInput, setNewPathInput] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [snippetQuery, setSnippetQuery] = useState('');

  // Dependency & env variable local inputs
  const [pkgName, setPkgName] = useState('');
  const [pkgVersion, setPkgVersion] = useState('latest');
  const [pkgManager, setPkgManager] = useState<PackageManagerId>('npm');
  const [pkgDev, setPkgDev] = useState(false);
  const [envKey, setEnvKey] = useState('');
  const [envVal, setEnvVal] = useState('');
  const [envSecret, setEnvSecret] = useState(true);
  const [compilerFlagsInput, setCompilerFlagsInput] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const uploadRef = useRef<HTMLInputElement>(null);

  const activeRuntime = useMemo(
    () => languages.find((l) => l.id === activeProject?.language),
    [languages, activeProject?.language]
  );

  const availableManagers = activeRuntime?.packageManagers?.length
    ? activeRuntime.packageManagers
    : ALL_PACKAGE_MANAGERS;

  const visibleFiles = useMemo(() => {
    if (!activeProject) return [];
    const sorted = [...activeProject.files].sort((a, b) => {
      if (a.path.split('/').length === b.path.split('/').length && a.isFolder !== b.isFolder) {
        return a.isFolder ? -1 : 1;
      }
      return a.path.localeCompare(b.path);
    });
    return sorted.filter((f) => {
      const parts = f.path.split('/');
      for (let i = 1; i < parts.length; i++) {
        const parent = parts.slice(0, i).join('/');
        if (collapsedFolders.has(parent)) return false;
      }
      return true;
    });
  }, [activeProject, collapsedFolders]);

  const filteredSnippets = useMemo(() => {
    const q = snippetQuery.trim().toLowerCase();
    if (!q) return snippets;
    return snippets.filter((s) =>
      `${s.title} ${s.filename} ${s.language} ${s.description ?? ''}`.toLowerCase().includes(q)
    );
  }, [snippets, snippetQuery]);

  const toggleFolder = (path: string) => {
    setCollapsedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creatingMode || !newPathInput.trim() || !activeProject) return;
    setBusyAction(true);
    try {
      await onCreateFile(newPathInput.trim(), creatingMode === 'folder');
      setNewPathInput('');
      setCreatingMode(null);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSubmitRename = async (file: WorkspaceFile) => {
    if (!renameValue.trim() || renameValue.trim() === file.path) {
      setRenamingId(null);
      return;
    }
    await onRenameFile(file, renameValue.trim());
    setRenamingId(null);
  };

  const handleUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list || list.length === 0) return;
    const loaded: Array<{ path: string; content: string }> = [];
    for (const file of Array.from(list).slice(0, 25)) {
      const content = await file.text();
      loaded.push({ path: file.webkitRelativePath || file.name, content });
    }
    await onUploadFiles(loaded);
    e.target.value = '';
  };

  const handleAddDep = async (installViaProvider: boolean) => {
    if (!pkgName.trim()) return;
    setBusyAction(true);
    try {
      await onAddDependency({
        packageName: pkgName.trim(),
        version: pkgVersion.trim() || 'latest',
        manager: availableManagers.includes(pkgManager) ? pkgManager : availableManagers[0],
        isDev: pkgDev,
        installViaProvider,
      });
      setPkgName('');
      setPkgVersion('latest');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddEnvVar = async () => {
    if (!activeProject || !envKey.trim()) return;
    const existing = activeProject.envVars
      .filter((v) => v.key !== envKey.trim())
      .map((v) => ({ key: v.key, value: v.value, isSecret: v.isSecret }));
    existing.push({ key: envKey.trim(), value: envVal, isSecret: envSecret });
    setBusyAction(true);
    try {
      await onUpdateProjectConfig({ envVars: existing });
      setEnvKey('');
      setEnvVal('');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemoveEnvVar = async (key: string) => {
    if (!activeProject) return;
    const remaining = activeProject.envVars
      .filter((v) => v.key !== key)
      .map((v) => ({ key: v.key, value: v.value, isSecret: v.isSecret }));
    await onUpdateProjectConfig({ envVars: remaining });
  };

  return (
    <aside className="flex h-full min-h-0 flex-col bg-white">
      {/* Sub-navigation */}
      <div className="grid grid-cols-3 border-b border-[#E5E7EB] bg-[#F8FAFC] p-1">
        {(
          [
            { id: 'workspace', label: 'Workspace' },
            { id: 'snippets', label: `Snippets (${snippets.length})` },
            { id: 'settings', label: 'Config' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={cn(
              'rounded-[8px] px-2 py-1.5 text-[11px] font-semibold transition-colors',
              section === tab.id
                ? 'bg-white text-[#635BDB] shadow-sm'
                : 'text-[#64748B] hover:text-[#172033]'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5">
        {section === 'workspace' && (
          <div className="space-y-3.5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Workspace Project
                </span>
                <button
                  type="button"
                  onClick={onOpenNewProjectModal}
                  className="inline-flex items-center gap-1 rounded-md bg-[#EEF0FF] px-2 py-1 text-[11px] font-semibold text-[#635BDB] hover:bg-[#E2E5FF]"
                >
                  <Plus className="h-3 w-3" /> New
                </button>
              </div>

              {projects.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Active workspace project"
                    value={activeProject?.id ?? ''}
                    onChange={(e) => onSelectProject(e.target.value)}
                    className="h-8 min-w-0 flex-1 rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2 text-xs font-semibold text-[#172033]"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.language})
                      </option>
                    ))}
                  </select>
                  {activeProject && (
                    <button
                      type="button"
                      title="Delete project"
                      aria-label={`Delete project ${activeProject.name}`}
                      onClick={() => onDeleteProject(activeProject.id)}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] border border-[#E5E7EB] text-[#64748B] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {loadingProjects && !activeProject ? (
              <p className="py-4 text-xs text-[#64748B]">Loading workspace files…</p>
            ) : !activeProject ? (
              <div className="rounded-[10px] border border-dashed border-[#E5E7EB] bg-[#F8FAFC] p-4 text-center">
                <p className="text-xs font-semibold text-[#172033]">No workspace project yet</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
                  Create a multi-file workspace project in any language or open a saved snippet.
                </p>
                <Button size="sm" className="mt-3 w-full" onClick={onOpenNewProjectModal}>
                  <Plus className="h-3.5 w-3.5" /> Create Workspace
                </Button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between border-y border-[#E5E7EB] py-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Files
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Create file"
                      aria-label="Create file"
                      onClick={() => {
                        setCreatingMode('file');
                        setNewPathInput('');
                      }}
                      className="rounded p-1 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Create folder"
                      aria-label="Create folder"
                      onClick={() => {
                        setCreatingMode('folder');
                        setNewPathInput('');
                      }}
                      className="rounded p-1 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Upload files"
                      aria-label="Upload files"
                      onClick={() => uploadRef.current?.click()}
                      className="rounded p-1 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                    </button>
                    <input
                      ref={uploadRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => void handleUploadChange(e)}
                    />
                  </div>
                </div>

                {creatingMode && (
                  <form onSubmit={(e) => void handleSubmitCreate(e)} className="flex gap-1.5">
                    <input
                      type="text"
                      autoFocus
                      value={newPathInput}
                      onChange={(e) => setNewPathInput(e.target.value)}
                      placeholder={creatingMode === 'folder' ? 'src/utils' : 'src/helper.py'}
                      className="h-8 min-w-0 flex-1 rounded-[8px] border border-[#635BDB] px-2 font-mono text-xs outline-none"
                    />
                    <Button size="sm" type="submit" disabled={busyAction}>
                      Add
                    </Button>
                  </form>
                )}

                <div className="space-y-0.5">
                  {visibleFiles.length === 0 ? (
                    <p className="py-3 text-xs text-[#64748B]">
                      Empty workspace. Click + File or Upload above.
                    </p>
                  ) : (
                    visibleFiles.map((file) => {
                      const depth = file.path.split('/').length - 1;
                      const label = file.path.split('/').pop() || file.path;
                      const isActive = file.id === activeFileId;
                      const isEntry = !file.isFolder && file.path === activeProject.entryFile;
                      const isDirty = dirtyFileIds.has(file.id);
                      const isCollapsed = collapsedFolders.has(file.path);

                      return (
                        <div
                          key={file.id}
                          style={{ paddingLeft: `${depth * 12 + 6}px` }}
                          className={cn(
                            'group flex items-center justify-between gap-1 rounded-[8px] pr-1.5 py-1.5 text-xs transition-colors',
                            isActive
                              ? 'bg-[#EEF0FF] font-semibold text-[#172033]'
                              : 'text-[#475569] hover:bg-[#F8FAFC]'
                          )}
                        >
                          {renamingId === file.id ? (
                            <input
                              type="text"
                              autoFocus
                              value={renameValue}
                              onChange={(e) => setRenameValue(e.target.value)}
                              onBlur={() => void handleSubmitRename(file)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleSubmitRename(file);
                                if (e.key === 'Escape') setRenamingId(null);
                              }}
                              className="h-6 min-w-0 flex-1 rounded border border-[#635BDB] bg-white px-1.5 font-mono text-xs outline-none"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                file.isFolder ? toggleFolder(file.path) : onOpenFile(file.id)
                              }
                              className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                            >
                              {file.isFolder ? (
                                <>
                                  {isCollapsed ? (
                                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                                  ) : (
                                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                                  )}
                                  {isCollapsed ? (
                                    <Folder className="h-3.5 w-3.5 shrink-0 text-[#8B7CF6]" />
                                  ) : (
                                    <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#635BDB]" />
                                  )}
                                </>
                              ) : (
                                <FileCode2
                                  className={cn(
                                    'h-3.5 w-3.5 shrink-0',
                                    isActive ? 'text-[#635BDB]' : 'text-[#64748B]'
                                  )}
                                />
                              )}
                              <span className="truncate font-mono text-[12px]">{label}</span>
                              {isEntry && (
                                <span title="Entry file" className="text-[#16A37A]">
                                  <Crown className="h-3 w-3" />
                                </span>
                              )}
                              {isDirty && (
                                <span
                                  title="Unsaved changes"
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                                />
                              )}
                            </button>
                          )}

                          <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
                            {!file.isFolder && !isEntry && (
                              <button
                                type="button"
                                title="Set as entry file"
                                onClick={() => void onSetEntryFile(file.path)}
                                className="rounded p-1 text-[#64748B] hover:bg-white hover:text-[#16A37A]"
                              >
                                <Crown className="h-3 w-3" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Rename"
                              aria-label={`Rename ${file.path}`}
                              onClick={() => {
                                setRenamingId(file.id);
                                setRenameValue(file.path);
                              }}
                              className="rounded p-1 text-[#64748B] hover:bg-white hover:text-[#172033]"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              title="Delete"
                              aria-label={`Delete ${file.path}`}
                              onClick={() => void onDeleteFile(file)}
                              className="rounded p-1 text-[#64748B] hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {section === 'snippets' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Saved Snippets
              </span>
              <button
                type="button"
                onClick={onBookmarkActiveFile}
                className="inline-flex items-center gap-1 rounded-md bg-[#EEF0FF] px-2 py-1 text-[11px] font-semibold text-[#635BDB] hover:bg-[#E2E5FF]"
              >
                <BookmarkPlus className="h-3 w-3" /> Save Current
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                type="search"
                value={snippetQuery}
                onChange={(e) => setSnippetQuery(e.target.value)}
                placeholder="Search saved snippets…"
                className="h-8 w-full rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] pl-8 pr-2.5 text-xs outline-none focus:border-[#635BDB] focus:bg-white"
              />
            </div>

            {snippetsError ? (
              <p className="text-xs text-red-600">{snippetsError}</p>
            ) : loadingSnippets ? (
              <p className="text-xs text-[#64748B]">Loading saved snippets…</p>
            ) : filteredSnippets.length === 0 ? (
              <div className="rounded-[10px] border border-dashed border-[#E5E7EB] bg-[#F8FAFC] p-4 text-center">
                <p className="text-xs font-semibold text-[#172033]">No saved snippets found</p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Save any open file as a snippet bookmark to reuse it across sessions.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {filteredSnippets.map((snip) => (
                  <div
                    key={snip.id}
                    className="flex items-start justify-between gap-1 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-2.5 hover:bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => onLoadSnippet(snip)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <p className="truncate font-mono text-xs font-semibold text-[#172033]">
                          {snip.filename}
                        </p>
                        <Badge variant="default">{snip.language}</Badge>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#64748B]">{snip.title}</p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete snippet ${snip.title}`}
                      onClick={() => onDeleteSnippet(snip.id)}
                      className="rounded p-1 text-[#64748B] hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {section === 'settings' && (
          <div className="space-y-5">
            {!activeProject ? (
              <div className="rounded-[10px] border border-dashed border-[#E5E7EB] bg-[#F8FAFC] p-4 text-center text-xs text-[#64748B]">
                Select or create a workspace project first to manage runtime versions, dependencies, and environment variables.
              </div>
            ) : (
              <>
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    <Settings2 className="h-3.5 w-3.5 text-[#635BDB]" /> Runtime & Framework
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#172033]">Language</label>
                    <select
                      aria-label="Project language"
                      value={activeProject.language}
                      onChange={(e) => {
                        const nextLang = languages.find((l) => l.id === e.target.value);
                        void onUpdateProjectConfig({
                          language: e.target.value,
                          runtimeVersion: nextLang?.defaultVersion ?? 'default',
                        });
                      }}
                      className="mt-1 h-8 w-full rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2 text-xs font-medium text-[#172033]"
                    >
                      {languages.map((lang) => (
                        <option key={lang.id} value={lang.id}>
                          {lang.displayName} ({lang.executionMode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#172033]">
                        Runtime Version
                      </label>
                      <select
                        aria-label="Project runtime version"
                        value={activeProject.runtimeVersion}
                        onChange={(e) =>
                          void onUpdateProjectConfig({ runtimeVersion: e.target.value })
                        }
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2 text-xs font-medium text-[#172033]"
                      >
                        {(activeRuntime?.supportedVersions ?? [activeProject.runtimeVersion]).map(
                          (ver) => (
                            <option key={ver} value={ver}>
                              {ver}
                            </option>
                          )
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#172033]">
                        Entry File
                      </label>
                      <select
                        aria-label="Project entry file"
                        value={activeProject.entryFile}
                        onChange={(e) => void onUpdateProjectConfig({ entryFile: e.target.value })}
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2 font-mono text-xs text-[#172033]"
                      >
                        {activeProject.files
                          .filter((f) => !f.isFolder)
                          .map((f) => (
                            <option key={f.id} value={f.path}>
                              {f.path}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#172033]">
                      Framework / Stack
                    </label>
                    <select
                      aria-label="Project framework"
                      value={activeProject.framework ?? ''}
                      onChange={(e) =>
                        void onUpdateProjectConfig({
                          framework: e.target.value || null,
                        })
                      }
                      className="mt-1 h-8 w-full rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2 text-xs font-medium text-[#172033]"
                    >
                      <option value="">None (Standard Language Runtime)</option>
                      {frameworks.map((fw) => (
                        <option key={fw.id} value={fw.id}>
                          {fw.name} ({fw.configFile})
                        </option>
                      ))}
                    </select>
                    {activeProject.framework && (
                      <p className="mt-1 rounded-[8px] border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900">
                        {
                          frameworks.find((f) => f.id === activeProject.framework)
                            ?.runtimeRequirement
                        }
                      </p>
                    )}
                  </div>
                </div>

                {/* Dependencies */}
                <div className="space-y-2 border-t border-[#E5E7EB] pt-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      <Package className="h-3.5 w-3.5 text-[#635BDB]" /> Dependencies
                    </span>
                    <Badge variant={providerAvailable ? 'success' : 'warning'}>
                      {providerAvailable ? 'Provider Ready' : 'Manifest Only'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="text"
                      value={pkgName}
                      onChange={(e) => setPkgName(e.target.value)}
                      placeholder="package"
                      className="col-span-2 h-8 rounded-[8px] border border-[#E5E7EB] px-2 font-mono text-xs outline-none focus:border-[#635BDB]"
                    />
                    <input
                      type="text"
                      value={pkgVersion}
                      onChange={(e) => setPkgVersion(e.target.value)}
                      placeholder="latest"
                      className="h-8 rounded-[8px] border border-[#E5E7EB] px-2 font-mono text-xs outline-none focus:border-[#635BDB]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Package manager"
                      value={availableManagers.includes(pkgManager) ? pkgManager : availableManagers[0]}
                      onChange={(e) => setPkgManager(e.target.value as PackageManagerId)}
                      className="h-8 flex-1 rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2 text-xs font-medium"
                    >
                      {availableManagers.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1 text-[11px] text-[#64748B]">
                      <input
                        type="checkbox"
                        checked={pkgDev}
                        onChange={(e) => setPkgDev(e.target.checked)}
                        className="accent-[#635BDB]"
                      />
                      dev
                    </label>
                    <Button
                      size="sm"
                      disabled={busyAction || !pkgName.trim()}
                      onClick={() => void handleAddDep(providerAvailable)}
                    >
                      Add
                    </Button>
                  </div>

                  <div className="space-y-1">
                    {activeProject.dependencies.length === 0 ? (
                      <p className="text-[11px] text-[#64748B]">No dependencies configured.</p>
                    ) : (
                      activeProject.dependencies.map((dep: DependencyEntry) => (
                        <div
                          key={`${dep.manager}:${dep.name}`}
                          className="flex items-center justify-between rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                        >
                          <div className="min-w-0 truncate font-mono text-[11px]">
                            <span className="font-semibold text-[#172033]">{dep.name}</span>{' '}
                            <span className="text-[#64748B]">@{dep.version}</span>{' '}
                            <Badge variant="default">{dep.manager}</Badge>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onRemoveDependency(dep.name)}
                            className="rounded p-1 text-[#64748B] hover:text-red-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Environment Variables & Compiler Flags */}
                <div className="space-y-2 border-t border-[#E5E7EB] pt-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    <KeyRound className="h-3.5 w-3.5 text-[#635BDB]" /> Environment Variables
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={envKey}
                      onChange={(e) => setEnvKey(e.target.value)}
                      placeholder="ENV_KEY"
                      className="h-8 rounded-[8px] border border-[#E5E7EB] px-2 font-mono text-xs outline-none focus:border-[#635BDB]"
                    />
                    <input
                      type={envSecret ? 'password' : 'text'}
                      value={envVal}
                      onChange={(e) => setEnvVal(e.target.value)}
                      placeholder="value"
                      className="h-8 rounded-[8px] border border-[#E5E7EB] px-2 font-mono text-xs outline-none focus:border-[#635BDB]"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                      <input
                        type="checkbox"
                        checked={envSecret}
                        onChange={(e) => setEnvSecret(e.target.checked)}
                        className="accent-[#635BDB]"
                      />
                      <Lock className="h-3 w-3" /> Mask secret value
                    </label>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyAction || !envKey.trim()}
                      onClick={() => void handleAddEnvVar()}
                    >
                      Save Var
                    </Button>
                  </div>
                  {activeProject.envVars.length > 0 && (
                    <div className="space-y-1">
                      {activeProject.envVars.map((item) => (
                        <div
                          key={item.key}
                          className="flex items-center justify-between rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[11px]"
                        >
                          <span className="truncate">
                            <strong>{item.key}</strong>={item.value}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleRemoveEnvVar(item.key)}
                            className="rounded p-1 text-[#64748B] hover:text-red-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2">
                    <label className="block text-[11px] font-semibold text-[#172033]">
                      Compiler / Build Arguments
                    </label>
                    <div className="mt-1 flex gap-1.5">
                      <input
                        type="text"
                        value={compilerFlagsInput}
                        onChange={(e) => setCompilerFlagsInput(e.target.value)}
                        placeholder="e.g. -O2 -Wall"
                        className="h-8 flex-1 rounded-[8px] border border-[#E5E7EB] px-2 font-mono text-xs outline-none focus:border-[#635BDB]"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const args = compilerFlagsInput
                            .split(/\s+/)
                            .map((s) => s.trim())
                            .filter(Boolean);
                          void onUpdateProjectConfig({
                            projectConfig: { ...activeProject.projectConfig, compilerArgs: args },
                          });
                        }}
                      >
                        <Check className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
