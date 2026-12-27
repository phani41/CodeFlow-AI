import { getSupabaseClient } from '../config/supabase.js';
import { AppError, mapDatabaseError } from '../middleware/errorHandler.js';
import type { Database } from '../types/database.types.js';

type TopicRow = Database['public']['Tables']['learning_topics']['Row'];
type ExerciseRow = Database['public']['Tables']['learning_exercises']['Row'];
type ResourceRow = Database['public']['Tables']['knowledge_resources']['Row'];

export interface LearningTopicDto {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: 'Fundamentals' | 'Control Flow' | 'Functions' | 'Data Structures' | 'Debugging';
  language: 'JavaScript' | 'Python' | 'TypeScript';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  progress: number;
  status: 'Completed' | 'In Progress' | 'Up Next';
  recommendedNext: boolean;
  exercises: Array<{
    id: string;
    slug: string;
    title: string;
    estimatedMinutes: number;
    completed: boolean;
    completedAt: string | null;
    sampleId?: string;
  }>;
}

export interface KnowledgeResourceDto {
  id: string;
  slug: string;
  title: string;
  topic: string;
  category: 'Fundamentals' | 'Control Flow' | 'Functions' | 'Data Structures' | 'Debugging';
  summary: string;
  explanation: string;
  example: string;
  commonMistake: string;
  relatedIds: string[];
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getLearningPathForUser(profileId: string): Promise<LearningTopicDto[]> {
  const supabase = getSupabaseClient();

  const [topicsRes, exercisesRes, progressRes] = await Promise.all([
    supabase.from('learning_topics').select('*').order('sort_order', { ascending: true }),
    supabase.from('learning_exercises').select('*').order('sort_order', { ascending: true }),
    supabase
      .from('user_exercise_progress')
      .select('exercise_id, completed, completed_at')
      .eq('user_id', profileId),
  ]);

  if (topicsRes.error) throw mapDatabaseError(topicsRes.error, 'Failed to fetch learning topics.');
  if (exercisesRes.error) throw mapDatabaseError(exercisesRes.error, 'Failed to fetch learning exercises.');
  if (progressRes.error) throw mapDatabaseError(progressRes.error, 'Failed to fetch learning progress.');

  const progressMap = new Map<string, { completed: boolean; completedAt: string | null }>();
  for (const row of progressRes.data ?? []) {
    progressMap.set(row.exercise_id, {
      completed: row.completed,
      completedAt: row.completed_at,
    });
  }

  const exercisesByTopic = new Map<string, ExerciseRow[]>();
  for (const ex of exercisesRes.data ?? []) {
    const list = exercisesByTopic.get(ex.topic_id) ?? [];
    list.push(ex);
    exercisesByTopic.set(ex.topic_id, list);
  }

  return (topicsRes.data ?? []).map((topic: TopicRow) => {
    const topicExercises = exercisesByTopic.get(topic.id) ?? [];
    const mappedExercises = topicExercises.map((ex) => {
      const userProg = progressMap.get(ex.id);
      return {
        id: ex.id,
        slug: ex.slug,
        title: ex.title,
        estimatedMinutes: ex.estimated_minutes,
        completed: Boolean(userProg?.completed),
        completedAt: userProg?.completedAt ?? null,
        ...(ex.sample_program_slug ? { sampleId: ex.sample_program_slug } : {}),
      };
    });

    const completedCount = mappedExercises.filter((e) => e.completed).length;
    const progress = mappedExercises.length
      ? Math.round((completedCount / mappedExercises.length) * 100)
      : 0;
    const status: LearningTopicDto['status'] =
      progress === 100 ? 'Completed' : progress > 0 ? 'In Progress' : 'Up Next';

    return {
      id: topic.id,
      slug: topic.slug,
      title: topic.title,
      description: topic.description,
      category: topic.category as LearningTopicDto['category'],
      language: topic.language as LearningTopicDto['language'],
      difficulty: topic.difficulty as LearningTopicDto['difficulty'],
      progress,
      status,
      recommendedNext: topic.is_recommended_default && status !== 'Completed',
      exercises: mappedExercises,
    };
  });
}

export async function setExerciseCompletion(
  profileId: string,
  clerkUserId: string,
  exerciseIdOrSlug: string,
  completed: boolean
) {
  const supabase = getSupabaseClient();

  const filterColumn = UUID_REGEX.test(exerciseIdOrSlug) ? 'id' : 'slug';
  const { data: exercise, error: exErr } = await supabase
    .from('learning_exercises')
    .select('id, slug, title, topic_id')
    .eq(filterColumn, exerciseIdOrSlug)
    .maybeSingle();

  if (exErr) throw mapDatabaseError(exErr, 'Failed to resolve learning exercise.');
  if (!exercise) {
    throw new AppError(404, 'not_found', 'Learning exercise was not found.');
  }

  const nowIso = new Date().toISOString();
  const completedAt = completed ? nowIso : null;
  const { data: updated, error: upsertErr } = await supabase
    .from('user_exercise_progress')
    .upsert(
      {
        user_id: profileId,
        clerk_user_id: clerkUserId,
        exercise_id: exercise.id,
        completed,
        completed_at: completedAt,
        last_accessed_at: nowIso,
      },
      { onConflict: 'user_id,exercise_id' }
    )
    .select('*')
    .single();

  if (upsertErr) throw mapDatabaseError(upsertErr, 'Failed to save exercise progress.');

  return {
    id: updated.id,
    exerciseId: exercise.id,
    slug: exercise.slug,
    title: exercise.title,
    completed: updated.completed,
    completedAt: updated.completed_at,
    updatedAt: updated.updated_at,
  };
}

function utcDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function shortWeekdayLabel(date: Date): string {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getUTCDay()] ?? 'Day';
}

function shortMonthDayLabel(date: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[date.getUTCMonth()] ?? ''} ${date.getUTCDate()}`;
}

function calculateStreakDays(activityDates: Set<string>, now = new Date()): number {
  if (activityDates.size === 0) return 0;
  const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (!activityDates.has(utcDayKey(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (!activityDates.has(utcDayKey(cursor))) return 0;
  }
  let streak = 0;
  while (activityDates.has(utcDayKey(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export async function getProgressSummary(profileId: string) {
  const supabase = getSupabaseClient();

  const [sessionsRes, predictionsRes, progressRes, misconceptionsRes, aiRes, topics] = await Promise.all([
    supabase
      .from('coding_sessions')
      .select('created_at', { count: 'exact' })
      .eq('user_id', profileId)
      .order('created_at', { ascending: false })
      .limit(500),
    supabase
      .from('prediction_records')
      .select('correct, concept, created_at')
      .eq('user_id', profileId)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('user_exercise_progress')
      .select('completed')
      .eq('user_id', profileId)
      .eq('completed', true),
    supabase
      .from('misconceptions')
      .select('category, status, frequency, severity, created_at')
      .eq('user_id', profileId),
    supabase
      .from('ai_interactions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', profileId),
    getLearningPathForUser(profileId),
  ]);

  if (sessionsRes.error) throw mapDatabaseError(sessionsRes.error, 'Failed to summarize sessions.');
  if (predictionsRes.error) throw mapDatabaseError(predictionsRes.error, 'Failed to summarize predictions.');
  if (progressRes.error) throw mapDatabaseError(progressRes.error, 'Failed to summarize progress.');
  if (misconceptionsRes.error) throw mapDatabaseError(misconceptionsRes.error, 'Failed to summarize misconceptions.');
  if (aiRes.error) throw mapDatabaseError(aiRes.error, 'Failed to summarize AI interactions.');

  const sessions = sessionsRes.data ?? [];
  const predictions = predictionsRes.data ?? [];
  const misconceptions = misconceptionsRes.data ?? [];

  const totalSessions = sessionsRes.count ?? sessions.length;
  const completedExercises = (progressRes.data ?? []).length;
  const totalPredictions = predictions.length;
  const correctPredictions = predictions.filter((p) => p.correct).length;
  const predictionAccuracy = totalPredictions ? Math.round((correctPredictions / totalPredictions) * 100) : 0;
  const activeMisconceptions = misconceptions.filter((m) => m.status !== 'Resolved').length;
  const totalAiInteractions = aiRes.count ?? 0;

  const activityDates = new Set<string>();
  const sessionsByDay = new Map<string, number>();
  for (const row of sessions) {
    const key = String(row.created_at).slice(0, 10);
    if (key.length === 10) {
      activityDates.add(key);
      sessionsByDay.set(key, (sessionsByDay.get(key) ?? 0) + 1);
    }
  }
  const predictionsByDay = new Map<string, number>();
  for (const row of predictions) {
    const key = String(row.created_at).slice(0, 10);
    if (key.length === 10) {
      activityDates.add(key);
      predictionsByDay.set(key, (predictionsByDay.get(key) ?? 0) + 1);
    }
  }

  const now = new Date();
  const streakDays = calculateStreakDays(activityDates, now);

  const hasActivity = totalSessions > 0 || totalPredictions > 0;
  const weeklyActivity = hasActivity
    ? Array.from({ length: 7 }, (_, idx) => {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (6 - idx)));
        const key = utcDayKey(d);
        return {
          day: shortWeekdayLabel(d),
          date: key,
          sessions: sessionsByDay.get(key) ?? 0,
          predictions: predictionsByDay.get(key) ?? 0,
        };
      })
    : [];

  const todayMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const bucketIndexForIso = (iso: string): number => {
    const t = Date.parse(iso);
    if (Number.isNaN(t)) return -1;
    const diffDays = Math.floor((todayMidnight + 86_400_000 - t) / 86_400_000);
    if (diffDays < 0 || diffDays >= 28) return -1;
    return 3 - Math.floor(diffDays / 7);
  };

  const monthlyActivity = hasActivity
    ? Array.from({ length: 4 }, (_, i) => ({
        period: `Wk ${i + 1}`,
        sessions: 0,
        predictions: 0,
      }))
    : [];
  if (hasActivity) {
    for (const s of sessions) {
      const idx = bucketIndexForIso(s.created_at);
      if (idx >= 0) monthlyActivity[idx].sessions += 1;
    }
    for (const p of predictions) {
      const idx = bucketIndexForIso(p.created_at);
      if (idx >= 0) monthlyActivity[idx].predictions += 1;
    }
  }

  const accuracyTrendMap = new Map<string, { total: number; correct: number; label: string }>();
  for (const p of [...predictions].reverse()) {
    const key = String(p.created_at).slice(0, 10);
    const d = new Date(p.created_at);
    const entry = accuracyTrendMap.get(key) ?? {
      total: 0,
      correct: 0,
      label: Number.isNaN(d.getTime()) ? key : shortMonthDayLabel(d),
    };
    entry.total += 1;
    if (p.correct) entry.correct += 1;
    accuracyTrendMap.set(key, entry);
  }
  const accuracyTrend = [...accuracyTrendMap.values()].map((entry) => ({
    period: entry.label,
    accuracy: Math.round((entry.correct / entry.total) * 100),
    count: entry.total,
  }));

  const hasLearningSignals = completedExercises > 0 || totalPredictions > 0 || misconceptions.length > 0;
  const topicMastery = hasLearningSignals
    ? topics.map((t) => ({
        topic: t.title.replace('Conditional Statements', 'Conditions').replace('Variables and Data Types', 'Variables'),
        mastery: t.progress,
        completed: t.exercises.filter((e) => e.completed).length,
      }))
    : [];

  const mistakeTrend =
    totalPredictions > 0 || misconceptions.length > 0
      ? Array.from({ length: 4 }, (_, i) => ({
          week: `Wk ${i + 1}`,
          incorrectPredictions: 0,
          activeSignals: 0,
        }))
      : [];
  if (mistakeTrend.length > 0) {
    for (const p of predictions) {
      if (!p.correct) {
        const idx = bucketIndexForIso(p.created_at);
        if (idx >= 0) mistakeTrend[idx].incorrectPredictions += 1;
      }
    }
    for (const m of misconceptions) {
      if (m.status !== 'Resolved') {
        const idx = bucketIndexForIso(m.created_at);
        if (idx >= 0) mistakeTrend[idx].activeSignals += 1;
      }
    }
  }

  const conceptStats = new Map<string, { total: number; correct: number }>();
  for (const p of predictions) {
    const label = (p.concept || 'Fundamentals').trim();
    const cur = conceptStats.get(label) ?? { total: 0, correct: 0 };
    cur.total += 1;
    if (p.correct) cur.correct += 1;
    conceptStats.set(label, cur);
  }

  const strongConcepts = [...conceptStats.entries()]
    .map(([concept, stat]) => ({
      concept,
      accuracy: Math.round((stat.correct / stat.total) * 100),
      attempts: stat.total,
    }))
    .filter((c) => c.accuracy >= 75)
    .sort((a, b) => b.accuracy - a.accuracy || b.attempts - a.attempts)
    .slice(0, 4);

  const improvementMap = new Map<string, { concept: string; accuracy: number; reason: string }>();
  for (const [concept, stat] of conceptStats.entries()) {
    const pct = Math.round((stat.correct / stat.total) * 100);
    if (pct < 75) {
      improvementMap.set(concept.toLowerCase(), {
        concept,
        accuracy: pct,
        reason: `${stat.correct}/${stat.total} recent predictions matched actual output.`,
      });
    }
  }
  for (const m of misconceptions) {
    if (m.status !== 'Resolved') {
      const key = m.category.toLowerCase();
      if (!improvementMap.has(key)) {
        const label = m.category.charAt(0).toUpperCase() + m.category.slice(1);
        improvementMap.set(key, {
          concept: label,
          accuracy: 0,
          reason: `Active misconception signal detected (${m.severity} priority).`,
        });
      }
    }
  }
  const improvementConcepts = [...improvementMap.values()].slice(0, 4);

  return {
    totalSessions,
    completedExercises,
    totalPredictions,
    correctPredictions,
    predictionAccuracy,
    activeMisconceptions,
    totalAiInteractions,
    streakDays,
    weeklyActivity,
    monthlyActivity,
    accuracyTrend,
    topicMastery,
    mistakeTrend,
    strongConcepts,
    improvementConcepts,
    topics,
  };
}

function mapResourceRow(row: ResourceRow): KnowledgeResourceDto {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    topic: row.topic,
    category: row.category as KnowledgeResourceDto['category'],
    summary: row.summary,
    explanation: row.explanation,
    example: row.example,
    commonMistake: row.common_mistake,
    relatedIds: row.related_slugs,
  };
}

export async function listKnowledgeResources(params: { category?: string; q?: string }) {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('knowledge_resources')
    .select('*')
    .order('title', { ascending: true });

  if (params.category && params.category !== 'All') {
    query = query.eq('category', params.category);
  }

  const { data, error } = await query;
  if (error) throw mapDatabaseError(error, 'Failed to query knowledge resources.');

  const search = params.q?.trim().toLowerCase();
  const mapped = (data ?? []).map(mapResourceRow);
  if (!search) return mapped;

  return mapped.filter((item) =>
    `${item.title} ${item.topic} ${item.summary} ${item.explanation} ${item.commonMistake}`
      .toLowerCase()
      .includes(search)
  );
}

export async function getKnowledgeResource(slugOrId: string): Promise<KnowledgeResourceDto> {
  const supabase = getSupabaseClient();
  const col = UUID_REGEX.test(slugOrId) ? 'id' : 'slug';
  const { data, error } = await supabase
    .from('knowledge_resources')
    .select('*')
    .eq(col, slugOrId)
    .maybeSingle();

  if (error) throw mapDatabaseError(error, 'Failed to load knowledge resource.');
  if (!data) throw new AppError(404, 'not_found', 'Knowledge resource was not found.');

  return mapResourceRow(data);
}
