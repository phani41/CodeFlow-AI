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
  UserProfile,
  WhatIfScenario,
} from '../types/domain';
import { DEMO_USER_PROFILE } from '../data/mockAuth';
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
 * Clean service abstractions ready to swap with real backend REST / AI endpoints
 * in the next development phase.
 */

export const authService = {
  async loginDemo(email: string): Promise<UserProfile> {
    return {
      ...DEMO_USER_PROFILE,
      email: email || DEMO_USER_PROFILE.email,
    };
  },
  async signupDemo(name: string, email: string): Promise<UserProfile> {
    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('');
    return {
      ...DEMO_USER_PROFILE,
      name: name.trim() || 'Student Learner',
      email: email.trim(),
      avatarInitials: initials || 'SL',
      onboardingComplete: false,
      joinedAt: new Date().toISOString(),
    };
  },
};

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
