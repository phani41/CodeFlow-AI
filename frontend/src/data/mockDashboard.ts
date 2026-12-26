export const DASHBOARD_WEEKLY_ACTIVITY = [
  { day: 'Mon', sessions: 3, predictions: 5 },
  { day: 'Tue', sessions: 4, predictions: 7 },
  { day: 'Wed', sessions: 2, predictions: 4 },
  { day: 'Thu', sessions: 5, predictions: 8 },
  { day: 'Fri', sessions: 4, predictions: 6 },
  { day: 'Sat', sessions: 6, predictions: 9 },
  { day: 'Sun', sessions: 4, predictions: 7 },
];

export const DASHBOARD_ACCURACY_TREND = [
  { week: 'Wk 1', accuracy: 58 },
  { week: 'Wk 2', accuracy: 64 },
  { week: 'Wk 3', accuracy: 71 },
  { week: 'Wk 4', accuracy: 76 },
  { week: 'Wk 5', accuracy: 82 },
  { week: 'Wk 6', accuracy: 84 },
];

export const STRONG_CONCEPTS = [
  { concept: 'Variables & Bindings', accuracy: 94, attempts: 18, note: 'Consistent const/let tracking' },
  { concept: 'Conditional Branching', accuracy: 89, attempts: 14, note: 'Clear truthiness evaluation' },
  { concept: 'Array Indexing', accuracy: 85, attempts: 13, note: 'Zero-based bounds mastered' },
];

export const IMPROVEMENT_CONCEPTS = [
  { concept: 'Loop Boundaries', accuracy: 61, attempts: 13, note: 'Watch < vs <= final iteration' },
  { concept: 'Recursive Base Cases', accuracy: 67, attempts: 9, note: 'Track stack unwinding order' },
  { concept: 'Reference Mutation', accuracy: 71, attempts: 7, note: 'Distinguish shared array aliases' },
];

export const DASHBOARD_RECOMMENDATIONS = [
  {
    id: 'rec-1',
    title: 'Trace a <= vs < loop boundary',
    topic: 'Loops',
    duration: '6 min',
    reason: 'Based on 2 off-by-one prediction mismatches',
    route: '/visualizer/trace-loop-boundary',
  },
  {
    id: 'rec-2',
    title: 'Replay call stack unwinding in sum(n)',
    topic: 'Recursion',
    duration: '8 min',
    reason: 'Reinforce return path before base case',
    route: '/visualizer/trace-recursion-sum',
  },
  {
    id: 'rec-3',
    title: 'Compare an equality operator fix',
    topic: 'Conditions',
    duration: '5 min',
    reason: 'Spot = vs === side effects in if blocks',
    route: '/bug-replay',
  },
];
