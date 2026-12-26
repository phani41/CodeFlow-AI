import { parse } from '@babel/parser';

const CONCEPT_TYPES: Record<string, string[]> = {
  variables: ['VariableDeclaration'],
  conditions: ['IfStatement', 'ConditionalExpression', 'SwitchStatement'],
  loops: ['ForStatement', 'WhileStatement', 'DoWhileStatement', 'ForInStatement', 'ForOfStatement'],
  functions: ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'],
  arrays: ['ArrayExpression'],
  objects: ['ObjectExpression'],
  operators: ['BinaryExpression', 'LogicalExpression', 'UnaryExpression']
};

export function analyzeConcepts(code: string): string[] {
  const ast = parse(code, { sourceType: 'module' });
  const found = new Set<string>();
  const visit = (value: unknown) => {
    if (Array.isArray(value)) { value.forEach(visit); return; }
    if (!value || typeof value !== 'object') return;
    const node = value as Record<string, unknown>;
    if (typeof node.type === 'string') for (const [concept, types] of Object.entries(CONCEPT_TYPES)) if (types.includes(node.type)) found.add(concept);
    for (const [key, child] of Object.entries(node)) if (!['loc', 'start', 'end', 'tokens', 'comments', 'leadingComments', 'trailingComments'].includes(key)) visit(child);
  };
  visit(ast);
  return [...found];
}
