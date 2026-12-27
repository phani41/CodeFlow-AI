import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { cn } from '../../utils/cn';
import {
  AiConstellationOverlay,
  AiProcessingIndicator,
  CodeSymbolBadge,
  MiniCodeWindow,
  MiniFlowchartCard,
  MiniMetricChartCard,
  MiniTerminalWindow,
  MiniWireframeCard,
  MiniWorkflowDiagram,
} from './FloatingDevPrimitives';

type DriftDirection = 'lr' | 'rl' | 'tb' | 'bt' | 'tlbr' | 'bltr' | 'trbl' | 'brtl';

/**
 * Single uniform opacity shared by every floating element across the website.
 */
const UNIFORM_FLOAT_OPACITY_CLASS = 'opacity-[0.22]';

interface FloatingNodeProps {
  direction: DriftDirection;
  durationSec: number;
  delaySec: number;
  laneX?: string;
  laneY?: string;
  offsetX?: string;
  offsetY?: string;
  className?: string;
  children: ReactNode;
}

function FloatingNode({
  direction,
  durationSec,
  delaySec,
  laneX,
  laneY,
  offsetX,
  offsetY,
  className,
  children,
}: FloatingNodeProps) {
  const dirClass = `float-drift-${direction}`;

  const style = {
    '--float-duration': `${durationSec}s`,
    '--float-delay': `${delaySec}s`,
    ...(laneX ? { '--lane-x': laneX } : {}),
    ...(laneY ? { '--lane-y': laneY } : {}),
    ...(offsetX ? { '--offset-x': offsetX } : {}),
    ...(offsetY ? { '--offset-y': offsetY } : {}),
  } as CSSProperties;

  return (
    <div
      className={cn(
        'pointer-events-none absolute left-0 top-0 select-none',
        UNIFORM_FLOAT_OPACITY_CLASS,
        className
      )}
    >
      <div className={dirClass} style={style}>
        {children}
      </div>
    </div>
  );
}

export interface FloatingDevBackgroundProps {
  className?: string;
}

/**
 * Full-screen continuous ambient developer background mounted globally across the website.
 * Elements glide seamlessly in all 8 horizontal, vertical, and diagonal directions across edges
 * and center without bouncing back, maintaining one uniform opacity and subtle desktop parallax.
 */
export function FloatingDevBackground({ className }: FloatingDevBackgroundProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches;

    if (prefersReducedMotion || !finePointer) {
      return;
    }

    let pendingFrame = 0;
    let targetX = 0;
    let targetY = 0;

    const commitCoords = () => {
      pendingFrame = 0;
      el.style.setProperty('--mx', targetX.toFixed(3));
      el.style.setProperty('--my', targetY.toFixed(3));
    };

    const handleMouseMove = (event: MouseEvent) => {
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      targetX = (event.clientX / vw - 0.5) * 2;
      targetY = (event.clientY / vh - 0.5) * 2;

      if (!pendingFrame) {
        pendingFrame = window.requestAnimationFrame(commitCoords);
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (pendingFrame) {
        window.cancelAnimationFrame(pendingFrame);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
    >
      {/* Subtle architectural dot matrix & soft radial ambient lighting */}
      <div className="auth-dot-grid absolute inset-0 opacity-55" />
      <div className="absolute left-1/2 top-[-6%] h-80 w-full max-w-[680px] -translate-x-1/2 rounded-full bg-[#635BDB]/[0.08] blur-3xl" />
      <div className="absolute bottom-[-6%] left-1/2 h-72 w-full max-w-[540px] -translate-x-1/2 rounded-full bg-[#8B7CF6]/[0.07] blur-3xl" />
      <div className="absolute left-[10%] top-[36%] h-72 w-72 rounded-full bg-[#3B82F6]/[0.06] blur-3xl" />
      <div className="absolute right-[10%] top-[28%] h-72 w-72 rounded-full bg-[#8B7CF6]/[0.06] blur-3xl" />

      {/* PLANE A: Slow parallax plane — constellations, wireframes, indicators, symbols */}
      <div
        className="parallax-layer absolute inset-0"
        style={{
          transform: 'translate3d(calc(var(--mx, 0) * -14px), calc(var(--my, 0) * -10px), 0)',
        }}
      >
        <FloatingNode
          direction="lr"
          durationSec={48}
          delaySec={-14}
          laneY="10vh"
          className="hidden md:block"
        >
          <AiConstellationOverlay className="w-[340px]" />
        </FloatingNode>

        <FloatingNode
          direction="rl"
          durationSec={52}
          delaySec={-28}
          laneY="58vh"
          className="hidden md:block"
        >
          <AiConstellationOverlay className="w-[340px]" />
        </FloatingNode>

        <FloatingNode
          direction="bltr"
          durationSec={40}
          delaySec={-24}
          offsetX="-12vw"
          offsetY="4vh"
        >
          <AiProcessingIndicator />
        </FloatingNode>

        <FloatingNode
          direction="trbl"
          durationSec={42}
          delaySec={-15}
          offsetX="10vw"
          offsetY="8vh"
          className="hidden sm:block"
        >
          <MiniWireframeCard />
        </FloatingNode>

        <FloatingNode direction="rl" durationSec={30} delaySec={-19} laneY="18vh">
          <CodeSymbolBadge symbol="{}" tone="indigo" />
        </FloatingNode>

        <FloatingNode direction="tb" durationSec={34} delaySec={-12} laneX="38vw">
          <CodeSymbolBadge symbol="()" tone="slate" />
        </FloatingNode>
      </div>

      {/* PLANE B: Mid-depth parallax plane — workflows, flowchart, TS/React windows, chart */}
      <div
        className="parallax-layer absolute inset-0"
        style={{
          transform: 'translate3d(calc(var(--mx, 0) * 18px), calc(var(--my, 0) * 13px), 0)',
        }}
      >
        <FloatingNode
          direction="tlbr"
          durationSec={44}
          delaySec={-16}
          offsetX="-18vw"
          offsetY="6vh"
          className="hidden sm:block"
        >
          <MiniWorkflowDiagram />
        </FloatingNode>

        <FloatingNode
          direction="brtl"
          durationSec={42}
          delaySec={-14}
          offsetX="18vw"
          offsetY="-10vh"
          className="hidden sm:block"
        >
          <MiniFlowchartCard />
        </FloatingNode>

        <FloatingNode
          direction="lr"
          durationSec={44}
          delaySec={-29}
          laneY="44vh"
          className="hidden md:block"
        >
          <MiniCodeWindow language="react" />
        </FloatingNode>

        <FloatingNode
          direction="bt"
          durationSec={38}
          delaySec={-20}
          laneX="76vw"
          className="hidden md:block"
        >
          <MiniCodeWindow language="typescript" />
        </FloatingNode>

        <FloatingNode
          direction="rl"
          durationSec={39}
          delaySec={-11}
          laneY="74vh"
          className="hidden sm:block"
        >
          <MiniMetricChartCard />
        </FloatingNode>
      </div>

      {/* PLANE C: Near parallax plane — JS & Python editors, terminal, crisp code glyphs */}
      <div
        className="parallax-layer absolute inset-0"
        style={{
          transform: 'translate3d(calc(var(--mx, 0) * 28px), calc(var(--my, 0) * 20px), 0)',
        }}
      >
        <FloatingNode
          direction="lr"
          durationSec={36}
          delaySec={-9}
          laneY="12vh"
          className="hidden sm:block"
        >
          <MiniCodeWindow language="javascript" />
        </FloatingNode>

        <FloatingNode
          direction="tb"
          durationSec={40}
          delaySec={-24}
          laneX="82vw"
          className="hidden sm:block"
        >
          <MiniCodeWindow language="python" />
        </FloatingNode>

        <FloatingNode
          direction="bltr"
          durationSec={41}
          delaySec={-12}
          offsetX="-8vw"
          offsetY="-4vh"
          className="hidden md:block"
        >
          <MiniTerminalWindow />
        </FloatingNode>

        <FloatingNode direction="bt" durationSec={30} delaySec={-17} laneX="56vw">
          <CodeSymbolBadge symbol="</>" tone="violet" />
        </FloatingNode>

        <FloatingNode direction="tlbr" durationSec={32} delaySec={-21} offsetX="24vw" offsetY="-14vh">
          <CodeSymbolBadge symbol="=>" tone="blue" />
        </FloatingNode>

        <FloatingNode direction="lr" durationSec={33} delaySec={-23} laneY="82vh">
          <CodeSymbolBadge symbol="[]" tone="indigo" />
        </FloatingNode>
      </div>
    </div>
  );
}
