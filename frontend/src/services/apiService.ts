import { apiRequest } from '../api';
import type {
  AiTaskResponse,
  BackendExecutionTrace,
  CursorPage,
  DependencyEntry,
  DependencyInstallResult,
  ExecuteCodeResponse,
  GeneratedTestCase,
  KnowledgeResource,
  LanguageOption,
  LearningTopic,
  MisconceptionItem,
  NotificationItem,
  PackageManagerId,
  PredictionRecord,
  ProgressSummary,
  RuntimeRegistryStatus,
  SavedSnippet,
  SessionHistoryItem,
  TestRunRecord,
  TutorConversation,
  TutorMessage,
  UserProfile,
  UserSettings,
  WorkspaceExecutionResult,
  WorkspaceFile,
  WorkspaceProject,
  WorkspaceProjectDetail,
} from '../types/domain';

function jsonRequest<T>(path: string, method: 'POST' | 'PUT' | 'PATCH', data: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method,
    body: JSON.stringify(data),
  });
}

export const profileApi = {
  getProfile: () => apiRequest<UserProfile>('/api/profile'),
  updateProfile: (patch: Partial<UserProfile>) =>
    jsonRequest<UserProfile>('/api/profile', 'PATCH', patch),
  getSettings: () => apiRequest<UserSettings>('/api/settings'),
  updateSettings: (patch: Partial<UserSettings>) =>
    jsonRequest<UserSettings>('/api/settings', 'PATCH', patch),
};

export const learningApi = {
  getProgress: () => apiRequest<ProgressSummary>('/api/progress'),
  getLearningTopics: () => apiRequest<{ items: LearningTopic[] }>('/api/learning-topics'),
  setExerciseCompletion: (exerciseId: string, completed: boolean) =>
    jsonRequest<{ id: string; exerciseId: string; completed: boolean }>(
      `/api/learning-topics/exercises/${encodeURIComponent(exerciseId)}/progress`,
      'PATCH',
      { completed }
    ),
  listResources: (params?: { category?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'All') qs.set('category', params.category);
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ items: KnowledgeResource[] }>(`/api/resources${suffix}`);
  },
};

export const codingApi = {
  listSessions: (params?: {
    limit?: number;
    cursor?: string;
    kind?: string;
    executionStatus?: string;
    q?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.cursor) qs.set('cursor', params.cursor);
    if (params?.kind && params.kind !== 'All') qs.set('kind', params.kind);
    if (params?.executionStatus && params.executionStatus !== 'All') {
      qs.set('executionStatus', params.executionStatus);
    }
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<CursorPage<SessionHistoryItem>>(`/api/sessions${suffix}`);
  },
  deleteSession: (id: string) =>
    apiRequest<void>(`/api/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  executeCode: (input: {
    code: string;
    input?: unknown[];
    stdin?: string;
    includeTrace?: boolean;
    title?: string;
    kind?: SessionHistoryItem['kind'];
    language?: LanguageOption;
  }) =>
    jsonRequest<ExecuteCodeResponse>('/api/execute', 'POST', {
      code: input.code,
      input: input.input ?? [],
      ...(input.stdin !== undefined ? { stdin: input.stdin } : {}),
      ...(input.includeTrace !== undefined ? { includeTrace: input.includeTrace } : {}),
      title: input.title ?? 'Playground run',
      kind: input.kind ?? 'Playground',
      language: input.language ?? 'JavaScript',
    }),
  instrumentCode: (code: string) =>
    jsonRequest<{ instrumentedCode: string; concepts: string[] }>(
      '/api/execute/instrument',
      'POST',
      { code }
    ),
  createSession: (input: {
    title: string;
    kind: SessionHistoryItem['kind'];
    language: string;
    code: string;
    input?: unknown[];
    output?: string | null;
    errorMessage?: string | null;
    executionStatus: SessionHistoryItem['executionStatus'];
    predictionResult?: SessionHistoryItem['predictionResult'];
    durationMs?: number | null;
    metadata?: Record<string, unknown>;
    steps?: Record<string, unknown>[];
    truncated?: boolean;
  }) =>
    jsonRequest<{ session: SessionHistoryItem; trace?: BackendExecutionTrace }>(
      '/api/sessions',
      'POST',
      {
        title: input.title,
        kind: input.kind,
        language: input.language,
        code: input.code,
        input: input.input ?? [],
        output: input.output ?? null,
        errorMessage: input.errorMessage ?? null,
        executionStatus: input.executionStatus,
        predictionResult: input.predictionResult ?? null,
        durationMs: input.durationMs ?? null,
        metadata: input.metadata ?? {},
        ...(input.steps !== undefined ? { steps: input.steps } : {}),
        ...(input.truncated !== undefined ? { truncated: input.truncated } : {}),
      }
    ),
  listTraces: (limit = 25) => apiRequest<CursorPage<BackendExecutionTrace>>(`/api/traces?limit=${limit}`),
  getTraceById: (id: string) =>
    apiRequest<BackendExecutionTrace>(`/api/traces/${encodeURIComponent(id)}`),
  listSnippets: (limit = 25) => apiRequest<CursorPage<SavedSnippet>>(`/api/snippets?limit=${limit}`),
  getDraftSnippet: () => apiRequest<{ draft: SavedSnippet | null }>('/api/snippets/draft'),
  saveDraftSnippet: (input: {
    title?: string;
    filename?: string;
    language?: string;
    code: string;
    defaultInput?: string;
  }) => jsonRequest<SavedSnippet>('/api/snippets/draft', 'PUT', input),
  createSnippet: (input: {
    title: string;
    filename: string;
    description?: string;
    visibility?: 'private' | 'unlisted' | 'public';
    language: string;
    code: string;
    defaultInput?: string;
  }) => jsonRequest<SavedSnippet>('/api/snippets', 'POST', input),
  deleteSnippet: (id: string) =>
    apiRequest<void>(`/api/snippets/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export const workspaceApi = {
  getRuntimes: () => apiRequest<RuntimeRegistryStatus>('/api/runtimes'),
  listProjects: () => apiRequest<{ items: WorkspaceProject[] }>('/api/workspaces'),
  createProject: (input: {
    name: string;
    description?: string;
    language: string;
    runtimeVersion?: string;
    framework?: string | null;
    entryFile?: string;
    dependencies?: DependencyEntry[];
    envVars?: Array<{ key: string; value?: string; isSecret: boolean }>;
    projectConfig?: Record<string, unknown>;
    initialFiles?: Array<{ path: string; isFolder: boolean; language?: string | null; content: string }>;
  }) => jsonRequest<WorkspaceProjectDetail>('/api/workspaces', 'POST', input),
  getProjectDetail: (id: string) =>
    apiRequest<WorkspaceProjectDetail>(`/api/workspaces/${encodeURIComponent(id)}`),
  updateProject: (
    id: string,
    patch: {
      name?: string;
      description?: string;
      language?: string;
      runtimeVersion?: string;
      framework?: string | null;
      entryFile?: string;
      dependencies?: DependencyEntry[];
      envVars?: Array<{ key: string; value?: string; isSecret: boolean }>;
      projectConfig?: Record<string, unknown>;
    }
  ) => jsonRequest<WorkspaceProject>(`/api/workspaces/${encodeURIComponent(id)}`, 'PATCH', patch),
  deleteProject: (id: string) =>
    apiRequest<void>(`/api/workspaces/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createFile: (
    projectId: string,
    input: { path: string; isFolder: boolean; language?: string | null; content?: string }
  ) =>
    jsonRequest<WorkspaceFile>(
      `/api/workspaces/${encodeURIComponent(projectId)}/files`,
      'POST',
      input
    ),
  uploadFiles: (
    projectId: string,
    files: Array<{ path: string; content: string; language?: string | null }>
  ) =>
    jsonRequest<{ items: WorkspaceFile[] }>(
      `/api/workspaces/${encodeURIComponent(projectId)}/files/upload`,
      'POST',
      { files }
    ),
  updateFile: (
    projectId: string,
    fileId: string,
    patch: { path?: string; language?: string | null; content?: string }
  ) =>
    jsonRequest<WorkspaceFile>(
      `/api/workspaces/${encodeURIComponent(projectId)}/files/${encodeURIComponent(fileId)}`,
      'PATCH',
      patch
    ),
  deleteFile: (projectId: string, fileId: string) =>
    apiRequest<void>(
      `/api/workspaces/${encodeURIComponent(projectId)}/files/${encodeURIComponent(fileId)}`,
      { method: 'DELETE' }
    ),
  addDependency: (
    projectId: string,
    input: {
      packageName: string;
      version?: string;
      manager: PackageManagerId;
      isDev?: boolean;
      installViaProvider?: boolean;
    }
  ) =>
    jsonRequest<{ project: WorkspaceProject; installResult?: DependencyInstallResult }>(
      `/api/workspaces/${encodeURIComponent(projectId)}/dependencies`,
      'POST',
      input
    ),
  removeDependency: (projectId: string, packageName: string) =>
    apiRequest<{ project: WorkspaceProject }>(
      `/api/workspaces/${encodeURIComponent(projectId)}/dependencies/${encodeURIComponent(packageName)}`,
      { method: 'DELETE' }
    ),
  executeWorkspace: (
    projectId: string,
    input: {
      runId?: string;
      language?: string;
      runtimeVersion?: string;
      entryFile?: string;
      stdin?: string;
      compilerArgs?: string[];
      filesOverride?: Array<{ path: string; isFolder: boolean; content: string }>;
    }
  ) =>
    jsonRequest<WorkspaceExecutionResult>(
      `/api/workspaces/${encodeURIComponent(projectId)}/execute`,
      'POST',
      input
    ),
  stopWorkspace: (projectId: string, runId: string) =>
    jsonRequest<{ stopped: boolean }>(
      `/api/workspaces/${encodeURIComponent(projectId)}/stop`,
      'POST',
      { runId }
    ),
};

export const assessmentApi = {
  listPredictions: (limit = 25) =>
    apiRequest<CursorPage<PredictionRecord>>(`/api/predictions?limit=${limit}`),
  submitPrediction: (input: {
    challengeSlug: string;
    title: string;
    code: string;
    userPrediction: string;
    actualOutput?: string;
    correct?: boolean;
    concept?: string;
    language?: LanguageOption;
    steps?: Array<Record<string, unknown>>;
    truncated?: boolean;
    errorMessage?: string | null;
  }) =>
    jsonRequest<PredictionRecord>('/api/predictions', 'POST', {
      challengeSlug: input.challengeSlug,
      title: input.title,
      code: input.code,
      userPrediction: input.userPrediction,
      ...(input.actualOutput !== undefined ? { actualOutput: input.actualOutput } : {}),
      ...(input.correct !== undefined ? { correct: input.correct } : {}),
      concept: input.concept,
      language: input.language ?? 'JavaScript',
      ...(input.steps !== undefined ? { steps: input.steps } : {}),
      ...(input.truncated !== undefined ? { truncated: input.truncated } : {}),
      ...(input.errorMessage !== undefined ? { errorMessage: input.errorMessage } : {}),
    }),
  listMisconceptions: (params?: { category?: string; status?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.status) qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<CursorPage<MisconceptionItem>>(`/api/misconceptions${suffix}`);
  },
  updateMisconceptionStatus: (id: string, status: MisconceptionItem['status']) =>
    jsonRequest<MisconceptionItem>(
      `/api/misconceptions/${encodeURIComponent(id)}`,
      'PATCH',
      { status }
    ),
  listTestRuns: (limit = 20) => apiRequest<CursorPage<TestRunRecord>>(`/api/tests?limit=${limit}`),
  saveTestRun: (input: { title: string; code: string; cases: GeneratedTestCase[] }) =>
    jsonRequest<TestRunRecord>('/api/tests', 'POST', input),
  deleteTestRun: (id: string) =>
    apiRequest<void>(`/api/tests/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export const tutorApi = {
  listConversations: (limit = 25) =>
    apiRequest<CursorPage<TutorConversation>>(`/api/conversations?limit=${limit}`),
  createConversation: (input: { title?: string; attachedCode?: string }) =>
    jsonRequest<TutorConversation>('/api/conversations', 'POST', input),
  getConversation: (id: string) =>
    apiRequest<TutorConversation>(`/api/conversations/${encodeURIComponent(id)}`),
  updateConversation: (id: string, patch: { title?: string; attachedCode?: string }) =>
    jsonRequest<TutorConversation>(`/api/conversations/${encodeURIComponent(id)}`, 'PATCH', patch),
  deleteConversation: (id: string) =>
    apiRequest<void>(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addMessage: (
    conversationId: string,
    input: { role: 'student' | 'assistant'; content: string; codeSnippet?: string }
  ) =>
    jsonRequest<TutorMessage>(
      `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
      'POST',
      input
    ),
  invokeAi: (
    task:
      | 'tutor'
      | 'explain'
      | 'explain-code'
      | 'explain-selection'
      | 'code-analysis'
      | 'concepts'
      | 'find-bugs'
      | 'debug'
      | 'optimize'
      | 'suggest-improvements'
      | 'error-explain'
      | 'performance'
      | 'trace-explanation'
      | 'misconceptions'
      | 'generate-code'
      | 'tests'
      | 'compare'
      | 'bug-replay'
      | 'recommendations',
    payload: Record<string, unknown>
  ) => jsonRequest<AiTaskResponse>(`/api/ai/${task}`, 'POST', payload),
};

export const notificationApi = {
  listNotifications: (limit = 25) =>
    apiRequest<CursorPage<NotificationItem>>(`/api/notifications?limit=${limit}`),
  markRead: (id: string, read = true) =>
    jsonRequest<NotificationItem>(
      `/api/notifications/${encodeURIComponent(id)}`,
      'PATCH',
      { read }
    ),
  markAllRead: () =>
    apiRequest<{ updatedCount: number }>('/api/notifications/read-all', { method: 'POST' }),
};
