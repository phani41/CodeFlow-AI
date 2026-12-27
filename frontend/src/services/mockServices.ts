import type {
  BugReplayScenario,
  ExecutionTraceDataset,
  KnowledgeResource,
  LearningTopic,
  MisconceptionItem,
  PredictionChallenge,
  SampleProgram,
  SessionHistoryItem,
  TestSuitePreset,
  TutorMessage,
  WhatIfScenario,
} from '../types/domain';
import { SAMPLE_PROGRAMS } from '../data/mockPlayground';
import { EXECUTION_TRACES } from '../data/mockTraces';
import { PREDICTION_CHALLENGES } from '../data/mockPredictions';
import { buildMockTutorReply } from '../data/mockTutor';
import { INITIAL_MISCONCEPTIONS } from '../data/mockMisconceptions';
import { WHAT_IF_SCENARIOS } from '../data/mockSimulator';
import { BUG_REPLAY_SCENARIOS } from '../data/mockBugReplay';
import { TEST_SUITE_PRESETS } from '../data/mockTests';
import { INITIAL_LEARNING_TOPICS } from '../data/mockLearningPath';
import { KNOWLEDGE_RESOURCES } from '../data/mockResources';
import { INITIAL_SESSION_HISTORY } from '../data/mockHistory';
import { simulateDemoExecution, type DemoExecutionOutcome } from '../utils/simulationHelpers';

/**
 * Frontend workspace and AI-learning demonstration adapters.
 * Authenticated API requests and Clerk token injection live in `src/api.ts`.
 */

export const workspaceService = {
  getSamples(): SampleProgram[] {
    return SAMPLE_PROGRAMS;
  },
  runDemoCode(code: string, input: string): DemoExecutionOutcome {
    return simulateDemoExecution(code, input);
  },
  getTraceById(id?: string): ExecutionTraceDataset {
    if (!id || id === 'latest') return EXECUTION_TRACES['trace-array-avg'];
    return EXECUTION_TRACES[id] || EXECUTION_TRACES['trace-array-avg'];
  },
  getPredictionChallenges(): PredictionChallenge[] {
    return PREDICTION_CHALLENGES;
  },
  getWhatIfScenarios(): WhatIfScenario[] {
    return WHAT_IF_SCENARIOS;
  },
  getBugReplayScenarios(): BugReplayScenario[] {
    return BUG_REPLAY_SCENARIOS;
  },
  getSessionHistory(): SessionHistoryItem[] {
    return INITIAL_SESSION_HISTORY;
  },
};

export const aiLearningService = {
  async askDemoTutor(question: string, attachedCode: string): Promise<TutorMessage> {
    await new Promise((resolve) => setTimeout(resolve, 420));
    return buildMockTutorReply(question, attachedCode);
  },
  getMisconceptions(): MisconceptionItem[] {
    return INITIAL_MISCONCEPTIONS;
  },
  getTestPresets(): TestSuitePreset[] {
    return TEST_SUITE_PRESETS;
  },
  getLearningPath(): LearningTopic[] {
    return INITIAL_LEARNING_TOPICS;
  },
  getKnowledgeResources(): KnowledgeResource[] {
    return KNOWLEDGE_RESOURCES;
  },
};
