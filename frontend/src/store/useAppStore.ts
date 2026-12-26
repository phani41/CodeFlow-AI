import { create } from 'zustand';
import {
  DEFAULT_USER_SETTINGS,
  DEMO_USER_PROFILE,
  INITIAL_NOTIFICATIONS,
} from '../data/mockAuth';
import { INITIAL_LEARNING_TOPICS } from '../data/mockLearningPath';
import { INITIAL_MISCONCEPTIONS } from '../data/mockMisconceptions';
import { INITIAL_PREDICTION_HISTORY } from '../data/mockPredictions';
import { INITIAL_SESSION_HISTORY } from '../data/mockHistory';
import { INITIAL_TUTOR_CONVERSATIONS } from '../data/mockTutor';
import { SAMPLE_PROGRAMS } from '../data/mockPlayground';
import type {
  LearningTopic,
  MisconceptionItem,
  NotificationItem,
  PredictionRecord,
  SessionHistoryItem,
  ToastMessage,
  TutorConversation,
  TutorMessage,
  UserProfile,
  UserSettings,
} from '../types/domain';

interface AppState {
  isAuthenticated: boolean;
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  profile: UserProfile;
  settings: UserSettings;
  notifications: NotificationItem[];
  playgroundDraft: string;
  playgroundTitle: string;
  sessions: SessionHistoryItem[];
  predictions: PredictionRecord[];
  conversations: TutorConversation[];
  misconceptions: MisconceptionItem[];
  learningTopics: LearningTopic[];
  toasts: ToastMessage[];

  login: (profile?: Partial<UserProfile>) => void;
  logout: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  setPlaygroundDraft: (code: string, title?: string) => void;
  addSession: (session: SessionHistoryItem) => void;
  addPrediction: (record: PredictionRecord) => void;
  addTutorMessage: (conversationId: string, message: TutorMessage) => void;
  createConversation: (title?: string, attachedCode?: string) => string;
  updateConversationCode: (conversationId: string, code: string) => void;
  updateMisconceptionStatus: (id: string, status: MisconceptionItem['status']) => void;
  toggleExerciseCompletion: (topicId: string, exerciseId: string) => void;
  resetDemoState: () => void;
  notify: (message: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
}

const STORAGE_KEY = 'codeflow_ai_frontend_demo_v1';

function loadPersisted(): Partial<AppState> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<AppState>;
  } catch {
    return null;
  }
}

function savePersisted(state: AppState) {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        isAuthenticated: state.isAuthenticated,
        profile: state.profile,
        settings: state.settings,
        notifications: state.notifications,
        sessions: state.sessions,
        predictions: state.predictions,
        conversations: state.conversations,
        misconceptions: state.misconceptions,
        learningTopics: state.learningTopics,
      })
    );
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

const saved = typeof window !== 'undefined' ? loadPersisted() : null;

export const useAppStore = create<AppState>((set, get) => ({
  isAuthenticated: saved?.isAuthenticated ?? false,
  sidebarCollapsed: false,
  mobileNavOpen: false,
  profile: saved?.profile ?? DEMO_USER_PROFILE,
  settings: saved?.settings ?? DEFAULT_USER_SETTINGS,
  notifications: saved?.notifications ?? INITIAL_NOTIFICATIONS,
  playgroundDraft: SAMPLE_PROGRAMS[0].code,
  playgroundTitle: SAMPLE_PROGRAMS[0].title,
  sessions: saved?.sessions ?? INITIAL_SESSION_HISTORY,
  predictions: saved?.predictions ?? INITIAL_PREDICTION_HISTORY,
  conversations: saved?.conversations ?? INITIAL_TUTOR_CONVERSATIONS,
  misconceptions: saved?.misconceptions ?? INITIAL_MISCONCEPTIONS,
  learningTopics: saved?.learningTopics ?? INITIAL_LEARNING_TOPICS,
  toasts: [],

  login: (patch) => {
    set((state) => {
      const next = {
        ...state,
        isAuthenticated: true,
        profile: { ...state.profile, ...patch },
      };
      savePersisted(next);
      return next;
    });
  },

  logout: () => {
    set((state) => {
      const next = { ...state, isAuthenticated: false, mobileNavOpen: false };
      savePersisted(next);
      return next;
    });
  },

  updateProfile: (patch) => {
    set((state) => {
      const updatedName = patch.name ?? state.profile.name;
      const initials =
        patch.avatarInitials ??
        (updatedName
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() || '')
          .join('') ||
          state.profile.avatarInitials);
      const next = {
        ...state,
        profile: { ...state.profile, ...patch, avatarInitials: initials },
      };
      savePersisted(next);
      return next;
    });
  },

  updateSettings: (patch) => {
    set((state) => {
      const next = {
        ...state,
        settings: {
          ...state.settings,
          ...patch,
          notifications: {
            ...state.settings.notifications,
            ...(patch.notifications ?? {}),
          },
        },
      };
      savePersisted(next);
      return next;
    });
  },

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),

  markNotificationRead: (id) => {
    set((state) => {
      const next = {
        ...state,
        notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      };
      savePersisted(next);
      return next;
    });
  },

  markAllNotificationsRead: () => {
    set((state) => {
      const next = {
        ...state,
        notifications: state.notifications.map((n) => ({ ...n, read: true })),
      };
      savePersisted(next);
      return next;
    });
  },

  setPlaygroundDraft: (code, title) =>
    set((s) => ({
      playgroundDraft: code,
      playgroundTitle: title ?? s.playgroundTitle,
    })),

  addSession: (session) => {
    set((state) => {
      const next = { ...state, sessions: [session, ...state.sessions] };
      savePersisted(next);
      return next;
    });
  },

  addPrediction: (record) => {
    set((state) => {
      const next = { ...state, predictions: [record, ...state.predictions] };
      savePersisted(next);
      return next;
    });
  },

  addTutorMessage: (conversationId, message) => {
    set((state) => {
      const next = {
        ...state,
        conversations: state.conversations.map((conv) =>
          conv.id === conversationId
            ? {
                ...conv,
                updatedAt: message.timestamp,
                title:
                  conv.messages.length === 0 && message.role === 'student'
                    ? message.content.slice(0, 42)
                    : conv.title,
                messages: [...conv.messages, message],
              }
            : conv
        ),
      };
      savePersisted(next);
      return next;
    });
  },

  createConversation: (title = 'New tutoring thread', attachedCode = '') => {
    const id = `conv-${Date.now()}`;
    const nextConv: TutorConversation = {
      id,
      title,
      updatedAt: new Date().toISOString(),
      attachedCode,
      messages: [],
    };
    set((state) => {
      const next = { ...state, conversations: [nextConv, ...state.conversations] };
      savePersisted(next);
      return next;
    });
    return id;
  },

  updateConversationCode: (conversationId, code) => {
    set((state) => {
      const next = {
        ...state,
        conversations: state.conversations.map((c) =>
          c.id === conversationId ? { ...c, attachedCode: code } : c
        ),
      };
      savePersisted(next);
      return next;
    });
  },

  updateMisconceptionStatus: (id, status) => {
    set((state) => {
      const next = {
        ...state,
        misconceptions: state.misconceptions.map((m) => (m.id === id ? { ...m, status } : m)),
      };
      savePersisted(next);
      return next;
    });
  },

  toggleExerciseCompletion: (topicId, exerciseId) => {
    set((state) => {
      const learningTopics = state.learningTopics.map((topic) => {
        if (topic.id !== topicId) return topic;
        const exercises = topic.exercises.map((ex) =>
          ex.id === exerciseId ? { ...ex, completed: !ex.completed } : ex
        );
        const done = exercises.filter((e) => e.completed).length;
        const progress = Math.round((done / exercises.length) * 100);
        const status: LearningTopic['status'] =
          progress === 100 ? 'Completed' : progress > 0 ? 'In Progress' : 'Up Next';
        return { ...topic, exercises, progress, status };
      });
      const next = { ...state, learningTopics };
      savePersisted(next);
      return next;
    });
  },

  resetDemoState: () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    set({
      isAuthenticated: true,
      profile: DEMO_USER_PROFILE,
      settings: DEFAULT_USER_SETTINGS,
      notifications: INITIAL_NOTIFICATIONS,
      playgroundDraft: SAMPLE_PROGRAMS[0].code,
      playgroundTitle: SAMPLE_PROGRAMS[0].title,
      sessions: INITIAL_SESSION_HISTORY,
      predictions: INITIAL_PREDICTION_HISTORY,
      conversations: INITIAL_TUTOR_CONVERSATIONS,
      misconceptions: INITIAL_MISCONCEPTIONS,
      learningTopics: INITIAL_LEARNING_TOPICS,
    });
    get().notify('Demo workspace state restored to defaults.', 'info');
  },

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
