import './config.js';
import { readFileSync } from 'node:fs';
import { firestore } from './firebase.js';

type Resource = { id: string; title: string; topic: string; summary: string; example: string; mistake: string; detail: string };
const resources = JSON.parse(readFileSync(new URL('../../knowledge/resources.json', import.meta.url), 'utf-8')) as Resource[];
const db = firestore();
for (const resource of resources) {
  await db.collection('knowledge_resources').doc(resource.id).set({ ...resource, updatedAt: new Date().toISOString() }, { merge: true });
}
console.info(`Seeded ${resources.length} knowledge resources.`);
