import { z } from 'zod';
import { resolveLanguageRuntime } from '../config/runtimes.js';
import { cursorPaginationSchema } from './learning.schema.js';
import { languageSchema } from './profile.schema.js';

export const uuidParamSchema = z.string().uuid('Invalid resource UUID identifier.');

export const universalLanguageSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .refine((val) => Boolean(resolveLanguageRuntime(val)), 'Unsupported programming language.');

export const sessionKindSchema = z.enum([
  'Playground',
  'Prediction',
  'Bug Replay',
  'Simulator',
  'Visualizer',
]);

export const executionStatusSchema = z.enum(['Completed', 'Runtime Error', 'Simulated']);
export const predictionResultSchema = z.enum(['Correct', 'Incorrect', 'Not Predicted']);

export const sessionsQuerySchema = cursorPaginationSchema.extend({
  kind: sessionKindSchema.optional(),
  executionStatus: executionStatusSchema.optional(),
  language: universalLanguageSchema.optional(),
  q: z.string().max(120).optional(),
});

export const createSessionSchema = z
  .object({
    title: z.string().trim().min(1).max(140).default('Untitled session'),
    kind: sessionKindSchema.default('Playground'),
    language: universalLanguageSchema.default('JavaScript'),
    code: z.string().min(1).max(50_000),
    input: z.array(z.unknown()).max(100).default([]),
    output: z.string().max(50_000).nullable().optional(),
    errorMessage: z.string().max(5_000).nullable().optional(),
    executionStatus: executionStatusSchema.default('Completed'),
    predictionResult: predictionResultSchema.nullable().optional(),
    topicId: uuidParamSchema.nullable().optional(),
    durationMs: z.number().int().min(0).max(86_400_000).nullable().optional(),
    metadata: z.record(z.string(), z.unknown()).default({}),
    steps: z.array(z.record(z.string(), z.unknown())).max(1000).optional(),
    truncated: z.boolean().optional(),
  })
  .strict();

export const executeCodeSchema = z
  .object({
    code: z.string().min(1).max(50_000),
    input: z.array(z.unknown()).max(100).default([]),
    stdin: z.string().max(50_000).optional(),
    includeTrace: z.boolean().optional(),
    title: z.string().trim().min(1).max(140).default('Run session'),
    kind: sessionKindSchema.default('Playground'),
    language: universalLanguageSchema.default('JavaScript'),
  })
  .strict();

export const instrumentCodeSchema = z
  .object({
    code: z.string().min(1).max(50_000),
  })
  .strict();

export const createSnippetSchema = z
  .object({
    title: z.string().trim().min(1).max(140),
    filename: z.string().trim().min(1).max(120).default('main.txt'),
    description: z.string().max(1000).default(''),
    visibility: z.enum(['private', 'unlisted', 'public']).default('private'),
    language: universalLanguageSchema.default('JavaScript'),
    code: z.string().min(1).max(50_000),
    defaultInput: z.string().max(10_000).default('[]'),
    isDraft: z.boolean().default(false),
  })
  .strict();

export const updateSnippetSchema = z
  .object({
    title: z.string().trim().min(1).max(140).optional(),
    filename: z.string().trim().min(1).max(120).optional(),
    description: z.string().max(1000).optional(),
    visibility: z.enum(['private', 'unlisted', 'public']).optional(),
    language: universalLanguageSchema.optional(),
    code: z.string().min(1).max(50_000).optional(),
    defaultInput: z.string().max(10_000).optional(),
  })
  .strict();

export const upsertDraftSnippetSchema = z
  .object({
    title: z.string().trim().min(1).max(140).default('Playground Draft'),
    filename: z.string().trim().min(1).max(120).default('main.txt'),
    language: universalLanguageSchema.default('JavaScript'),
    code: z.string().max(50_000),
    defaultInput: z.string().max(10_000).default('[]'),
  })
  .strict();

export const createPredictionSchema = z
  .object({
    challengeSlug: z.string().trim().min(1).max(100).default('custom'),
    title: z.string().trim().min(1).max(140).default('Code Prediction'),
    code: z.string().min(1).max(50_000),
    userPrediction: z.string().max(10_000).optional(),
    prediction: z.string().max(10_000).optional(),
    actualOutput: z.string().max(20_000).optional(),
    correct: z.boolean().optional(),
    concept: z.string().trim().min(1).max(80).optional(),
    explanation: z.string().max(5_000).optional(),
    language: languageSchema.default('JavaScript'),
    steps: z.array(z.record(z.string(), z.unknown())).max(500).optional(),
    truncated: z.boolean().optional(),
    errorMessage: z.string().max(5_000).nullable().optional(),
  })
  .strict();

export const misconceptionCategorySchema = z.enum([
  'loops',
  'variables',
  'conditions',
  'functions',
  'arrays',
]);
export const misconceptionSeveritySchema = z.enum(['High', 'Moderate', 'Low']);
export const misconceptionStatusSchema = z.enum(['Needs Review', 'Improving', 'Resolved']);

export const misconceptionsQuerySchema = cursorPaginationSchema.extend({
  category: misconceptionCategorySchema.optional(),
  status: misconceptionStatusSchema.optional(),
});

export const createMisconceptionSchema = z
  .object({
    slug: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(200),
    category: misconceptionCategorySchema,
    description: z.string().trim().min(1).max(1500),
    severity: misconceptionSeveritySchema.default('Moderate'),
    frequency: z.number().int().min(1).max(10_000).default(1),
    status: misconceptionStatusSchema.default('Needs Review'),
    evidence: z.array(z.record(z.string(), z.unknown())).max(50).default([]),
    recommendedExercises: z.array(z.record(z.string(), z.unknown())).max(20).default([]),
  })
  .strict();

export const updateMisconceptionStatusSchema = z
  .object({
    status: misconceptionStatusSchema,
  })
  .strict();

export const testCaseSchema = z.object({
  id: z.string().min(1).max(80),
  category: z.enum(['normal', 'boundary', 'edge', 'invalid']),
  label: z.string().min(1).max(140),
  input: z.string().max(2000),
  expectedOutput: z.string().max(5000),
  actualOutput: z.string().max(5000).optional(),
  status: z.enum(['pending', 'pass', 'fail']).default('pending'),
  rationale: z.string().max(1000).default(''),
});

export const createTestRunSchema = z
  .object({
    title: z.string().trim().min(1).max(140),
    code: z.string().min(1).max(50_000),
    cases: z.array(testCaseSchema).max(100),
  })
  .strict();

export const createConversationSchema = z
  .object({
    title: z.string().trim().min(1).max(140).default('New tutoring thread'),
    attachedCode: z.string().max(50_000).default(''),
  })
  .strict();

export const updateConversationSchema = z
  .object({
    title: z.string().trim().min(1).max(140).optional(),
    attachedCode: z.string().max(50_000).optional(),
    status: z.enum(['active', 'archived']).optional(),
  })
  .strict();

export const createMessageSchema = z
  .object({
    role: z.enum(['student', 'assistant']).default('student'),
    content: z.string().trim().min(1).max(12_000),
    codeSnippet: z.string().max(20_000).optional(),
    sources: z.array(z.unknown()).max(20).default([]),
  })
  .strict();

export const aiInvokeSchema = z
  .object({
    conversationId: uuidParamSchema.optional(),
    question: z.string().max(4000).optional(),
    code: z.string().max(50_000).optional(),
    topic: z.string().max(120).optional(),
    error: z.string().max(2000).optional(),
    trace: z.array(z.record(z.string(), z.unknown())).max(300).optional(),
    history: z.array(z.record(z.string(), z.unknown())).max(200).optional(),
  })
  .passthrough();

export const notificationsQuerySchema = cursorPaginationSchema.extend({
  read: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  kind: z.enum(['insight', 'achievement', 'reminder']).optional(),
});

export const createNotificationSchema = z
  .object({
    title: z.string().trim().min(1).max(140),
    description: z.string().trim().min(1).max(500),
    kind: z.enum(['insight', 'achievement', 'reminder']).default('insight'),
    link: z.string().trim().min(1).max(200).default('/dashboard'),
  })
  .strict();

export const updateNotificationSchema = z
  .object({
    read: z.boolean(),
  })
  .strict();
