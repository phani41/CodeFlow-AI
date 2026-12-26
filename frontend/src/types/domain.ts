export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type LanguageOption = 'JavaScript' | 'Python' | 'TypeScript';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarInitials: string;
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
}

export interface SampleProgram {
  id: string;
  filename: string;
  title: string;
  category: 'Variables' | 'Loops' | 'Conditions' | 'Functions' | 'Arrays';
  description: string;
  code: string;
  defaultInput: string;
  simulatedOutput: string;
  simulatedError?: string;
  traceId: string;
  concepts: string[];
  insights: string[];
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
  steps: TraceStep[];
}

export interface PredictionChallenge {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate';
  concept: string;
  code: string;
  expectedOutput: string;
  explanation: string;
  traceId: string;
}

export interface PredictionRecord {
  id: string;
  challengeId: string;
  title: string;
  code: string;
  userPrediction: string;
  actualOutput: string;
  correct: boolean;
  concept: string;
  createdAt: string;
  explanation: string;
}

export interface TutorMessage {
  id: string;
  role: 'student' | 'assistant';
  content: string;
  codeSnippet?: string;
  timestamp: string;
  sources?: string[];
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
  title: string;
  category: MisconceptionCategory;
  description: string;
  severity: 'High' | 'Moderate' | 'Low';
  frequency: number;
  status: 'Needs Review' | 'Improving' | 'Resolved';
  evidence: {
    attemptTitle: string;
    codeSnippet: string;
    studentExpectation: string;
    actualBehavior: string;
  }[];
  recommendedExercises: {
    id: string;
    title: string;
    topicId: string;
  }[];
}

export interface WhatIfScenario {
  id: string;
  title: string;
  description: string;
  originalCode: string;
  modifiedCode: string;
  originalOutput: string;
  modifiedOutput: string;
  changedVariables: {
    name: string;
    before: string;
    after: string;
  }[];
  executionDifferences: string[];
  explanation: string;
}

export interface BugReplayScenario {
  id: string;
  title: string;
  bugType: string;
  incorrectCode: string;
  correctedCode: string;
  errorHighlightLine: number;
  incorrectOutput: string;
  correctedOutput: string;
  explanation: string;
  buggySteps: TraceStep[];
  fixedSteps: TraceStep[];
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
}

export interface TestSuitePreset {
  id: string;
  title: string;
  code: string;
  cases: GeneratedTestCase[];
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
  kind: 'Playground' | 'Prediction' | 'Bug Replay' | 'Simulator';
  language: LanguageOption;
  date: string;
  predictionResult?: 'Correct' | 'Incorrect' | 'Not Predicted';
  executionStatus: 'Completed' | 'Runtime Error' | 'Simulated';
  traceId?: string;
  code: string;
  output: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  variant: 'success' | 'info' | 'error';
}
