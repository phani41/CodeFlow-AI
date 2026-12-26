import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';

interface ExecutionControlsProps {
  currentStep: number;
  totalSteps: number;
  playing: boolean;
  speedMs: number;
  onFirst: () => void;
  onPrev: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onLast: () => void;
  onRestart: () => void;
  onSpeedChange: (ms: number) => void;
  onSeek: (stepIndex: number) => void;
}

export function ExecutionControls({
  currentStep,
  totalSteps,
  playing,
  speedMs,
  onFirst,
  onPrev,
  onTogglePlay,
  onNext,
  onLast,
  onRestart,
  onSpeedChange,
  onSeek,
}: ExecutionControlsProps) {
  const maxIndex = Math.max(0, totalSteps - 1);

  return (
    <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#EEF0FF] px-3 py-1 text-xs font-bold text-[#635BDB]">
            Step {currentStep + 1} of {totalSteps}
          </span>
          <span className="text-xs text-[#64748B]">
            Use controls or slider to inspect each state
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onFirst}
            disabled={currentStep === 0}
            aria-label="First step"
            title="First step"
            className="grid h-9 w-9 place-items-center rounded-[10px] border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F8FAFC] disabled:opacity-40"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onPrev}
            disabled={currentStep === 0}
            aria-label="Previous step"
            title="Previous step"
            className="grid h-9 w-9 place-items-center rounded-[10px] border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F8FAFC] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={playing ? 'Pause replay' : 'Play replay'}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#635BDB] px-3.5 text-xs font-semibold text-white hover:bg-[#5249C9]"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={currentStep >= maxIndex}
            aria-label="Next step"
            title="Next step"
            className="grid h-9 w-9 place-items-center rounded-[10px] border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F8FAFC] disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onLast}
            disabled={currentStep >= maxIndex}
            aria-label="Last step"
            title="Last step"
            className="grid h-9 w-9 place-items-center rounded-[10px] border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F8FAFC] disabled:opacity-40"
          >
            <SkipForward className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onRestart}
            aria-label="Restart"
            title="Restart"
            className="grid h-9 w-9 place-items-center rounded-[10px] border border-[#E5E7EB] bg-white text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <select
            aria-label="Playback speed"
            value={speedMs}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            className="ml-1 h-9 rounded-[10px] border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#172033] outline-none focus:border-[#635BDB]"
          >
            <option value={1400}>0.5x Slow</option>
            <option value={850}>1x Normal</option>
            <option value={500}>1.5x Fast</option>
            <option value={260}>2x Rapid</option>
          </select>
        </div>
      </div>

      <div className="mt-3">
        <input
          type="range"
          min={0}
          max={maxIndex}
          value={currentStep}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Execution step slider"
          className="w-full cursor-pointer accent-[#635BDB]"
        />
      </div>
    </div>
  );
}
