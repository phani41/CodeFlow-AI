import { useId, type ReactNode } from 'react';
import { cn } from '../../utils/cn';

type CodeLang = 'javascript' | 'python' | 'react' | 'typescript';

interface CodeLine {
  tokens: Array<{ text: string; tone?: 'keyword' | 'fn' | 'accent' | 'muted' | 'success' }>;
}

const CODE_SNIPPETS: Record<
  CodeLang,
  { filename: string; badge: string; accentClass: string; lines: CodeLine[] }
> = {
  javascript: {
    filename: 'trace-sum.js',
    badge: 'JS',
    accentClass: 'text-[#635BDB] bg-[#635BDB]/10 border-[#635BDB]/25',
    lines: [
      {
        tokens: [
          { text: 'const ', tone: 'keyword' },
          { text: 'sum', tone: 'fn' },
          { text: ' = (arr) => {', tone: 'muted' },
        ],
      },
      {
        tokens: [
          { text: '  return ', tone: 'keyword' },
          { text: 'arr.reduce((a, b) => a + b, 0);', tone: 'accent' },
        ],
      },
      { tokens: [{ text: '};', tone: 'muted' }] },
    ],
  },
  python: {
    filename: 'step_graph.py',
    badge: 'PY',
    accentClass: 'text-[#2563EB] bg-[#2563EB]/10 border-[#2563EB]/25',
    lines: [
      {
        tokens: [
          { text: 'def ', tone: 'keyword' },
          { text: 'trace_loop', tone: 'fn' },
          { text: '(items):', tone: 'muted' },
        ],
      },
      {
        tokens: [
          { text: '  for ', tone: 'keyword' },
          { text: 'idx, val ', tone: 'accent' },
          { text: 'in enumerate(items):', tone: 'muted' },
        ],
      },
      {
        tokens: [
          { text: '    yield ', tone: 'keyword' },
          { text: '{ "i": idx, "v": val }', tone: 'success' },
        ],
      },
    ],
  },
  react: {
    filename: 'TraceNode.tsx',
    badge: 'JSX',
    accentClass: 'text-[#7C3AED] bg-[#8B7CF6]/15 border-[#8B7CF6]/30',
    lines: [
      {
        tokens: [
          { text: 'export const ', tone: 'keyword' },
          { text: 'TraceNode', tone: 'fn' },
          { text: ' = ({ step }) => (', tone: 'muted' },
        ],
      },
      {
        tokens: [
          { text: '  <StackFrame ', tone: 'accent' },
          { text: 'line={step.line} active', tone: 'success' },
          { text: ' />', tone: 'accent' },
        ],
      },
      { tokens: [{ text: ');', tone: 'muted' }] },
    ],
  },
  typescript: {
    filename: 'runtime.types.ts',
    badge: 'TS',
    accentClass: 'text-[#2563EB] bg-[#3B82F6]/10 border-[#3B82F6]/25',
    lines: [
      {
        tokens: [
          { text: 'interface ', tone: 'keyword' },
          { text: 'ExecStep', tone: 'fn' },
          { text: ' {', tone: 'muted' },
        ],
      },
      {
        tokens: [
          { text: '  line: ', tone: 'muted' },
          { text: 'number', tone: 'accent' },
          { text: '; delta: ', tone: 'muted' },
          { text: 'Record<string, unknown>', tone: 'success' },
        ],
      },
      { tokens: [{ text: '}', tone: 'muted' }] },
    ],
  },
};

function tokenClass(tone?: CodeLine['tokens'][number]['tone']): string {
  switch (tone) {
    case 'keyword':
      return 'font-semibold text-[#4F46E5]';
    case 'fn':
      return 'font-semibold text-[#2563EB]';
    case 'accent':
      return 'text-[#7C3AED]';
    case 'success':
      return 'text-[#0F766E]';
    default:
      return 'text-[#334155]';
  }
}

function GlassFrame({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-slate-400/75 bg-white/90 shadow-[0_10px_30px_rgba(79,70,229,0.16)] backdrop-blur-[2px]',
        className
      )}
    >
      {children}
    </div>
  );
}

export function MiniCodeWindow({
  language,
  className,
}: {
  language: CodeLang;
  className?: string;
}) {
  const snippet = CODE_SNIPPETS[language];

  return (
    <GlassFrame className={cn('w-[238px] overflow-hidden', className)}>
      <div className="flex items-center justify-between border-b border-slate-300/60 bg-slate-100/70 px-3 py-1.5">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-slate-400/70" />
          <span className="h-2 w-2 rounded-full bg-slate-400/50" />
          <span className="h-2 w-2 rounded-full bg-indigo-400/70" />
          <span className="ml-1 font-mono text-[10px] font-medium text-slate-600">
            {snippet.filename}
          </span>
        </div>
        <span
          className={cn(
            'rounded px-1.5 py-0.5 font-mono text-[9px] font-bold border',
            snippet.accentClass
          )}
        >
          {snippet.badge}
        </span>
      </div>
      <div className="space-y-1 px-3 py-2.5 font-mono text-[10px] leading-4">
        {snippet.lines.map((line, idx) => (
          <div key={idx} className="flex whitespace-pre">
            <span className="mr-2 select-none text-slate-400">{idx + 1}</span>
            <span>
              {line.tokens.map((tok, tIdx) => (
                <span key={tIdx} className={tokenClass(tok.tone)}>
                  {tok.text}
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>
    </GlassFrame>
  );
}

export function MiniTerminalWindow({ className }: { className?: string }) {
  return (
    <GlassFrame className={cn('w-[224px] overflow-hidden', className)}>
      <div className="flex items-center justify-between border-b border-slate-300/60 bg-slate-900/5 px-3 py-1.5">
        <span className="font-mono text-[10px] font-semibold text-slate-600">
          terminal · trace-cli
        </span>
        <span className="h-1.5 w-1.5 rounded-full bg-[#635BDB]" />
      </div>
      <div className="space-y-1 px-3 py-2.5 font-mono text-[10px] leading-4 text-slate-700">
        <div>
          <span className="font-bold text-[#635BDB]">$</span> codeflow trace --step
        </div>
        <div className="text-[#2563EB]">[ast] parsed 14 nodes in 4ms</div>
        <div className="text-slate-600">&gt; frame#2: i = 2, sum = 163</div>
        <div className="flex items-center gap-1.5 text-[#0F766E]">
          <span>[ok] trace synced</span>
          <span className="inline-block h-2.5 w-1.5 rounded-[1px] bg-[#635BDB]/75" />
        </div>
      </div>
    </GlassFrame>
  );
}

export function MiniFlowchartCard({ className }: { className?: string }) {
  return (
    <GlassFrame className={cn('w-[216px] p-3', className)}>
      <div className="mb-1.5 flex items-center justify-between text-[9px] font-semibold uppercase tracking-wider text-slate-600">
        <span>Control Flow</span>
        <span className="text-[#635BDB]">CFG</span>
      </div>
      <svg viewBox="0 0 196 108" className="h-24 w-full" fill="none" aria-hidden="true">
        <path
          d="M98 20 L98 40 M98 62 L52 84 M98 62 L144 84"
          stroke="#635BDB"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          className="svg-dash-flow"
        />
        <rect
          x="64"
          y="4"
          width="68"
          height="18"
          rx="6"
          fill="#EEF2FF"
          stroke="#635BDB"
          strokeWidth="1.2"
        />
        <text x="98" y="16" textAnchor="middle" fontSize="8" fill="#1E293B" fontFamily="monospace">
          init(i=0)
        </text>

        <polygon
          points="98,38 134,52 98,66 62,52"
          fill="#F5F3FF"
          stroke="#7C3AED"
          strokeWidth="1.2"
        />
        <text x="98" y="54" textAnchor="middle" fontSize="7.5" fill="#4C1D95" fontFamily="monospace">
          i &lt; n ?
        </text>

        <rect
          x="18"
          y="82"
          width="68"
          height="20"
          rx="6"
          fill="#EFF6FF"
          stroke="#3B82F6"
          strokeWidth="1.2"
        />
        <text x="52" y="95" textAnchor="middle" fontSize="7.5" fill="#1E3A8A" fontFamily="monospace">
          sum += a[i]
        </text>

        <rect
          x="110"
          y="82"
          width="68"
          height="20"
          rx="6"
          fill="#ECFDF5"
          stroke="#16A37A"
          strokeWidth="1.2"
        />
        <text x="144" y="95" textAnchor="middle" fontSize="7.5" fill="#065F46" fontFamily="monospace">
          return sum
        </text>

        <circle cx="98" cy="39" r="3" fill="#635BDB" className="ai-node-glow" />
        <circle cx="52" cy="82" r="2.8" fill="#3B82F6" className="ai-node-glow" />
      </svg>
    </GlassFrame>
  );
}

export function MiniWorkflowDiagram({ className }: { className?: string }) {
  return (
    <GlassFrame className={cn('w-[236px] p-3', className)}>
      <div className="mb-1.5 flex items-center justify-between text-[9px] font-semibold uppercase tracking-wider text-slate-600">
        <span>AI Agent Pipeline</span>
        <span className="font-mono text-[#7C3AED]">v2.graph</span>
      </div>
      <svg viewBox="0 0 216 92" className="h-[84px] w-full" fill="none" aria-hidden="true">
        <path
          d="M52 28 C78 28, 76 46, 98 46 M136 46 C158 46, 152 22, 174 22 M136 46 C158 46, 152 70, 174 70"
          stroke="#7C3AED"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          className="svg-dash-flow"
        />
        <rect
          x="6"
          y="16"
          width="48"
          height="24"
          rx="7"
          fill="#FFFFFF"
          stroke="#635BDB"
          strokeWidth="1.2"
        />
        <text x="30" y="31" textAnchor="middle" fontSize="7.5" fill="#1E293B" fontFamily="monospace">
          Code AST
        </text>

        <rect
          x="84"
          y="33"
          width="54"
          height="26"
          rx="8"
          fill="#EEF2FF"
          stroke="#4F46E5"
          strokeWidth="1.4"
        />
        <text x="111" y="49" textAnchor="middle" fontSize="7.5" fill="#312E81" fontFamily="monospace">
          AI Tracer
        </text>

        <rect
          x="164"
          y="10"
          width="46"
          height="22"
          rx="6"
          fill="#EFF6FF"
          stroke="#3B82F6"
          strokeWidth="1.2"
        />
        <text x="187" y="24" textAnchor="middle" fontSize="7" fill="#1E3A8A" fontFamily="monospace">
          Signals
        </text>

        <rect
          x="164"
          y="58"
          width="46"
          height="22"
          rx="6"
          fill="#F5F3FF"
          stroke="#8B7CF6"
          strokeWidth="1.2"
        />
        <text x="187" y="72" textAnchor="middle" fontSize="7" fill="#5B21B6" fontFamily="monospace">
          Tutor UI
        </text>

        <circle cx="54" cy="28" r="2.6" fill="#635BDB" className="ai-node-glow" />
        <circle cx="84" cy="46" r="2.6" fill="#7C3AED" className="ai-node-glow" />
        <circle cx="138" cy="46" r="3" fill="#4F46E5" className="ai-node-glow" />
      </svg>
    </GlassFrame>
  );
}

export function MiniMetricChartCard({ className }: { className?: string }) {
  const gradientId = useId();
  return (
    <GlassFrame className={cn('w-[198px] p-3', className)}>
      <div className="flex items-center justify-between text-[9px] font-semibold text-slate-600">
        <span>Prediction Trend</span>
        <span className="font-mono text-[#635BDB]">+18.4%</span>
      </div>
      <svg viewBox="0 0 176 64" className="mt-1.5 h-14 w-full" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#635BDB" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#635BDB" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path
          d="M6 50 Q32 42 54 34 T106 24 T168 10 L168 58 L6 58 Z"
          fill={`url(#${gradientId})`}
        />
        <path
          d="M6 50 Q32 42 54 34 T106 24 T168 10"
          stroke="#635BDB"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <rect x="18" y="42" width="7" height="14" rx="2" fill="#94A3B8" opacity="0.45" />
        <rect x="48" y="34" width="7" height="22" rx="2" fill="#3B82F6" opacity="0.55" />
        <rect x="78" y="28" width="7" height="28" rx="2" fill="#635BDB" opacity="0.6" />
        <rect x="108" y="22" width="7" height="34" rx="2" fill="#8B7CF6" opacity="0.7" />
        <rect x="138" y="16" width="7" height="40" rx="2" fill="#4F46E5" opacity="0.75" />
        <circle cx="168" cy="10" r="3.5" fill="#635BDB" className="ai-node-glow" />
      </svg>
    </GlassFrame>
  );
}

export function MiniWireframeCard({ className }: { className?: string }) {
  return (
    <GlassFrame className={cn('w-[196px] p-2.5', className)}>
      <div className="mb-2 flex items-center justify-between">
        <div className="flex gap-1">
          <span className="h-1.5 w-6 rounded-full bg-[#635BDB]/65" />
          <span className="h-1.5 w-3 rounded-full bg-slate-400/60" />
        </div>
        <span className="h-2 w-8 rounded bg-[#3B82F6]/35" />
      </div>
      <div className="grid grid-cols-12 gap-1.5">
        <div className="col-span-3 space-y-1 rounded-md border border-slate-300/60 bg-slate-100/70 p-1.5">
          <div className="h-1.5 w-full rounded bg-slate-400/65" />
          <div className="h-1.5 w-4/5 rounded bg-[#635BDB]/55" />
          <div className="h-1.5 w-full rounded bg-slate-400/50" />
          <div className="h-1.5 w-3/4 rounded bg-slate-400/50" />
        </div>
        <div className="col-span-6 space-y-1.5 rounded-md border border-slate-300/60 bg-slate-900/10 p-1.5">
          <div className="h-1.5 w-3/4 rounded bg-[#4F46E5]/65" />
          <div className="h-1.5 w-full rounded bg-slate-500/45" />
          <div className="h-1.5 w-5/6 rounded bg-[#7C3AED]/55" />
          <div className="h-1.5 w-2/3 rounded bg-slate-500/40" />
        </div>
        <div className="col-span-3 space-y-1 rounded-md border border-slate-300/60 bg-indigo-50/70 p-1.5">
          <div className="h-3 w-full rounded bg-[#635BDB]/35" />
          <div className="h-3 w-full rounded bg-[#3B82F6]/35" />
        </div>
      </div>
    </GlassFrame>
  );
}

export function CodeSymbolBadge({
  symbol,
  tone = 'indigo',
  className,
}: {
  symbol: '{}' | '</>' | '=>' | '[]' | '()';
  tone?: 'indigo' | 'blue' | 'violet' | 'slate';
  className?: string;
}) {
  const toneClasses = {
    indigo: 'border-[#635BDB]/65 bg-white/90 text-[#4F46E5]',
    blue: 'border-[#3B82F6]/65 bg-white/90 text-[#2563EB]',
    violet: 'border-[#8B7CF6]/70 bg-white/90 text-[#6D28D9]',
    slate: 'border-slate-400/75 bg-white/90 text-slate-800',
  }[tone];

  return (
    <div
      className={cn(
        'inline-flex select-none items-center justify-center rounded-xl border px-3 py-1.5 font-mono text-base font-bold tracking-tight shadow-[0_8px_22px_rgba(99,91,219,0.16)] backdrop-blur-[2px]',
        toneClasses,
        className
      )}
    >
      {symbol}
    </div>
  );
}

export function AiProcessingIndicator({ className }: { className?: string }) {
  return (
    <GlassFrame className={cn('w-[172px] p-2.5', className)}>
      <div className="flex items-center gap-2.5">
        <div className="relative grid h-8 w-8 shrink-0 place-items-center">
          <span className="ai-node-glow absolute inset-0 rounded-full bg-[#635BDB]/25" />
          <span className="h-3 w-3 rounded-full bg-[#635BDB]" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between text-[9px] font-semibold text-slate-700">
            <span>AI Graph Sync</span>
            <span className="font-mono text-[#635BDB]">LIVE</span>
          </div>
          <svg viewBox="0 0 100 16" className="h-3.5 w-full" fill="none" aria-hidden="true">
            <path
              d="M4 8 L32 8 L48 3 L66 13 L94 8"
              stroke="#635BDB"
              strokeWidth="1.4"
              strokeDasharray="3 3"
              className="svg-dash-flow"
            />
            <circle cx="4" cy="8" r="2.2" fill="#3B82F6" className="ai-node-glow" />
            <circle cx="48" cy="3" r="2.2" fill="#7C3AED" className="ai-node-glow" />
            <circle cx="94" cy="8" r="2.5" fill="#635BDB" className="ai-node-glow" />
          </svg>
        </div>
      </div>
    </GlassFrame>
  );
}

export function AiConstellationOverlay({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 280"
      className={cn('pointer-events-none select-none', className)}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M36 54 Q118 20 186 78 T340 52 M48 214 Q148 168 238 224 T384 178 M186 78 L238 224"
        stroke="#635BDB"
        strokeWidth="1.8"
        strokeDasharray="6 6"
        className="svg-dash-flow"
      />
      <circle cx="36" cy="54" r="4.5" fill="#635BDB" className="ai-node-glow" />
      <circle cx="186" cy="78" r="5.5" fill="#7C3AED" className="ai-node-glow" />
      <circle cx="340" cy="52" r="4" fill="#3B82F6" className="ai-node-glow" />
      <circle cx="48" cy="214" r="4" fill="#3B82F6" className="ai-node-glow" />
      <circle cx="238" cy="224" r="5" fill="#635BDB" className="ai-node-glow" />
      <circle cx="384" cy="178" r="4.5" fill="#7C3AED" className="ai-node-glow" />
    </svg>
  );
}
