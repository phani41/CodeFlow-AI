import { apiRequest } from '../api';
import type {
  AiTaskResponse,
  BackendExecutionTrace,
  CursorPage,
  ExecuteCodeResponse,
  GeneratedTestCase,
  KnowledgeResource,
  LanguageOption,
  LearningTopic,
  MisconceptionItem,
  NotificationItem,
  PredictionRecord,
  ProgressSummary,
  SavedSnippet,
  SessionHistoryItem,
  TestRunRecord,
  TutorConversation,
  TutorMessage,
  UserProfile,
  UserSettings,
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
    title?: string;
    kind?: SessionHistoryItem['kind'];
    language?: LanguageOption;
  }) =>
    jsonRequest<ExecuteCodeResponse>('/api/execute', 'POST', {
      code: input.code,
      input: input.input ?? [],
      title: input.title ?? 'Playground run',
      kind: input.kind ?? 'Playground',
      language: input.language ?? 'JavaScript',
    }),
  listTraces: (limit = 25) => apiRequest<CursorPage<BackendExecutionTrace>>(`/api/traces?limit=${limit}`),
  getTraceById: (id: string) =>
    apiRequest<BackendExecutionTrace>(`/api/traces/${encodeURIComponent(id)}`),
  listSnippets: (limit = 25) => apiRequest<CursorPage<SavedSnippet>>(`/api/snippets?limit=${limit}`),
  getDraftSnippet: () => apiRequest<{ draft: SavedSnippet | null }>('/api/snippets/draft'),
  saveDraftSnippet: (input: {
    title?: string;
    filename?: string;
    language?: LanguageOption;
    code: string;
    defaultInput?: string;
  }) => jsonRequest<SavedSnippet>('/api/snippets/draft', 'PUT', input),
  createSnippet: (input: {
    title: string;
    filename: string;
    language: LanguageOption;
    code: string;
    defaultInput?: string;
  }) => jsonRequest<SavedSnippet>('/api/snippets', 'POST', input),
  deleteSnippet: (id: string) =>
    apiRequest<void>(`/api/snippets/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export const assessmentApi = {
  listPredictions: (limit = 25) =>
    apiRequest<CursorPage<PredictionRecord>>(`/api/predictions?limit=${limit}`),
  submitPrediction: (input: {
    challengeSlug: string;
    title: string;
    code: string;
    userPrediction: string;
    concept?: string;
    language?: LanguageOption;
  }) =>
    jsonRequest<PredictionRecord>('/api/predictions', 'POST', {
      challengeSlug: input.challengeSlug,
      title: input.title,
      code: input.code,
      userPrediction: input.userPrediction,
      concept: input.concept,
      language: input.language ?? 'JavaScript',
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
      | 'code-analysis'
      | 'trace-explanation'
      | 'misconceptions'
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
