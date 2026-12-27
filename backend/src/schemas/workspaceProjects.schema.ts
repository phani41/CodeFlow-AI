import { z } from 'zod';
import { uuidParamSchema } from './workspace.schema.js';

export const safeWorkspacePathSchema = z
  .string()
  .trim()
  .min(1, 'Path is required.')
  .max(240)
  .transform((p) => p.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, ''))
  .refine(
    (p) =>
      p.length > 0 &&
      !p.startsWith('/') &&
      !p.includes('..') &&
      !p.includes('\0') &&
      !/[<>:"|?*]/.test(p),
    'Path must be a valid relative project file or folder path without traversal.'
  );

export const dependencyEntrySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/^[a-zA-Z0-9._/@-]+$/, 'Invalid package name.'),
    version: z
      .string()
      .trim()
      .max(60)
      .regex(/^[a-zA-Z0-9._^~>=<*-]*$/, 'Invalid version specifier.')
      .default('latest'),
    manager: z.enum([
      'npm',
      'pnpm',
      'yarn',
      'pip',
      'poetry',
      'maven',
      'gradle',
      'composer',
      'cargo',
      'go',
    ]),
    isDev: z.boolean().default(false),
  })
  .strict();

export const envVarInputSchema = z
  .object({
    key: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[A-Z_][A-Z0-9_]*$/i, 'Environment variable keys must be alphanumeric or underscores.'),
    value: z.string().max(4000).optional(),
    isSecret: z.boolean().default(false),
  })
  .strict();

export const projectConfigSchema = z
  .object({
    compilerArgs: z.array(z.string().trim().max(80)).max(20).optional(),
    runArgs: z.array(z.string().trim().max(80)).max(20).optional(),
    buildCommand: z.string().trim().max(240).optional(),
    runCommand: z.string().trim().max(240).optional(),
  })
  .passthrough();

export const createWorkspaceProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    description: z.string().max(500).default(''),
    language: z.string().trim().min(1).max(40).default('javascript'),
    runtimeVersion: z.string().trim().max(40).optional(),
    framework: z.string().trim().max(60).nullable().optional(),
    entryFile: safeWorkspacePathSchema.optional(),
    dependencies: z.array(dependencyEntrySchema).max(100).default([]),
    envVars: z.array(envVarInputSchema).max(50).default([]),
    projectConfig: projectConfigSchema.default({}),
    initialFiles: z
      .array(
        z
          .object({
            path: safeWorkspacePathSchema,
            isFolder: z.boolean().default(false),
            language: z.string().trim().max(40).nullable().optional(),
            content: z.string().max(200_000).default(''),
          })
          .strict()
      )
      .max(100)
      .optional(),
  })
  .strict();

export const updateWorkspaceProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().max(500).optional(),
    language: z.string().trim().min(1).max(40).optional(),
    runtimeVersion: z.string().trim().max(40).optional(),
    framework: z.string().trim().max(60).nullable().optional(),
    entryFile: safeWorkspacePathSchema.optional(),
    dependencies: z.array(dependencyEntrySchema).max(100).optional(),
    envVars: z.array(envVarInputSchema).max(50).optional(),
    projectConfig: projectConfigSchema.optional(),
  })
  .strict();

export const createWorkspaceFileSchema = z
  .object({
    path: safeWorkspacePathSchema,
    isFolder: z.boolean().default(false),
    language: z.string().trim().max(40).nullable().optional(),
    content: z.string().max(200_000).default(''),
  })
  .strict();

export const updateWorkspaceFileSchema = z
  .object({
    path: safeWorkspacePathSchema.optional(),
    language: z.string().trim().max(40).nullable().optional(),
    content: z.string().max(200_000).optional(),
  })
  .strict();

export const uploadWorkspaceFilesSchema = z
  .object({
    files: z
      .array(
        z
          .object({
            path: safeWorkspacePathSchema,
            content: z.string().max(200_000),
            language: z.string().trim().max(40).nullable().optional(),
          })
          .strict()
      )
      .min(1)
      .max(50),
  })
  .strict();

export const executeWorkspaceSchema = z
  .object({
    runId: z.string().trim().max(80).optional(),
    language: z.string().trim().min(1).max(40).optional(),
    runtimeVersion: z.string().trim().max(40).optional(),
    entryFile: safeWorkspacePathSchema.optional(),
    stdin: z.string().max(50_000).default(''),
    compilerArgs: z.array(z.string().trim().max(80)).max(20).optional(),
    filesOverride: z
      .array(
        z
          .object({
            path: safeWorkspacePathSchema,
            isFolder: z.boolean().default(false),
            content: z.string().max(200_000).default(''),
          })
          .strict()
      )
      .max(100)
      .optional(),
  })
  .strict();

export const stopWorkspaceSchema = z
  .object({
    runId: z.string().trim().min(1).max(80),
  })
  .strict();

export const installDependencySchema = z
  .object({
    packageName: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/^[a-zA-Z0-9._/@-]+$/, 'Invalid package name.'),
    version: z
      .string()
      .trim()
      .max(60)
      .regex(/^[a-zA-Z0-9._^~>=<*-]*$/, 'Invalid version specifier.')
      .default('latest'),
    manager: z.enum([
      'npm',
      'pnpm',
      'yarn',
      'pip',
      'poetry',
      'maven',
      'gradle',
      'composer',
      'cargo',
      'go',
    ]),
    isDev: z.boolean().default(false),
    installViaProvider: z.boolean().optional(),
    installInContainer: z.boolean().optional(),
  })
  .strict()
  .transform(({ installViaProvider, installInContainer, ...rest }) => ({
    ...rest,
    installViaProvider: Boolean(installViaProvider ?? installInContainer ?? false),
  }));

export const workspaceFileIdParamSchema = z
  .object({
    id: uuidParamSchema,
    fileId: uuidParamSchema,
  })
  .strict();
