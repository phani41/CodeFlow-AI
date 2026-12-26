'use strict';
// This process is run only inside a resource-limited, network-disabled Docker container.
const vm = require('node:vm');
let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { raw += chunk; if (raw.length > 1_000_000) process.exit(2); });
process.stdin.on('end', () => {
  const trace = [];
  const output = [];
  const vars = Object.create(null);
  const callStack = [];
  const loopCounts = Object.create(null);
  let sequence = 0;
  const limit = 500;
  const record = (event) => { if (trace.length < limit) trace.push({ step: ++sequence, ...event, variables: { ...vars }, callStack: [...callStack] }); };
  const bridge = Object.freeze({
    hit: (line) => record({ kind: 'line', line }),
    set: (name, value, line) => { vars[name] = safeValue(value); record({ kind: 'variable', name, value: vars[name], line }); return value; },
    assign: (name, value, line) => { vars[name] = safeValue(value); record({ kind: 'variable', name, value: vars[name], line }); return value; },
    update: (name, change, read, line) => { const result = change(); vars[name] = safeValue(read()); record({ kind: 'variable', name, value: vars[name], line }); return result; },
    condition: (line, evaluate) => { const value = Boolean(evaluate()); record({ kind: 'condition', line, value }); return value; },
    enter: (name, line) => { callStack.push(name); record({ kind: 'function', name, line }); },
    exit: (name, line) => { record({ kind: 'function_exit', name, line }); callStack.pop(); },
    loop: (line) => { loopCounts[line] = (loopCounts[line] || 0) + 1; record({ kind: 'loop', line, iteration: loopCounts[line] }); }
  });
  function safeValue(value) {
    if (value === undefined) return 'undefined';
    if (typeof value === 'function') return '[Function]';
    try { const serialized = JSON.stringify(value); return serialized === undefined ? String(value) : JSON.parse(serialized); }
    catch { return String(value); }
  }
  try {
    const request = JSON.parse(raw || '{}');
    const source = String(request.code || '');
    const context = Object.create(null);
    context.__trace = bridge;
    context.console = Object.freeze({
      log: (...args) => { if (output.join('\n').length < 32_768) output.push(args.map(safeValue).join(' ')); },
      error: (...args) => { if (output.join('\n').length < 32_768) output.push(args.map(safeValue).join(' ')); }
    });
    context.input = Object.freeze(Array.isArray(request.input) ? request.input : []);
    vm.createContext(context, { codeGeneration: { strings: false, wasm: false } });
    new vm.Script(source, { filename: 'student.js' }).runInContext(context, { timeout: Number(request.timeoutMs || 1500), breakOnSigint: true });
    process.stdout.write(JSON.stringify({ ok: true, output: output.join('\n'), trace, truncated: trace.length >= limit }));
  } catch (error) {
    const message = error && typeof error.message === 'string' ? error.message.slice(0, 1200) : 'Execution failed';
    process.stdout.write(JSON.stringify({ ok: false, output: output.join('\n'), error: message, trace, truncated: trace.length >= limit }));
  }
});
