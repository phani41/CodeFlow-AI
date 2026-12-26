import { useMemo } from 'react';
import {
  Background,
  Controls,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import type { TraceStep } from '../../types/domain';

interface ExecutionFlowGraphProps {
  steps: TraceStep[];
  activeIndex: number;
  onSelectStep: (index: number) => void;
}

export function ExecutionFlowGraph({
  steps,
  activeIndex,
  onSelectStep,
}: ExecutionFlowGraphProps) {
  const { nodes, edges } = useMemo(() => {
    const flowNodes: Node[] = steps.map((step, idx) => {
      const isActive = idx === activeIndex;
      const isVisited = idx < activeIndex;

      return {
        id: `step-${step.step}`,
        position: { x: idx * 205, y: idx % 2 === 0 ? 32 : 112 },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: {
          label: (
            <div className="text-left">
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wide">
                <span className={isActive ? 'text-[#635BDB]' : 'text-[#64748B]'}>
                  Step {step.step} · L{step.line}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-600">
                  {step.kind}
                </span>
              </div>
              <div className="mt-1 truncate text-xs font-semibold text-[#172033]">
                {step.label}
              </div>
            </div>
          ),
        },
        style: {
          width: 180,
          borderRadius: 12,
          padding: '8px 10px',
          background: isActive ? '#EEF0FF' : isVisited ? '#FFFFFF' : '#F8FAFC',
          border: isActive
            ? '2px solid #635BDB'
            : isVisited
            ? '1px solid #8B7CF6'
            : '1px solid #E5E7EB',
          boxShadow: isActive
            ? '0 6px 18px rgba(99, 91, 219, 0.22)'
            : '0 2px 6px rgba(15, 23, 42, 0.04)',
          cursor: 'pointer',
        },
      };
    });

    const flowEdges: Edge[] = steps.slice(0, -1).map((step, idx) => {
      const reached = idx < activeIndex;
      return {
        id: `e-${step.step}-${steps[idx + 1].step}`,
        source: `step-${step.step}`,
        target: `step-${steps[idx + 1].step}`,
        animated: idx === activeIndex - 1,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: reached ? '#635BDB' : '#CBD5E1',
        },
        style: {
          stroke: reached ? '#635BDB' : '#CBD5E1',
          strokeWidth: reached ? 2 : 1.5,
        },
      };
    });

    return { nodes: flowNodes, edges: flowEdges };
  }, [steps, activeIndex]);

  return (
    <div className="h-[250px] w-full overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-[#F8FAFC]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        onNodeClick={(_event, node) => {
          const stepNum = Number(node.id.replace('step-', ''));
          if (!Number.isNaN(stepNum) && stepNum >= 1) {
            onSelectStep(stepNum - 1);
          }
        }}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#E2E8F0" gap={18} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
