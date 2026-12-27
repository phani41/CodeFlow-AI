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

  const completedAt = completed ? new Date().toISOString() : null;
  const { data: updated, error: upsertErr } = await supabase
    .from('user_exercise_progress')
    .upsert(
      {
        user_id: profileId,
        clerk_user_id: clerkUserId,
        exercise_id: exercise.id,
        completed,
        completed_at: completedAt,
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

export async function getProgressSummary(profileId: string) {
  const supabase = getSupabaseClient();

  const [sessionsCountRes, predictionsRes, progressRes, misconceptionsRes, topics] = await Promise.all([
    supabase
      .from('coding_sessions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', profileId),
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
      .select('category, status, frequency')
      .eq('user_id', profileId),
    getLearningPathForUser(profileId),
  ]);

  if (sessionsCountRes.error) throw mapDatabaseError(sessionsCountRes.error, 'Failed to summarize sessions.');
  if (predictionsRes.error) throw mapDatabaseError(predictionsRes.error, 'Failed to summarize predictions.');
  if (progressRes.error) throw mapDatabaseError(progressRes.error, 'Failed to summarize progress.');
  if (misconceptionsRes.error) throw mapDatabaseError(misconceptionsRes.error, 'Failed to summarize misconceptions.');

  const predictions = predictionsRes.data ?? [];
  const totalPredictions = predictions.length;
  const correctPredictions = predictions.filter((p) => p.correct).length;
  const accuracy = totalPredictions ? Math.round((correctPredictions / totalPredictions) * 100) : 0;

  return {
    totalSessions: sessionsCountRes.count ?? 0,
    completedExercises: (progressRes.data ?? []).length,
    totalPredictions,
    correctPredictions,
    predictionAccuracy: accuracy,
    activeMisconceptions: (misconceptionsRes.data ?? []).filter((m) => m.status !== 'Resolved').length,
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
