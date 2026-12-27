import { z } from 'zod';

export const cursorPaginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().max(300).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const exerciseProgressSchema = z
  .object({
    completed: z.boolean(),
  })
  .strict();

export const resourcesQuerySchema = z.object({
  category: z
    .enum(['All', 'Fundamentals', 'Control Flow', 'Functions', 'Data Structures', 'Debugging'])
    .optional(),
  q: z.string().max(120).optional(),
});

export const recommendationStatusSchema = z
  .object({
    completed: z.boolean(),
  })
  .strict();
