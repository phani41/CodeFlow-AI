import type { TraceEventDto, TraceStep, TraceVariableValue } from '../types/domain';

function formatTraceValue(val: unknown): { text: string; type: string } {
  if (val === 'undefined' || val === undefined) return { text: 'undefined', type: 'undefined' };
  if (val === null) return { text: 'null', type: 'null' };
  if (Array.isArray(val)) return { text: JSON.stringify(val), type: 'array' };
  if (typeof val === 'object') return { text: JSON.stringify(val), type: 'object' };
  if (typeof val === 'string') return { text: val, type: 'string' };
  return { text: String(val), type: typeof val };
}

function mapKind(rawKind: string): TraceStep['kind'] {
  if (rawKind === 'function' || rawKind === 'function_enter') return 'function_enter';
  if (rawKind === 'function_exit') return 'function_exit';
  if (rawKind === 'variable') return 'variable';
  if (rawKind === 'condition') return 'condition';
  if (rawKind === 'loop') return 'loop';
  if (rawKind === 'output') return 'output';
  if (rawKind === 'error') return 'error';
  return 'line';
}

export function normalizeBackendTrace(
  rawSteps: TraceEventDto[] | unknown[],
  code: string,
  finalOutput = '',
  errorMessage?: string | null
): TraceStep[] {
  const codeLines = typeof code === 'string' ? code.split('\n') : [];
  const events = (Array.isArray(rawSteps) ? rawSteps : []).filter(
    (item): item is TraceEventDto => Boolean(item && typeof item === 'object')
  );

  let previousVars: Record<string, string> = {};

  const steps: TraceStep[] = events.map((ev, idx) => {
    const line = typeof ev.line === 'number' && ev.line > 0 ? ev.line : 1;
    const prevLine = idx > 0 ? events[idx - 1].line : undefined;
    const nextLine = idx + 1 < events.length ? events[idx + 1].line : undefined;
    const kind = mapKind(String(ev.kind || 'line'));
    const rawVars =
      ev.variables && typeof ev.variables === 'object' && !Array.isArray(ev.variables)
        ? ev.variables
        : {};

    const nextVarTextMap: Record<string, string> = {};
    const variables: TraceVariableValue[] = Object.entries(rawVars).map(([name, rawVal]) => {
      const { text, type } = formatTraceValue(rawVal);
      nextVarTextMap[name] = text;
      const hadPrev = Object.prototype.hasOwnProperty.call(previousVars, name);
      const changed = !hadPrev || previousVars[name] !== text;
      return {
        name,
        value: text,
        type,
        changed,
        previousValue: changed && hadPrev ? previousVars[name] : undefined,
      };
    });

    previousVars = nextVarTextMap;

    const sourceSnippet = codeLines[line - 1]?.trim() || '';
    let label = `Line ${line}`;
    let explanation = sourceSnippet ? `Executed \`${sourceSnippet}\`.` : `Executed line ${line}.`;

    if (kind === 'variable') {
      const valText = formatTraceValue(ev.value).text;
      label = `${ev.name ?? 'var'} = ${valText}`;
      explanation = `Updated \`${ev.name ?? 'variable'}\` to \`${valText}\` at line ${line}.`;
    } else if (kind === 'condition') {
      const cond = Boolean(ev.value);
      label = `Condition ${cond ? 'true' : 'false'}`;
      explanation = `Evaluated branch condition at line ${line} as \`${cond}\`.`;
    } else if (kind === 'loop') {
      const iter = typeof ev.iteration === 'number' ? ev.iteration : 1;
      label = `Loop iteration #${iter}`;
      explanation = `Entered loop body pass #${iter} at line ${line}.`;
    } else if (kind === 'function_enter') {
      label = `Call ${ev.name ?? 'fn'}()`;
      explanation = `Pushed stack frame for \`${ev.name ?? 'function'}\` at line ${line}.`;
    } else if (kind === 'function_exit') {
      label = `Return ${ev.name ?? 'fn'}()`;
      explanation = `Exited stack frame \`${ev.name ?? 'function'}\` at line ${line}.`;
    }

    const callStack = [
      '<global>',
      ...(Array.isArray(ev.callStack) ? ev.callStack.map(String) : []),
    ];

    const isLast = idx === events.length - 1;
    const stdoutSoFar = isLast
      ? errorMessage
        ? [finalOutput, `Error: ${errorMessage}`].filter(Boolean).join('\n')
        : finalOutput
      : '';

    return {
      step: typeof ev.step === 'number' ? ev.step : idx + 1,
      line,
      prevLine: typeof prevLine === 'number' ? prevLine : undefined,
      nextLine: typeof nextLine === 'number' ? nextLine : undefined,
      kind,
      label,
      explanation,
      conditionResult: kind === 'condition' ? Boolean(ev.value) : undefined,
      loopIteration: typeof ev.iteration === 'number' ? ev.iteration : undefined,
      variables,
      callStack,
      stdoutSoFar,
    };
  });

  if (steps.length === 0 && errorMessage) {
    return [
      {
        step: 1,
        line: 1,
        kind: 'error',
        label: 'Execution error',
        explanation: errorMessage,
        variables: [],
        callStack: ['<global>'],
        stdoutSoFar: errorMessage,
      },
    ];
  }

  return steps;
}

export function extractFinalVariableMap(steps: TraceStep[]): Record<string, string> {
  if (steps.length === 0) return {};
  const last = steps[steps.length - 1];
  const map: Record<string, string> = {};
  for (const v of last.variables) {
    map[v.name] = v.value;
  }
  return map;
}
