import { z } from 'zod';

export const experienceSchema = z.enum(['Beginner', 'Intermediate', 'Advanced']);
export const languageSchema = z.enum(['JavaScript', 'Python', 'TypeScript']);

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    displayName: z.string().trim().min(1).max(100).optional(),
    bio: z.string().max(600).optional(),
    avatarInitials: z.string().trim().min(1).max(4).optional(),
    experience: experienceSchema.optional(),
    preferredLanguage: languageSchema.optional(),
    language: z.enum(['javascript', 'python', 'typescript', 'JavaScript', 'Python', 'TypeScript']).optional(),
    learningGoals: z.array(z.string().trim().min(1).max(120)).max(12).optional(),
    goals: z.array(z.string().trim().min(1).max(120)).max(12).optional(),
    topicsOfInterest: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
    onboardingComplete: z.boolean().optional(),
  })
  .strict();

export const updateSettingsSchema = z
  .object({
    uiTheme: z.enum(['light', 'dark']).optional(),
    editorTheme: z.enum(['dark', 'midnight', 'light']).optional(),
    editorFontSize: z.number().int().min(10).max(28).optional(),
    defaultReplaySpeed: z.number().int().min(100).max(5000).optional(),
    showInlineHints: z.boolean().optional(),
    notifications: z
      .object({
        streakReminders: z.boolean().optional(),
        weeklyDigest: z.boolean().optional(),
        misconceptionAlerts: z.boolean().optional(),
        newExercises: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
