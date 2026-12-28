import { create } from 'zustand';
import { ApiError } from '../api';
import {
  assessmentApi,
  codingApi,
  learningApi,
  notificationApi,
  profileApi,
  tutorApi,
  workspaceApi,
} from '../services/apiService';
import type {
  BackendExecutionTrace,
  GeneratedTestCase,
  KnowledgeResource,
  LanguageOption,
  LearningTopic,
  MisconceptionItem,
  NotificationItem,
  PredictionRecord,
  ProgressSummary,
  RuntimeRegistryStatus,
  SavedSnippet,
  SessionHistoryItem,
  TestRunRecord,
  ToastMessage,
  TutorConversation,
  UserProfile,
  UserSettings,
  WorkspaceProject,
} from '../types/domain';

export type StoreResourceKey =
  | 'profile'
  | 'settings'
  | 'notifications'
  | 'progress'
  | 'learningTopics'
  | 'sessions'
  | 'traces'
  | 'snippets'
  | 'predictions'
  | 'misconceptions'
  | 'tests'
  | 'conversations'
  | 'resources'
  | 'workspaces';

const NEUTRAL_PROFILE: UserProfile = {
  id: '',
  name: 'Student',
  email: '',
  avatarInitials: 'CF',
  avatarUrl: null,
  bio: '',
  experience: 'Beginner',
  preferredLanguage: 'JavaScript',
  learningGoals: [],
  topicsOfInterest: [],
  onboardingComplete: false,
  joinedAt: '',
};

const NEUTRAL_SETTINGS: UserSettings = {
  editorTheme: 'dark',
  editorFontSize: 14,
  defaultReplaySpeed: 800,
  showInlineHints: true,
  notifications: {
    streakReminders: true,
    weeklyDigest: true,
    misconceptionAlerts: true,
    newExercises: false,
  },
};

function toErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

interface AppState {
  hydratedClerkId: string | null;
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  profile: UserProfile;
  settings: UserSettings;
  notifications: NotificationItem[];
  progress: ProgressSummary | null;
  learningTopics: LearningTopic[];
  sessions: SessionHistoryItem[];
  sessionsHasMore: boolean;
  sessionsNextCursor: string | null;
  traces: BackendExecutionTrace[];
  snippets: SavedSnippet[];
  predictions: PredictionRecord[];
  misconceptions: MisconceptionItem[];
  testRuns: TestRunRecord[];
  conversations: TutorConversation[];
  resources: KnowledgeResource[];
  playgroundDraft: string;
  playgroundTitle: string;
  playgroundFilename: string;
  playgroundInput: string;
  playgroundLanguage: string;
  workspaces: WorkspaceProject[];
  runtimeRegistry: RuntimeRegistryStatus | null;
  loading: Partial<Record<StoreResourceKey, boolean>>;
  errors: Partial<Record<StoreResourceKey, string | null>>;
  toasts: ToastMessage[];

  setClerkSeedIdentity: (clerkUserId: string, patch: { name?: string; email?: string; avatarUrl?: string | null }) => void;
  resetSessionData: () => void;
  hydrateCoreWorkspace: () => Promise<void>;

  saveProfile: (patch: Partial<UserProfile>) => Promise<UserProfile>;
  saveSettings: (patch: Partial<UserSettings>) => Promise<UserSettings>;
  fetchNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  fetchProgress: () => Promise<void>;
  fetchLearningTopics: () => Promise<void>;
  toggleExerciseCompletion: (exerciseId: string, completed: boolean) => Promise<void>;
  fetchResources: (params?: { category?: string; q?: string }) => Promise<void>;

  fetchSessions: (params?: {
    cursor?: string;
    append?: boolean;
    kind?: string;
    executionStatus?: string;
    q?: string;
  }) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  addExecutedSession: (session: SessionHistoryItem, trace?: BackendExecutionTrace) => void;

  fetchTraces: () => Promise<BackendExecutionTrace[]>;
  fetchSnippets: () => Promise<void>;
  fetchRuntimeRegistry: () => Promise<RuntimeRegistryStatus | null>;
  fetchWorkspaces: () => Promise<WorkspaceProject[]>;
  loadDraftSnippet: () => Promise<void>;
  saveDraftSnippet: (input?: {
    code?: string;
    title?: string;
    filename?: string;
    language?: string;
    defaultInput?: string;
  }) => Promise<void>;
  createSavedSnippet: (input: {
    title: string;
    filename: string;
    description?: string;
    visibility?: 'private' | 'unlisted' | 'public';
    language: string;
    code: string;
    defaultInput?: string;
  }) => Promise<SavedSnippet>;
  deleteSavedSnippet: (id: string) => Promise<void>;
  setPlaygroundDraft: (
    code: string,
    title?: string,
    filename?: string,
    inputText?: string,
    language?: string
  ) => void;

  fetchPredictions: () => Promise<void>;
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
  }) => Promise<PredictionRecord>;

  fetchMisconceptions: (params?: { category?: string }) => Promise<void>;
  updateMisconceptionStatus: (id: string, status: MisconceptionItem['status']) => Promise<void>;

  fetchTestRuns: () => Promise<void>;
  saveTestRun: (input: { title: string; code: string; cases: GeneratedTestCase[] }) => Promise<TestRunRecord>;
  deleteTestRun: (id: string) => Promise<void>;

  fetchConversations: () => Promise<void>;
  fetchConversationDetail: (id: string) => Promise<TutorConversation>;
  createConversation: (title?: string, attachedCode?: string) => Promise<TutorConversation>;
  updateConversationCode: (id: string, code: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;

  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
  notify: (message: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  hydratedClerkId: null,
  sidebarCollapsed: false,
  mobileNavOpen: false,
  profile: NEUTRAL_PROFILE,
  settings: NEUTRAL_SETTINGS,
  notifications: [],
  progress: null,
  learningTopics: [],
  sessions: [],
  sessionsHasMore: false,
  sessionsNextCursor: null,
  traces: [],
  snippets: [],
  predictions: [],
  misconceptions: [],
  testRuns: [],
  conversations: [],
  resources: [],
  playgroundDraft: '',
  playgroundTitle: 'Untitled',
  playgroundFilename: 'main.txt',
  playgroundInput: '',
  playgroundLanguage: 'JavaScript',
  workspaces: [],
  runtimeRegistry: null,
  loading: {},
  errors: {},
  toasts: [],

  setClerkSeedIdentity: (clerkUserId, patch) => {
    set((state) => {
      const nextName = state.profile.id ? state.profile.name : patch.name || state.profile.name;
      const initials =
        nextName
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() || '')
          .join('') || state.profile.avatarInitials;
      return {
        hydratedClerkId: clerkUserId,
        profile: {
          ...state.profile,
          name: nextName,
          email: state.profile.email || patch.email || '',
          avatarUrl: patch.avatarUrl ?? state.profile.avatarUrl,
          avatarInitials: state.profile.id ? state.profile.avatarInitials : initials,
        },
      };
    });
  },

  resetSessionData: () => {
    set({
      hydratedClerkId: null,
      profile: NEUTRAL_PROFILE,
      settings: NEUTRAL_SETTINGS,
      notifications: [],
      progress: null,
      learningTopics: [],
      sessions: [],
      sessionsHasMore: false,
      sessionsNextCursor: null,
      traces: [],
      snippets: [],
      predictions: [],
      misconceptions: [],
      testRuns: [],
      conversations: [],
      resources: [],
      workspaces: [],
      runtimeRegistry: null,
      playgroundDraft: '',
      playgroundTitle: 'Untitled',
      playgroundFilename: 'main.txt',
      playgroundInput: '',
      loading: {},
      errors: {},
    });
  },

  hydrateCoreWorkspace: async () => {
    set((state) => ({
      loading: {
        ...state.loading,
        profile: true,
        settings: true,
        notifications: true,
        progress: true,
        learningTopics: true,
      },
      errors: {
        ...state.errors,
        profile: null,
        settings: null,
        notifications: null,
        progress: null,
        learningTopics: null,
      },
    }));

    const [profileRes, settingsRes, notificationsRes, progressRes, topicsRes] = await Promise.allSettled([
      profileApi.getProfile(),
      profileApi.getSettings(),
      notificationApi.listNotifications(25),
      learningApi.getProgress(),
      learningApi.getLearningTopics(),
    ]);

    set((state) => ({
      profile: profileRes.status === 'fulfilled' ? profileRes.value : state.profile,
      settings: settingsRes.status === 'fulfilled' ? settingsRes.value : state.settings,
      notifications:
        notificationsRes.status === 'fulfilled' ? notificationsRes.value.items : state.notifications,
      progress: progressRes.status === 'fulfilled' ? progressRes.value : null,
      learningTopics:
        topicsRes.status === 'fulfilled'
          ? topicsRes.value.items
          : progressRes.status === 'fulfilled'
          ? progressRes.value.topics
          : [],
      loading: {
        ...state.loading,
        profile: false,
        settings: false,
        notifications: false,
        progress: false,
        learningTopics: false,
      },
      errors: {
        ...state.errors,
        profile:
          profileRes.status === 'rejected'
            ? toErrorMessage(profileRes.reason, 'Failed to load profile from database.')
            : null,
        settings:
          settingsRes.status === 'rejected'
            ? toErrorMessage(settingsRes.reason, 'Failed to load settings.')
            : null,
        notifications:
          notificationsRes.status === 'rejected'
            ? toErrorMessage(notificationsRes.reason, 'Failed to load notifications.')
            : null,
        progress:
          progressRes.status === 'rejected'
            ? toErrorMessage(progressRes.reason, 'Failed to load progress analytics.')
            : null,
        learningTopics:
          topicsRes.status === 'rejected'
            ? toErrorMessage(topicsRes.reason, 'Failed to load learning topics.')
            : null,
      },
    }));
  },

  saveProfile: async (patch) => {
    const updated = await profileApi.updateProfile(patch);
    set((state) => ({
      profile: updated,
      errors: { ...state.errors, profile: null },
    }));
    return updated;
  },

  saveSettings: async (patch) => {
    const updated = await profileApi.updateSettings(patch);
    set((state) => ({
      settings: updated,
      errors: { ...state.errors, settings: null },
    }));
    return updated;
  },

  fetchNotifications: async () => {
    set((state) => ({
      loading: { ...state.loading, notifications: true },
      errors: { ...state.errors, notifications: null },
    }));
    try {
      const page = await notificationApi.listNotifications(25);
      set((state) => ({
        notifications: page.items,
        loading: { ...state.loading, notifications: false },
      }));
    } catch (err) {
      set((state) => ({
        loading: { ...state.loading, notifications: false },
        errors: {
          ...state.errors,
          notifications: toErrorMessage(err, 'Failed to load notifications.'),
        },
      }));
    }
  },

  markNotificationRead: async (id) => {
    try {
      const updated = await notificationApi.markRead(id, true);
      set((state) => ({
        notifications: state.notifications.map((n) => (n.id === id ? updated : n)),
      }));
    } catch (err) {
      get().notify(toErrorMessage(err, 'Could not update notification.'), 'error');
    }
  },

  markAllNotificationsRead: async () => {
    try {
      await notificationApi.markAllRead();
      set((state) => ({
        notifications: state.notifications.map((n) => ({ ...n, read: true })),
      }));
    } catch (err) {
      get().notify(toErrorMessage(err, 'Could not mark notifications read.'), 'error');
    }
  },

  fetchProgress: async () => {
    set((state) => ({
      loading: { ...state.loading, progress: true },
      errors: { ...state.errors, progress: null },
    }));
    try {
      const summary = await learningApi.getProgress();
      set((state) => ({
        progress: summary,
        learningTopics: summary.topics,
        loading: { ...state.loading, progress: false },
      }));
    } catch (err) {
      set((state) => ({
        progress: null,
        loading: { ...state.loading, progress: false },
        errors: {
          ...state.errors,
          progress: toErrorMessage(err, 'Unable to load progress metrics.'),
        },
      }));
    }
  },

  fetchLearningTopics: async () => {
    set((state) => ({
      loading: { ...state.loading, learningTopics: true },
      errors: { ...state.errors, learningTopics: null },
    }));
    try {
      const res = await learningApi.getLearningTopics();
      set((state) => ({
        learningTopics: res.items,
        loading: { ...state.loading, learningTopics: false },
      }));
    } catch (err) {
      set((state) => ({
        learningTopics: [],
        loading: { ...state.loading, learningTopics: false },
        errors: {
          ...state.errors,
          learningTopics: toErrorMessage(err, 'Failed to load learning path topics.'),
        },
      }));
    }
  },

  toggleExerciseCompletion: async (exerciseId, completed) => {
    await learningApi.setExerciseCompletion(exerciseId, completed);
    await Promise.allSettled([get().fetchLearningTopics(), get().fetchProgress()]);
  },

  fetchResources: async (params) => {
    set((state) => ({
      loading: { ...state.loading, resources: true },
      errors: { ...state.errors, resources: null },
    }));
    try {
      const res = await learningApi.listResources(params);
      set((state) => ({
        resources: res.items,
        loading: { ...state.loading, resources: false },
      }));
    } catch (err) {
      set((state) => ({
        resources: [],
        loading: { ...state.loading, resources: false },
        errors: {
          ...state.errors,
          resources: toErrorMessage(err, 'Failed to load knowledge resources.'),
        },
      }));
    }
  },

  fetchSessions: async (params) => {
    set((state) => ({
      loading: { ...state.loading, sessions: true },
      errors: { ...state.errors, sessions: null },
    }));
    try {
      const page = await codingApi.listSessions({
        limit: 25,
        cursor: params?.cursor,
        kind: params?.kind,
        executionStatus: params?.executionStatus,
        q: params?.q,
      });
      set((state) => ({
        sessions: params?.append ? [...state.sessions, ...page.items] : page.items,
        sessionsHasMore: page.hasMore,
        sessionsNextCursor: page.nextCursor,
        loading: { ...state.loading, sessions: false },
      }));
    } catch (err) {
      set((state) => ({
        sessions: params?.append ? state.sessions : [],
        loading: { ...state.loading, sessions: false },
        errors: {
          ...state.errors,
          sessions: toErrorMessage(err, 'Failed to load coding sessions.'),
        },
      }));
    }
  },

  deleteSession: async (id) => {
    await codingApi.deleteSession(id);
    set((state) => ({
      sessions: state.sessions.filter((s) => s.id !== id),
    }));
    void get().fetchProgress();
  },

  addExecutedSession: (session, trace) => {
    set((state) => ({
      sessions: [session, ...state.sessions],
      traces: trace ? [trace, ...state.traces.filter((t) => t.id !== trace.id)] : state.traces,
    }));
    void get().fetchProgress();
  },

  fetchTraces: async () => {
    set((state) => ({
      loading: { ...state.loading, traces: true },
      errors: { ...state.errors, traces: null },
    }));
    try {
      const page = await codingApi.listTraces(25);
      set((state) => ({
        traces: page.items,
        loading: { ...state.loading, traces: false },
      }));
      return page.items;
    } catch (err) {
      set((state) => ({
        traces: [],
        loading: { ...state.loading, traces: false },
        errors: {
          ...state.errors,
          traces: toErrorMessage(err, 'Failed to load execution traces.'),
        },
      }));
      return [];
    }
  },

  fetchSnippets: async () => {
    set((state) => ({
      loading: { ...state.loading, snippets: true },
      errors: { ...state.errors, snippets: null },
    }));
    try {
      const page = await codingApi.listSnippets(50);
      set((state) => ({
        snippets: page.items,
        loading: { ...state.loading, snippets: false },
      }));
    } catch (err) {
      set((state) => ({
        snippets: [],
        loading: { ...state.loading, snippets: false },
        errors: {
          ...state.errors,
          snippets: toErrorMessage(err, 'Failed to load saved snippets.'),
        },
      }));
    }
  },

  fetchRuntimeRegistry: async () => {
    try {
      const registry = await workspaceApi.getRuntimes();
      set({ runtimeRegistry: registry });
      return registry;
    } catch {
      return null;
    }
  },

  fetchWorkspaces: async () => {
    set((state) => ({
      loading: { ...state.loading, workspaces: true },
      errors: { ...state.errors, workspaces: null },
    }));
    try {
      const res = await workspaceApi.listProjects();
      set((state) => ({
        workspaces: res.items,
        loading: { ...state.loading, workspaces: false },
      }));
      return res.items;
    } catch (err) {
      set((state) => ({
        workspaces: [],
        loading: { ...state.loading, workspaces: false },
        errors: {
          ...state.errors,
          workspaces: toErrorMessage(err, 'Failed to load workspace projects.'),
        },
      }));
      return [];
    }
  },

  loadDraftSnippet: async () => {
    try {
      const res = await codingApi.getDraftSnippet();
      if (res.draft) {
        set({
          playgroundDraft: res.draft.code,
          playgroundTitle: res.draft.title,
          playgroundFilename: res.draft.filename,
          playgroundInput: res.draft.defaultInput || '',
        });
      }
    } catch {
      // Ignore if no draft exists yet
    }
  },

  saveDraftSnippet: async (input) => {
    const state = get();
    await codingApi.saveDraftSnippet({
      title: input?.title ?? state.playgroundTitle,
      filename: input?.filename ?? state.playgroundFilename,
      language: input?.language ?? 'JavaScript',
      code: input?.code ?? state.playgroundDraft,
      defaultInput: input?.defaultInput ?? state.playgroundInput,
    });
  },

  createSavedSnippet: async (input) => {
    const created = await codingApi.createSnippet(input);
    set((state) => ({ snippets: [created, ...state.snippets] }));
    return created;
  },

  deleteSavedSnippet: async (id) => {
    await codingApi.deleteSnippet(id);
    set((state) => ({ snippets: state.snippets.filter((s) => s.id !== id) }));
  },

  setPlaygroundDraft: (code, title, filename, inputText, language) =>
    set((state) => ({
      playgroundDraft: code,
      playgroundTitle: title ?? state.playgroundTitle,
      playgroundFilename: filename ?? state.playgroundFilename,
      playgroundInput: inputText ?? state.playgroundInput,
      playgroundLanguage: language ?? state.playgroundLanguage,
    })),

  fetchPredictions: async () => {
    set((state) => ({
      loading: { ...state.loading, predictions: true },
      errors: { ...state.errors, predictions: null },
    }));
    try {
      const page = await assessmentApi.listPredictions(30);
      set((state) => ({
        predictions: page.items,
        loading: { ...state.loading, predictions: false },
      }));
    } catch (err) {
      set((state) => ({
        predictions: [],
        loading: { ...state.loading, predictions: false },
        errors: {
          ...state.errors,
          predictions: toErrorMessage(err, 'Failed to load prediction history.'),
        },
      }));
    }
  },

  submitPrediction: async (input) => {
    const record = await assessmentApi.submitPrediction(input);
    set((state) => ({ predictions: [record, ...state.predictions] }));
    void Promise.allSettled([get().fetchProgress(), get().fetchSessions()]);
    return record;
  },

  fetchMisconceptions: async (params) => {
    set((state) => ({
      loading: { ...state.loading, misconceptions: true },
      errors: { ...state.errors, misconceptions: null },
    }));
    try {
      const page = await assessmentApi.listMisconceptions({ ...params, limit: 50 });
      set((state) => ({
        misconceptions: page.items,
        loading: { ...state.loading, misconceptions: false },
      }));
    } catch (err) {
      set((state) => ({
        misconceptions: [],
        loading: { ...state.loading, misconceptions: false },
        errors: {
          ...state.errors,
          misconceptions: toErrorMessage(err, 'Failed to load misconceptions.'),
        },
      }));
    }
  },

  updateMisconceptionStatus: async (id, status) => {
    const updated = await assessmentApi.updateMisconceptionStatus(id, status);
    set((state) => ({
      misconceptions: state.misconceptions.map((m) => (m.id === id ? updated : m)),
    }));
    void get().fetchProgress();
  },

  fetchTestRuns: async () => {
    set((state) => ({
      loading: { ...state.loading, tests: true },
      errors: { ...state.errors, tests: null },
    }));
    try {
      const page = await assessmentApi.listTestRuns(20);
      set((state) => ({
        testRuns: page.items,
        loading: { ...state.loading, tests: false },
      }));
    } catch (err) {
      set((state) => ({
        testRuns: [],
        loading: { ...state.loading, tests: false },
        errors: {
          ...state.errors,
          tests: toErrorMessage(err, 'Failed to load saved test runs.'),
        },
      }));
    }
  },

  saveTestRun: async (input) => {
    const saved = await assessmentApi.saveTestRun(input);
    set((state) => ({ testRuns: [saved, ...state.testRuns] }));
    return saved;
  },

  deleteTestRun: async (id) => {
    await assessmentApi.deleteTestRun(id);
    set((state) => ({ testRuns: state.testRuns.filter((r) => r.id !== id) }));
  },

  fetchConversations: async () => {
    set((state) => ({
      loading: { ...state.loading, conversations: true },
      errors: { ...state.errors, conversations: null },
    }));
    try {
      const page = await tutorApi.listConversations(25);
      set((state) => ({
        conversations: page.items,
        loading: { ...state.loading, conversations: false },
      }));
    } catch (err) {
      set((state) => ({
        conversations: [],
        loading: { ...state.loading, conversations: false },
        errors: {
          ...state.errors,
          conversations: toErrorMessage(err, 'Failed to load tutor conversations.'),
        },
      }));
    }
  },

  fetchConversationDetail: async (id) => {
    const full = await tutorApi.getConversation(id);
    set((state) => ({
      conversations: state.conversations.some((c) => c.id === id)
        ? state.conversations.map((c) => (c.id === id ? full : c))
        : [full, ...state.conversations],
    }));
    return full;
  },

  createConversation: async (title = 'New tutoring thread', attachedCode = '') => {
    const created = await tutorApi.createConversation({ title, attachedCode });
    const withMessages = { ...created, messages: created.messages ?? [] };
    set((state) => ({ conversations: [withMessages, ...state.conversations] }));
    return withMessages;
  },

  updateConversationCode: async (id, code) => {
    const updated = await tutorApi.updateConversation(id, { attachedCode: code });
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === id ? { ...c, attachedCode: updated.attachedCode, updatedAt: updated.updatedAt } : c
      ),
    }));
  },

  deleteConversation: async (id) => {
    await tutorApi.deleteConversation(id);
    set((state) => ({ conversations: state.conversations.filter((c) => c.id !== id) }));
  },

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),

  notify: (message, variant = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((state) => ({ toasts: [...state.toasts, { id, message, variant }] }));
    window.setTimeout(() => {
      get().dismissToast(id);
    }, 3400);
  },

  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },
}));
