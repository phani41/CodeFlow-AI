export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type LanguageOption =
  | 'JavaScript'
  | 'TypeScript'
  | 'Python'
  | 'Java'
  | 'C'
  | 'C++'
  | 'Go'
  | 'HTML'
  | 'CSS'
  | 'SQL'
  | string;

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
  uiTheme?: 'light' | 'dark';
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
  time?: string;
  read: boolean;
  link: string;
  kind: 'insight' | 'achievement' | 'reminder';
  createdAt?: string;
}

export type PackageManagerId =
  | 'npm'
  | 'pnpm'
  | 'yarn'
  | 'pip'
  | 'poetry'
  | 'maven'
  | 'gradle'
  | 'composer'
  | 'cargo'
  | 'go';

export type LanguageExecutionMode =
  | 'browser-preview'
  | 'external-provider'
  | 'editor-only';

export interface LanguageRuntimeConfig {
  id: string;
  displayName: string;
  monacoLanguage: string;
  fileExtensions: string[];
  defaultEntryFile: string;
  supportedVersions: string[];
  defaultVersion: string;
  executionMode: LanguageExecutionMode;
  compiled: boolean;
  compileCommand?: string;
  executeCommand: string;
  entryPointRule: string;
  packageManagers: PackageManagerId[];
  dependencyManifestFile?: string;
  stdinSupported: boolean;
  timeoutMs: number;
  memoryMb: number;
  cpus: string;
  pidsLimit: number;
  supportsAstTrace: boolean;
  available?: boolean;
  unavailableReason?: string | null;
  notes?: string;
}

export interface FrameworkConfig {
  id: string;
  name: string;
  languageId: string;
  packageManager?: PackageManagerId;
  configFile: string;
  buildCommand: string;
  devCommand: string;
  previewPort: number;
  executionMode: 'browser-preview' | 'external-server';
  runtimeRequirement: string;
}

export interface RuntimeRegistryStatus {
  externalProviderConfigured: boolean;
  externalProviderAvailable: boolean;
  providerId: string;
  providerName: string;
  providerReason: string | null;
  browserLanguages: string[];
  supportedExternalLanguages: string[];
  languages: LanguageRuntimeConfig[];
  frameworks: FrameworkConfig[];
}

export interface DependencyEntry {
  name: string;
  version: string;
  manager: PackageManagerId;
  isDev: boolean;
}

export interface PublicEnvVar {
  key: string;
  isSecret: boolean;
  hasValue: boolean;
  value: string;
}

export interface WorkspaceFile {
  id: string;
  projectId: string;
  path: string;
  isFolder: boolean;
  language: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceProject {
  id: string;
  name: string;
  description: string;
  language: string;
  runtimeVersion: string;
  framework: string | null;
  entryFile: string;
  dependencies: DependencyEntry[];
  envVars: PublicEnvVar[];
  projectConfig: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceProjectDetail extends WorkspaceProject {
  files: WorkspaceFile[];
}

export interface WorkspaceExecutionResult {
  ok: boolean;
  runId: string;
  executionAvailable: boolean;
  executionMode: LanguageExecutionMode;
  status:
    | 'completed'
    | 'compile_error'
    | 'runtime_error'
    | 'timed_out'
    | 'stopped'
    | 'unavailable'
    | 'preview_ready'
    | 'editor_only';
  statusDescription?: string;
  unavailableReason?: string;
  providerId?: string;
  languageId: string;
  languageName: string;
  runtimeVersion: string;
  framework?: string | null;
  stdout: string;
  stderr: string;
  compileOutput?: string;
  runtimeError?: string;
  exitCode: number | null;
  durationMs: number;
  executionTimeSec?: number | null;
  memoryKb?: number | null;
  commandSummary?: string;
  sessionId?: string;
}

export interface DependencyInstallResult {
  ok: boolean;
  available: boolean;
  manager: PackageManagerId;
  packageName: string;
  version?: string;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  unavailableReason?: string;
}

export interface SavedSnippet {
  id: string;
  title: string;
  filename: string;
  description?: string;
  visibility?: 'private' | 'unlisted' | 'public';
  language: string;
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
  language: string;
  code: string;
  steps: TraceEventDto[];
  truncated: boolean;
  createdAt: string;
}

export interface ExecuteCodeResponse {
  ok: boolean;
  status?: WorkspaceExecutionResult['status'];
  output: string;
  error?: string;
  compileOutput?: string;
  runtimeError?: string;
  executionTimeSec?: number | null;
  memoryKb?: number | null;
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
  aiModel?: string | null;
  status?: 'active' | 'archived';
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
  category?: 'Fundamentals' | 'Control Flow' | 'Functions' | 'Data Structures' | 'Debugging';
  language?: string;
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
  language: string;
  createdAt: string;
  updatedAt?: string;
  predictionResult?: 'Correct' | 'Incorrect' | 'Not Predicted' | null;
  executionStatus: 'Completed' | 'Runtime Error' | 'Simulated';
  projectId?: string | null;
  runtimeVersion?: string | null;
  framework?: string | null;
  exitCode?: number | null;
  startedAt?: string;
  completedAt?: string | null;
  durationMs?: number | null;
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
  language?: string;
  explanation?: string;
  generated_code?: string;
  code?: string;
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
