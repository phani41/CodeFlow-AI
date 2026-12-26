import { describe, expect, it } from 'vitest';
import { instrumentJavaScript } from './instrument.js';
import { analyzeConcepts } from './concepts.js';

describe('JavaScript AST instrumentation', () => {
  it('adds trace hooks for declarations, conditions, loops and function entry', () => {
    const code = instrumentJavaScript('let total = 0; for (let i = 0; i < 2; i++) { total += i; } function add(a) { return a + total; }');
    expect(code).toContain('__trace.set');
    expect(code).toContain('__trace.condition');
    expect(code).toContain('__trace.enter');
  });
  it('rejects module imports', () => expect(() => instrumentJavaScript('import x from "x";')).toThrow(/outside the supported/));
  it('reports syntax errors', () => expect(() => instrumentJavaScript('if (')).toThrow());
  it('classifies concepts from JavaScript AST nodes', () => expect(analyzeConcepts('const list = []; if (list.length) for (let i = 0; i < 2; i++) {}')).toEqual(expect.arrayContaining(['variables', 'conditions', 'loops', 'arrays'])));
});
