import type { NotificationItem, UserProfile, UserSettings } from '../types/domain';

export const DEMO_USER_PROFILE: UserProfile = {
  id: 'stu-arjun-01',
  name: 'Arjun Verma',
  email: 'arjun.verma@university.edu',
  avatarInitials: 'AV',
  bio: 'B.Tech CSE undergraduate strengthening core JavaScript execution tracing, recursion, and boundary-case reasoning.',
  experience: 'Intermediate',
  preferredLanguage: 'JavaScript',
  learningGoals: [
    'Trace loops and conditions accurately',
    'Reduce off-by-one boundary errors',
    'Prepare for technical interviews',
  ],
  topicsOfInterest: ['Loops', 'Functions', 'Arrays', 'Recursion', 'Debugging'],
  onboardingComplete: true,
  joinedAt: '2026-10-14T09:30:00.000Z',
};

export const DEFAULT_USER_SETTINGS: UserSettings = {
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

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Loop boundary insight detected',
    description: '2 recent prediction attempts missed inclusive <= end checks.',
    time: '18m ago',
    read: false,
    link: '/misconceptions',
    kind: 'insight',
  },
  {
    id: 'notif-2',
    title: '7-day learning streak reached',
    description: 'You predicted and verified outputs every day this week.',
    time: '3h ago',
    read: false,
    link: '/analytics',
    kind: 'achievement',
  },
  {
    id: 'notif-3',
    title: 'Next recommended topic ready',
    description: 'Continue Functions & Call Frames (68% completed).',
    time: 'Yesterday',
    read: true,
    link: '/learning-path',
    kind: 'reminder',
  },
];

export const ONBOARDING_GOALS = [
  'Trace loops and conditions accurately',
  'Reduce off-by-one boundary errors',
  'Build confidence with recursion & call stacks',
  'Prepare for technical interviews',
  'Master JavaScript fundamentals',
];

export const ONBOARDING_TOPICS = [
  'Variables & Data Types',
  'Operators',
  'Conditional Statements',
  'Loops',
  'Functions',
  'Arrays',
  'Objects',
  'Recursion',
  'Debugging',
];
