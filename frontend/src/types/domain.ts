export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type LanguageOption = 'JavaScript' | 'Python' | 'TypeScript';

export interface UserProfile {
  id: string;
  clerkUserId?: string;
  name: string;
  email: string;
  avatarInitials: string;
  avatarUrl?: string | null;
  bio: string;
  experience: ExperienceLevel;
  preferredLanguage: LanguageOption;
  learningGoals: string[];
  topicsOfInterest: string[];
  onboardingComplete: boolean;
  joinedAt: string;
}

export interface UserSettings {
  editorTheme: 'dark' | 'midnight' | 'light';
  editorFontSize: number;
  defaultReplaySpeed: number;
  showInlineHints: boolean;
  notifications: {
    streakReminders: boolean;
    weeklyDigest: boolean;
    misconceptionAlerts: boolean;
    newExercises: boolean;
  };
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  read: boolean;
  link: string;
  kind: 'insight' | 'achievement' | 'reminder';
  createdAt?: string;
}

export interface StarterProgram {
  id: string;
  filename: string;
  title: string;
  category: 'Variables' | 'Loops' | 'Conditions' | 'Functions' | 'Arrays';
  description: string;
  code: string;
  defaultInput: string;
  concepts: string[];
}

export interface SavedSnippet {
  id: string;
  title: string;
  filename: string;
  language: LanguageOption;
  code: string;
  defaultInput: string;
  isDraft: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TraceEventDto {
  step: number;
  kind: string;
  line?: number;
  name?: string;
  value?: unknown;
  iteration?: number;
  variables?: Record<string, unknown>;
  callStack?: string[];
}

export interface BackendExecutionTrace {
  id: string;
  sessionId: string | null;
  title: string;
  language: LanguageOption;
  code: string;
  steps: TraceEventDto[];
  truncated: boolean;
  createdAt: string;
}

export interface ExecuteCodeResponse {
  ok: boolean;
  output: string;
  error?: string;
  trace: TraceEventDto[];
  truncated: boolean;
  sessionId: string;
  traceId: string;
}

export type TraceEventKind =
  | 'line'
  | 'variable'
  | 'condition'
  | 'loop'
  | 'function_enter'
  | 'function_exit'
  | 'output'
  | 'error';

export interface TraceVariableValue {
  name: string;
  value: string;
  type: string;
  changed?: boolean;
  previousValue?: string;
}

export interface TraceStep {
  step: number;
  line: number;
  prevLine?: number;
  nextLine?: number;
  kind: TraceEventKind;
  label: string;
  explanation: string;
  conditionResult?: boolean;
  loopIteration?: number;
  variables: TraceVariableValue[];
  callStack: string[];
  stdoutSoFar: string;
}

export interface ExecutionTraceDataset {
  id: string;
  title: string;
  language: LanguageOption;
  code: string;
  createdAt?: string;
  truncated?: boolean;
  steps: TraceStep[];
}

export interface PredictionPrompt {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate';
  concept: string;
  code: string;
}

export interface PredictionRecord {
  id: string;
  challengeId: string;
  sessionId?: string | null;
  traceId?: string | null;
  title: string;
  code: string;
  userPrediction: string;
  actualOutput: string;
  correct: boolean;
  concept: string;
  createdAt: string;
  explanation: string;
  concepts?: string[];
  trace?: TraceEventDto[];
}

export interface TutorMessage {
  id: string;
  role: 'student' | 'assistant';
  content: string;
  codeSnippet?: string;
  timestamp?: string;
  createdAt?: string;
  sources?: Array<string | { source?: string; topic?: string }>;
}

export interface TutorConversation {
  id: string;
  title: string;
  updatedAt: string;
  attachedCode: string;
  messages: TutorMessage[];
}

export type MisconceptionCategory = 'loops' | 'variables' | 'conditions' | 'functions' | 'arrays';

export interface MisconceptionItem {
  id: string;
  slug?: string;
  title: string;
  category: MisconceptionCategory;
  description: string;
  severity: 'High' | 'Moderate' | 'Low';
  frequency: number;
  status: 'Needs Review' | 'Improving' | 'Resolved';
  evidence: {
    attemptTitle?: string;
    codeSnippet?: string;
    studentExpectation?: string;
    actualBehavior?: string;
  }[];
  recommendedExercises: {
    id: string;
    title: string;
    topicId?: string;
  }[];
  createdAt?: string;
  updatedAt?: string;
}

export interface WhatIfTemplate {
  id: string;
  title: string;
  description: string;
  originalCode: string;
  modifiedCode: string;
}

export interface BugReplayTemplate {
  id: string;
  title: string;
  bugType: string;
  incorrectCode: string;
  correctedCode: string;
}

export type TestCaseCategory = 'normal' | 'boundary' | 'edge' | 'invalid';

export interface GeneratedTestCase {
  id: string;
  category: TestCaseCategory;
  label: string;
  input: string;
  expectedOutput: string;
  actualOutput?: string;
  status: 'pending' | 'pass' | 'fail';
  rationale: string;
  expectedVerified?: boolean;
}

export interface TestSuiteTemplate {
  id: string;
  title: string;
  code: string;
}

export interface TestRunRecord {
  id: string;
  title: string;
  code: string;
  cases: GeneratedTestCase[];
  passedCount: number;
  failedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface LearningExercise {
  id: string;
  title: string;
  estimatedMinutes: number;
  completed: boolean;
  sampleId?: string;
}

export interface LearningTopic {
  id: string;
  slug?: string;
  title: string;
  description: string;
  difficulty: ExperienceLevel;
  progress: number;
  status: 'Completed' | 'In Progress' | 'Up Next';
  recommendedNext?: boolean;
  exercises: LearningExercise[];
}

export interface KnowledgeResource {
  id: string;
  slug?: string;
  topic?: string;
  title: string;
  category: 'Fundamentals' | 'Control Flow' | 'Functions' | 'Data Structures' | 'Debugging';
  summary: string;
  explanation: string;
  example: string;
  commonMistake: string;
  relatedIds: string[];
}

export interface SessionHistoryItem {
  id: string;
  title: string;
  kind: 'Playground' | 'Prediction' | 'Bug Replay' | 'Simulator' | 'Visualizer';
  language: LanguageOption;
  createdAt: string;
  updatedAt?: string;
  predictionResult?: 'Correct' | 'Incorrect' | 'Not Predicted' | null;
  executionStatus: 'Completed' | 'Runtime Error' | 'Simulated';
  traceId?: string;
  metadata?: Record<string, unknown>;
  code: string;
  input?: unknown[];
  output: string | null;
  errorMessage?: string | null;
}

export interface WeeklyActivityPoint {
  day: string;
  date?: string;
  sessions: number;
  predictions: number;
}

export interface MonthlyActivityPoint {
  period: string;
  sessions: number;
  predictions: number;
}

export interface AccuracyTrendPoint {
  period: string;
  accuracy: number;
  count: number;
}

export interface TopicMasteryPoint {
  topic: string;
  mastery: number;
  completed: number;
}

export interface MistakeTrendPoint {
  week: string;
  incorrectPredictions: number;
  activeSignals: number;
}

export interface ConceptStrengthItem {
  concept: string;
  accuracy: number;
  attempts: number;
}

export interface ConceptImprovementItem {
  concept: string;
  accuracy: number;
  reason: string;
}

export interface ProgressSummary {
  totalSessions: number;
  completedExercises: number;
  totalPredictions: number;
  correctPredictions: number;
  predictionAccuracy: number;
  activeMisconceptions: number;
  totalAiInteractions: number;
  streakDays: number;
  weeklyActivity: WeeklyActivityPoint[];
  monthlyActivity: MonthlyActivityPoint[];
  accuracyTrend: AccuracyTrendPoint[];
  topicMastery: TopicMasteryPoint[];
  mistakeTrend: MistakeTrendPoint[];
  strongConcepts: ConceptStrengthItem[];
  improvementConcepts: ConceptImprovementItem[];
  topics: LearningTopic[];
}

export interface AiTaskResponse {
  mode?: 'llm' | 'local_retrieval' | string;
  explanation?: string;
  confidence?: number;
  evidence?: string[];
  sources?: Array<string | { source?: string; topic?: string }>;
  suggestions?: string[];
  concepts?: string[];
  tests?: Array<{
    category?: string;
    label?: string;
    input?: unknown;
    expected?: unknown;
    rationale?: string;
    expectedVerified?: boolean;
  }>;
  agents_invoked?: string[];
  retrieval_used?: boolean;
  errors?: string[];
}

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface ToastMessage {
  id: string;
  message: string;
  variant: 'success' | 'info' | 'error';
}
