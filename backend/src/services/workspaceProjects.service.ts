import { getSupabaseClient } from '../config/supabase.js';
import {
  FRAMEWORK_CONFIGS,
  LANGUAGE_RUNTIMES,
  resolveLanguageRuntime,
  type PackageManagerId,
} from '../config/runtimes.js';
import { AppError, mapDatabaseError } from '../middleware/errorHandler.js';
import type { Database, Json } from '../types/database.types.js';
import {
  mergeStoredEnvVars,
  resolveExecutionEnvMap,
  toPublicEnvVars,
  type PublicEnvVar,
} from '../utils/secretBox.js';
import {
  getExecutionProvider,
  type DependencyInstallOutput,
  type WorkspaceExecutionOutput,
} from './executionProvider.js';

type ProjectRow = Database['public']['Tables']['workspace_projects']['Row'];
type FileRow = Database['public']['Tables']['workspace_files']['Row'];

export interface DependencyEntryDto {
  name: string;
  version: string;
  manager: PackageManagerId;
  isDev: boolean;
}

export interface WorkspaceProjectDto {
  id: string;
  name: string;
  description: string;
  language: string;
  runtimeVersion: string;
  framework: string | null;
  entryFile: string;
  dependencies: DependencyEntryDto[];
  envVars: PublicEnvVar[];
  projectConfig: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceFileDto {
  id: string;
  projectId: string;
  path: string;
  isFolder: boolean;
  language: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceDetailDto extends WorkspaceProjectDto {
  files: WorkspaceFileDto[];
}

function mapDependencyArray(raw: unknown): DependencyEntryDto[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      name: String(item.name ?? '').trim(),
      version: String(item.version ?? 'latest'),
      manager: String(item.manager ?? 'npm') as PackageManagerId,
      isDev: Boolean(item.isDev),
    }))
    .filter((d) => Boolean(d.name));
}

function mapProjectRow(row: ProjectRow): WorkspaceProjectDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    language: row.language,
    runtimeVersion: row.runtime_version,
    framework: row.framework,
    entryFile: row.entry_file,
    dependencies: mapDependencyArray(row.dependencies),
    envVars: toPublicEnvVars(row.env_vars),
    projectConfig:
      row.project_config && typeof row.project_config === 'object' && !Array.isArray(row.project_config)
        ? (row.project_config as Record<string, unknown>)
        : {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapFileRow(row: FileRow): WorkspaceFileDto {
  return {
    id: row.id,
    projectId: row.project_id,
    path: row.path,
    isFolder: row.is_folder,
    language: row.language,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function inferLanguageFromPath(filePath: string, fallback = 'plaintext'): string {
  const lower = filePath.toLowerCase();
  const extMatch = /\.([a-z0-9]+)$/.exec(lower);
  if (!extMatch) return fallback;
  const ext = `.${extMatch[1]}`;
  const matched = LANGUAGE_RUNTIMES.find((rt) => rt.fileExtensions.includes(ext));
  return matched?.id ?? fallback;
}

async function assertProjectOwnership(profileId: string, projectId: string): Promise<ProjectRow> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_projects')
    .select('*')
    .eq('id', projectId)
    .maybeSingle();

  if (error) throw mapDatabaseError(error, 'Failed to load workspace project.');
  if (!data) throw new AppError(404, 'not_found', 'Workspace project was not found.');
  if (data.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to access this workspace project.');
  }
  return data;
}

export async function getRuntimeRegistryStatus() {
  const provider = getExecutionProvider();
  const status = await provider.getStatus();
  const languages = LANGUAGE_RUNTIMES.map((lang) => {
    if (lang.executionMode === 'browser-preview') {
      return { ...lang, available: true, unavailableReason: null };
    }
    if (lang.executionMode === 'editor-only') {
      return {
        ...lang,
        available: false,
        unavailableReason: lang.notes ?? `${lang.displayName} is validated in the editor only.`,
      };
    }
    const supported =
      status.available &&
      (status.supportedLanguages.length === 0 || status.supportedLanguages.includes(lang.id));
    return {
      ...lang,
      available: supported,
      unavailableReason: supported
        ? null
        : status.reason ??
          `${lang.displayName} execution is currently unavailable because no external execution provider is configured.`,
    };
  });

  return {
    externalProviderConfigured: status.configured,
    externalProviderAvailable: status.available,
    providerId: status.providerId,
    providerName: status.providerName,
    providerReason: status.reason,
    browserLanguages: languages
      .filter((l) => l.executionMode === 'browser-preview')
      .map((l) => l.id),
    supportedExternalLanguages: status.supportedLanguages,
    languages,
    frameworks: FRAMEWORK_CONFIGS,
  };
}

export async function listWorkspaceProjects(profileId: string): Promise<WorkspaceProjectDto[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_projects')
    .select('*')
    .eq('user_id', profileId)
    .order('updated_at', { ascending: false })
    .order('id', { ascending: false });

  if (error) throw mapDatabaseError(error, 'Failed to load workspace projects.');
  return (data ?? []).map(mapProjectRow);
}

export async function getWorkspaceProjectDetail(
  profileId: string,
  projectId: string
): Promise<WorkspaceDetailDto> {
  const project = await assertProjectOwnership(profileId, projectId);
  const supabase = getSupabaseClient();
  const { data: files, error } = await supabase
    .from('workspace_files')
    .select('*')
    .eq('project_id', projectId)
    .eq('user_id', profileId)
    .order('is_folder', { ascending: false })
    .order('path', { ascending: true });

  if (error) throw mapDatabaseError(error, 'Failed to load workspace files.');
  return {
    ...mapProjectRow(project),
    files: (files ?? []).map(mapFileRow),
  };
}

export async function createWorkspaceProject(
  profileId: string,
  clerkUserId: string,
  input: {
    name: string;
    description: string;
    language: string;
    runtimeVersion?: string;
    framework?: string | null;
    entryFile?: string;
    dependencies: DependencyEntryDto[];
    envVars: Array<{ key: string; value?: string; isSecret: boolean }>;
    projectConfig: Record<string, unknown>;
    initialFiles?: Array<{ path: string; isFolder: boolean; language?: string | null; content: string }>;
  }
): Promise<WorkspaceDetailDto> {
  const runtime = resolveLanguageRuntime(input.language);
  const langId = runtime?.id ?? input.language.toLowerCase();
  const version =
    (input.runtimeVersion && runtime?.supportedVersions.includes(input.runtimeVersion)
      ? input.runtimeVersion
      : runtime?.defaultVersion) ?? 'default';
  const entryFile = input.entryFile || runtime?.defaultEntryFile || 'main.txt';
  const sealedEnv = mergeStoredEnvVars([], input.envVars);

  const supabase = getSupabaseClient();
  const { data: project, error } = await supabase
    .from('workspace_projects')
    .insert({
      user_id: profileId,
      clerk_user_id: clerkUserId,
      name: input.name,
      description: input.description,
      language: langId,
      runtime_version: version,
      framework: input.framework ?? null,
      entry_file: entryFile,
      dependencies: input.dependencies as unknown as NonNullable<Json>,
      env_vars: sealedEnv as unknown as NonNullable<Json>,
      project_config: input.projectConfig as unknown as NonNullable<Json>,
    })
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to create workspace project.');

  const filesToInsert =
    input.initialFiles && input.initialFiles.length > 0
      ? input.initialFiles.map((f) => ({
          project_id: project.id,
          user_id: profileId,
          clerk_user_id: clerkUserId,
          path: f.path,
          is_folder: f.isFolder,
          language: f.isFolder ? null : f.language ?? inferLanguageFromPath(f.path, langId),
          content: f.isFolder ? '' : f.content,
        }))
      : [
          {
            project_id: project.id,
            user_id: profileId,
            clerk_user_id: clerkUserId,
            path: entryFile,
            is_folder: false,
            language: langId,
            content: '',
          },
        ];

  const { data: createdFiles, error: filesErr } = await supabase
    .from('workspace_files')
    .insert(filesToInsert)
    .select('*');

  if (filesErr) throw mapDatabaseError(filesErr, 'Workspace created, but initial files could not be saved.');

  return {
    ...mapProjectRow(project),
    files: (createdFiles ?? []).map(mapFileRow),
  };
}

export async function updateWorkspaceProject(
  profileId: string,
  projectId: string,
  input: {
    name?: string;
    description?: string;
    language?: string;
    runtimeVersion?: string;
    framework?: string | null;
    entryFile?: string;
    dependencies?: DependencyEntryDto[];
    envVars?: Array<{ key: string; value?: string; isSecret: boolean }>;
    projectConfig?: Record<string, unknown>;
  }
): Promise<WorkspaceProjectDto> {
  const existing = await assertProjectOwnership(profileId, projectId);
  const patch: Database['public']['Tables']['workspace_projects']['Update'] = {};

  if (input.name !== undefined) patch.name = input.name;
  if (input.description !== undefined) patch.description = input.description;
  if (input.language !== undefined) {
    const rt = resolveLanguageRuntime(input.language);
    patch.language = rt?.id ?? input.language.toLowerCase();
  }
  if (input.runtimeVersion !== undefined) patch.runtime_version = input.runtimeVersion;
  if (input.framework !== undefined) patch.framework = input.framework;
  if (input.entryFile !== undefined) patch.entry_file = input.entryFile;
  if (input.dependencies !== undefined) {
    patch.dependencies = input.dependencies as unknown as NonNullable<Json>;
  }
  if (input.envVars !== undefined) {
    patch.env_vars = mergeStoredEnvVars(existing.env_vars, input.envVars) as unknown as NonNullable<Json>;
  }
  if (input.projectConfig !== undefined) {
    patch.project_config = input.projectConfig as unknown as NonNullable<Json>;
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_projects')
    .update(patch)
    .eq('id', projectId)
    .eq('user_id', profileId)
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to update workspace project.');
  return mapProjectRow(data);
}

export async function deleteWorkspaceProject(profileId: string, projectId: string): Promise<void> {
  await assertProjectOwnership(profileId, projectId);
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('workspace_projects')
    .delete()
    .eq('id', projectId)
    .eq('user_id', profileId);

  if (error) throw mapDatabaseError(error, 'Failed to delete workspace project.');
}

async function ensureParentFolders(
  projectId: string,
  profileId: string,
  clerkUserId: string,
  filePath: string
): Promise<void> {
  const parts = filePath.split('/');
  if (parts.length <= 1) return;

  const supabase = getSupabaseClient();
  const folderPaths: string[] = [];
  for (let i = 1; i < parts.length; i++) {
    folderPaths.push(parts.slice(0, i).join('/'));
  }

  const { data: existing } = await supabase
    .from('workspace_files')
    .select('path')
    .eq('project_id', projectId)
    .eq('user_id', profileId)
    .in('path', folderPaths);

  const existingSet = new Set((existing ?? []).map((r) => r.path));
  const missing = folderPaths.filter((p) => !existingSet.has(p));
  if (missing.length === 0) return;

  await supabase.from('workspace_files').upsert(
    missing.map((p) => ({
      project_id: projectId,
      user_id: profileId,
      clerk_user_id: clerkUserId,
      path: p,
      is_folder: true,
      language: null,
      content: '',
    })),
    { onConflict: 'project_id,path', ignoreDuplicates: true }
  );
}

export async function createWorkspaceFile(
  profileId: string,
  clerkUserId: string,
  projectId: string,
  input: { path: string; isFolder: boolean; language?: string | null; content: string }
): Promise<WorkspaceFileDto> {
  const project = await assertProjectOwnership(profileId, projectId);
  await ensureParentFolders(projectId, profileId, clerkUserId, input.path);

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_files')
    .insert({
      project_id: projectId,
      user_id: profileId,
      clerk_user_id: clerkUserId,
      path: input.path,
      is_folder: input.isFolder,
      language: input.isFolder
        ? null
        : input.language ?? inferLanguageFromPath(input.path, project.language),
      content: input.isFolder ? '' : input.content,
    })
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to create workspace file.');
  return mapFileRow(data);
}

export async function uploadWorkspaceFiles(
  profileId: string,
  clerkUserId: string,
  projectId: string,
  files: Array<{ path: string; content: string; language?: string | null }>
): Promise<WorkspaceFileDto[]> {
  const project = await assertProjectOwnership(profileId, projectId);
  for (const file of files) {
    await ensureParentFolders(projectId, profileId, clerkUserId, file.path);
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_files')
    .upsert(
      files.map((f) => ({
        project_id: projectId,
        user_id: profileId,
        clerk_user_id: clerkUserId,
        path: f.path,
        is_folder: false,
        language: f.language ?? inferLanguageFromPath(f.path, project.language),
        content: f.content,
      })),
      { onConflict: 'project_id,path' }
    )
    .select('*');

  if (error) throw mapDatabaseError(error, 'Failed to upload workspace files.');
  return (data ?? []).map(mapFileRow);
}

export async function updateWorkspaceFile(
  profileId: string,
  projectId: string,
  fileId: string,
  input: { path?: string; language?: string | null; content?: string }
): Promise<WorkspaceFileDto> {
  const project = await assertProjectOwnership(profileId, projectId);
  const supabase = getSupabaseClient();

  const { data: existing, error: selErr } = await supabase
    .from('workspace_files')
    .select('*')
    .eq('id', fileId)
    .eq('project_id', projectId)
    .maybeSingle();

  if (selErr) throw mapDatabaseError(selErr, 'Failed to locate workspace file.');
  if (!existing) throw new AppError(404, 'not_found', 'Workspace file was not found.');
  if (existing.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to edit this file.');
  }

  if (existing.is_folder && input.path && input.path !== existing.path) {
    const oldPrefix = `${existing.path}/`;
    const newPrefix = `${input.path}/`;
    const { data: descendants, error: descErr } = await supabase
      .from('workspace_files')
      .select('id, path')
      .eq('project_id', projectId)
      .eq('user_id', profileId)
      .like('path', `${oldPrefix}%`);

    if (descErr) throw mapDatabaseError(descErr, 'Failed to inspect folder children.');
    for (const child of descendants ?? []) {
      const nextChildPath = newPrefix + child.path.slice(oldPrefix.length);
      await supabase
        .from('workspace_files')
        .update({ path: nextChildPath })
        .eq('id', child.id)
        .eq('user_id', profileId);
    }
  }

  const patch: Database['public']['Tables']['workspace_files']['Update'] = {};
  if (input.path !== undefined) {
    patch.path = input.path;
    if (!existing.is_folder && input.language === undefined) {
      patch.language = inferLanguageFromPath(input.path, existing.language ?? project.language);
    }
  }
  if (input.language !== undefined) patch.language = input.language;
  if (input.content !== undefined && !existing.is_folder) patch.content = input.content;

  const { data: updated, error: updErr } = await supabase
    .from('workspace_files')
    .update(patch)
    .eq('id', fileId)
    .eq('user_id', profileId)
    .select('*')
    .single();

  if (updErr) throw mapDatabaseError(updErr, 'Failed to update workspace file.');

  if (input.path && existing.path === project.entry_file && !existing.is_folder) {
    await supabase
      .from('workspace_projects')
      .update({ entry_file: input.path })
      .eq('id', projectId)
      .eq('user_id', profileId);
  }

  return mapFileRow(updated);
}

export async function deleteWorkspaceFile(
  profileId: string,
  projectId: string,
  fileId: string
): Promise<void> {
  await assertProjectOwnership(profileId, projectId);
  const supabase = getSupabaseClient();

  const { data: existing, error: selErr } = await supabase
    .from('workspace_files')
    .select('*')
    .eq('id', fileId)
    .eq('project_id', projectId)
    .maybeSingle();

  if (selErr) throw mapDatabaseError(selErr, 'Failed to locate workspace file.');
  if (!existing) throw new AppError(404, 'not_found', 'Workspace file was not found.');
  if (existing.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to delete this file.');
  }

  if (existing.is_folder) {
    await supabase
      .from('workspace_files')
      .delete()
      .eq('project_id', projectId)
      .eq('user_id', profileId)
      .like('path', `${existing.path}/%`);
  }

  const { error: delErr } = await supabase
    .from('workspace_files')
    .delete()
    .eq('id', fileId)
    .eq('user_id', profileId);

  if (delErr) throw mapDatabaseError(delErr, 'Failed to delete workspace file.');
}

export async function installProjectDependency(
  profileId: string,
  projectId: string,
  input: {
    packageName: string;
    version: string;
    manager: PackageManagerId;
    isDev: boolean;
    installViaProvider: boolean;
  }
): Promise<{
  project: WorkspaceProjectDto;
  installResult?: DependencyInstallOutput;
}> {
  const existing = await assertProjectOwnership(profileId, projectId);
  const currentDeps = mapDependencyArray(existing.dependencies);
  const nextDeps = [
    ...currentDeps.filter((d) => !(d.name === input.packageName && d.manager === input.manager)),
    {
      name: input.packageName,
      version: input.version || 'latest',
      manager: input.manager,
      isDev: input.isDev,
    },
  ];

  let installResult: DependencyInstallOutput | undefined;
  if (input.installViaProvider) {
    installResult = await getExecutionProvider().installDependency({
      languageId: existing.language,
      runtimeVersion: existing.runtime_version,
      manager: input.manager,
      packageName: input.packageName,
      version: input.version,
    });
  }

  const supabase = getSupabaseClient();
  const { data: updated, error } = await supabase
    .from('workspace_projects')
    .update({
      dependencies: nextDeps as unknown as NonNullable<Json>,
    })
    .eq('id', projectId)
    .eq('user_id', profileId)
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to update project dependencies.');
  return {
    project: mapProjectRow(updated),
    ...(installResult ? { installResult } : {}),
  };
}

export async function removeProjectDependency(
  profileId: string,
  projectId: string,
  packageName: string
): Promise<WorkspaceProjectDto> {
  const existing = await assertProjectOwnership(profileId, projectId);
  const currentDeps = mapDependencyArray(existing.dependencies);
  const filtered = currentDeps.filter((d) => d.name !== packageName);

  const supabase = getSupabaseClient();
  const { data: updated, error } = await supabase
    .from('workspace_projects')
    .update({
      dependencies: filtered as unknown as NonNullable<Json>,
    })
    .eq('id', projectId)
    .eq('user_id', profileId)
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to remove project dependency.');
  return mapProjectRow(updated);
}

export async function executeWorkspaceProject(
  profileId: string,
  clerkUserId: string,
  projectId: string,
  input: {
    runId?: string;
    language?: string;
    runtimeVersion?: string;
    entryFile?: string;
    stdin: string;
    compilerArgs?: string[];
    filesOverride?: Array<{ path: string; isFolder: boolean; content: string }>;
  }
): Promise<WorkspaceExecutionOutput & { sessionId?: string }> {
  const detail = await getWorkspaceProjectDetail(profileId, projectId);
  const supabase = getSupabaseClient();

  const { data: projectRow, error: projErr } = await supabase
    .from('workspace_projects')
    .select('*')
    .eq('id', projectId)
    .eq('user_id', profileId)
    .single();
  if (projErr) throw mapDatabaseError(projErr, 'Failed to resolve workspace configuration.');

  const fileMap = new Map<string, { path: string; isFolder: boolean; content: string }>();
  for (const f of detail.files) {
    fileMap.set(f.path, { path: f.path, isFolder: f.isFolder, content: f.content });
  }
  for (const override of input.filesOverride ?? []) {
    fileMap.set(override.path, override);
  }

  const { envMap, secretsToRedact } = resolveExecutionEnvMap(projectRow.env_vars);
  const compilerArgsFromConfig = Array.isArray(detail.projectConfig.compilerArgs)
    ? detail.projectConfig.compilerArgs.map(String)
    : [];
  const mergedCompilerArgs = input.compilerArgs ?? compilerArgsFromConfig;

  const execOutput = await getExecutionProvider().executeWorkspace({
    profileId,
    runId: input.runId,
    languageId: input.language || detail.language,
    runtimeVersion: input.runtimeVersion || detail.runtimeVersion,
    framework: detail.framework,
    entryFile: input.entryFile || detail.entryFile,
    files: Array.from(fileMap.values()),
    stdin: input.stdin,
    envMap,
    secretsToRedact,
    compilerArgs: mergedCompilerArgs,
  });

  let sessionId: string | undefined;
  if (execOutput.executionAvailable && execOutput.executionMode === 'external-provider') {
    const entryPath = input.entryFile || detail.entryFile;
    const entryContent = fileMap.get(entryPath)?.content ?? '';
    const nowIso = new Date().toISOString();
    const { data: sessionRow } = await supabase
      .from('coding_sessions')
      .insert({
        user_id: profileId,
        clerk_user_id: clerkUserId,
        project_id: projectId,
        title: `${detail.name} (${entryPath})`,
        kind: 'Playground',
        language: execOutput.languageName,
        runtime_version: execOutput.runtimeVersion,
        framework: execOutput.framework ?? null,
        code: entryContent || `// ${entryPath}`,
        input: input.stdin ? ([input.stdin] as unknown as NonNullable<Json>) : ([] as unknown as NonNullable<Json>),
        output: execOutput.stdout || null,
        error_message: execOutput.compileOutput || execOutput.runtimeError || execOutput.stderr || null,
        exit_code: execOutput.exitCode,
        execution_status: execOutput.ok ? 'Completed' : 'Runtime Error',
        duration_ms: execOutput.durationMs,
        started_at: new Date(Date.now() - execOutput.durationMs).toISOString(),
        completed_at: nowIso,
        metadata: {
          runId: execOutput.runId,
          providerId: execOutput.providerId ?? null,
          providerStatus: execOutput.status,
          statusDescription: execOutput.statusDescription ?? null,
          languageId: execOutput.languageId,
          runtimeVersion: execOutput.runtimeVersion,
          entryFile: entryPath,
          compileOutput: execOutput.compileOutput || null,
          runtimeError: execOutput.runtimeError || null,
          executionTimeSec: execOutput.executionTimeSec ?? null,
          memoryKb: execOutput.memoryKb ?? null,
          commandSummary: execOutput.commandSummary ?? null,
        } as unknown as NonNullable<Json>,
      })
      .select('id')
      .maybeSingle();

    sessionId = sessionRow?.id;
  }

  return {
    ...execOutput,
    ...(sessionId ? { sessionId } : {}),
  };
}

export async function cancelWorkspaceExecution(
  profileId: string,
  projectId: string,
  runId: string
): Promise<{ stopped: boolean }> {
  await assertProjectOwnership(profileId, projectId);
  const stopped = await getExecutionProvider().stopExecution(profileId, runId);
  return { stopped };
}
