import { useState } from 'react';
import { BrainCircuit, Search, Sparkles } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { MisconceptionCard } from '../../features/misconceptions/MisconceptionCard';
import { useAppStore } from '../../store/useAppStore';
import type { MisconceptionCategory } from '../../types/domain';
import { cn } from '../../utils/cn';

const CATEGORIES: Array<{ id: 'all' | MisconceptionCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'loops', label: 'Loops' },
  { id: 'variables', label: 'Variables' },
  { id: 'conditions', label: 'Conditions' },
  { id: 'functions', label: 'Functions' },
  { id: 'arrays', label: 'Arrays' },
];

export function MisconceptionsPage() {
  const misconceptions = useAppStore((s) => s.misconceptions);
  const updateStatus = useAppStore((s) => s.updateMisconceptionStatus);
  const notify = useAppStore((s) => s.notify);

  const [category, setCategory] = useState<'all' | MisconceptionCategory>('all');
  const [query, setQuery] = useState('');
  const [scanning, setScanning] = useState(false);

  const filtered = misconceptions.filter((item) => {
    const matchCategory = category === 'all' || item.category === category;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchCategory && matchQuery;
  });

  const handleScan = () => {
    setScanning(true);
    window.setTimeout(() => {
      setScanning(false);
      notify('Reviewed demo attempts — misconception signals are up to date.', 'info');
    }, 650);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Evidence-Based Signals"
        title="Misconception Detector"
        description="Inspect recurring reasoning gaps gathered across sample prediction attempts and bug replays."
        action={
          <Button onClick={handleScan} disabled={scanning}>
            <Sparkles className="h-4 w-4" />
            {scanning ? 'Analyzing Attempts…' : 'Analyze Recent Attempts'}
          </Button>
        }
      />

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={cn(
                'rounded-[10px] px-3 py-1.5 text-xs font-semibold transition-colors',
                category === cat.id
                  ? 'bg-[#635BDB] text-white'
                  : 'bg-[#F8FAFC] text-[#64748B] hover:bg-[#EEF0FF] hover:text-[#635BDB]'
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search misconceptions…"
            aria-label="Search misconceptions"
            className="h-9 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#172033] outline-none focus:border-[#635BDB] focus:bg-white"
          />
        </div>
      </div>

      {scanning ? (
        <LoadingSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BrainCircuit className="h-5 w-5" />}
          title="No matching misconceptions"
          description="Try clearing your search query or switching back to All categories."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCategory('all');
                setQuery('');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filtered.map((item) => (
            <MisconceptionCard
              key={item.id}
              item={item}
              onStatusChange={(id, status) => {
                updateStatus(id, status);
                notify(`Updated status to "${status}".`);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
