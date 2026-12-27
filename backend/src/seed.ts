import './config/env.js';
import { readFileSync } from 'node:fs';
import { getSupabaseClient } from './config/supabase.js';

type ResourceInput = {
  id: string;
  title: string;
  topic: string;
  summary: string;
  example: string;
  mistake: string;
  detail: string;
};

function mapTopicCategory(topic: string): 'Fundamentals' | 'Control Flow' | 'Functions' | 'Data Structures' | 'Debugging' {
  switch (topic) {
    case 'control-flow':
      return 'Control Flow';
    case 'functions':
      return 'Functions';
    case 'data-structures':
      return 'Data Structures';
    case 'debugging':
      return 'Debugging';
    default:
      return 'Fundamentals';
  }
}

const rawResources = JSON.parse(
  readFileSync(new URL('../../knowledge/resources.json', import.meta.url), 'utf-8')
) as ResourceInput[];

const supabase = getSupabaseClient();

const rows = rawResources.map((r) => ({
  slug: r.id,
  title: r.title,
  topic: r.topic,
  category: mapTopicCategory(r.topic),
  summary: r.summary,
  explanation: r.detail,
  example: r.example,
  common_mistake: r.mistake,
  related_slugs: [] as string[],
}));

const { error } = await supabase
  .from('knowledge_resources')
  .upsert(rows, { onConflict: 'slug' });

if (error) {
  throw new Error(`Failed to seed knowledge resources: ${error.message}`);
}

console.info(`Seeded ${rows.length} knowledge resources into Supabase.`);
