import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, Check, Copy, Search } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { aiLearningService } from '../../services/mockServices';
import { useAppStore } from '../../store/useAppStore';
import type { KnowledgeResource } from '../../types/domain';
import { cn } from '../../utils/cn';

const RESOURCE_CATEGORIES = [
  'All',
  'Fundamentals',
  'Control Flow',
  'Functions',
  'Data Structures',
  'Debugging',
] as const;

export function KnowledgeBasePage() {
  const resources = aiLearningService.getKnowledgeResources();
  const notify = useAppStore((s) => s.notify);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof RESOURCE_CATEGORIES)[number]>('All');
  const [selectedResource, setSelectedResource] = useState<KnowledgeResource | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = resources.filter((item) => {
    const matchCategory = category === 'All' || item.category === category;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      `${item.title} ${item.summary} ${item.explanation} ${item.commonMistake}`
        .toLowerCase()
        .includes(q);
    return matchCategory && matchQuery;
  });

  const handleCopy = async (id: string, example: string) => {
    try {
      await navigator.clipboard.writeText(example);
    } catch {
      // ignore clipboard errors in restricted environments
    }
    setCopiedId(id);
    notify('Copied code example to clipboard.');
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Curated Programming Notes"
        title="Knowledge Base"
        description="Search core JavaScript concepts, review runnable examples, spot common mistakes, and explore related ideas."
      />

      {/* Search & Category Filters */}
      <div className="flex flex-col gap-3 rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {RESOURCE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                'rounded-[10px] px-3 py-1.5 text-xs font-semibold transition-colors',
                category === cat
                  ? 'bg-[#635BDB] text-white'
                  : 'bg-[#F8FAFC] text-[#64748B] hover:bg-[#EEF0FF] hover:text-[#635BDB]'
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search loops, truthiness, recursion…"
            aria-label="Search knowledge base"
            className="h-9 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#172033] outline-none focus:border-[#635BDB] focus:bg-white"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No matching resources found"
          description="Try another search term or switch back to All categories."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCategory('All');
                setQuery('');
              }}
            >
              Clear Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="primary">{item.category}</Badge>
                  <button
                    type="button"
                    onClick={() => setSelectedResource(item)}
                    className="text-xs font-semibold text-[#635BDB] hover:underline"
                  >
                    Read full note
                  </button>
                </div>

                <h2 className="mt-3 text-base font-bold text-[#172033]">{item.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{item.summary}</p>

                <div className="relative mt-3 overflow-hidden rounded-[10px] bg-[#111827] p-3.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, item.example)}
                    aria-label={`Copy example for ${item.title}`}
                    className="absolute right-2.5 top-2.5 rounded-md bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-300 hover:bg-slate-700"
                  >
                    {copiedId === item.id ? (
                      <span className="inline-flex items-center gap-1 text-[#16A37A]">
                        <Check className="h-3 w-3" /> Copied
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Copy className="h-3 w-3" /> Copy
                      </span>
                    )}
                  </button>
                  <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-slate-200">
                    <code>{item.example}</code>
                  </pre>
                </div>

                <div className="mt-3 rounded-[10px] border border-amber-200 bg-amber-50/70 p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5" /> Common Mistake
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-amber-900">
                    {item.commonMistake}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[#64748B]">Related:</span>
                  {item.relatedIds.map((relId) => {
                    const rel = resources.find((r) => r.id === relId);
                    if (!rel) return null;
                    return (
                      <button
                        key={relId}
                        type="button"
                        onClick={() => setSelectedResource(rel)}
                        className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-medium text-[#172033] hover:bg-[#EEF0FF] hover:text-[#635BDB]"
                      >
                        {rel.title.split(' (')[0]}
                      </button>
                    );
                  })}
                </div>

                <Link
                  to="/ai-tutor"
                  className="text-xs font-semibold text-[#635BDB] hover:underline"
                >
                  Ask AI Tutor →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selectedResource)}
        onClose={() => setSelectedResource(null)}
        title={selectedResource?.title || ''}
        description={selectedResource?.category}
        footer={
          <>
            <Button variant="outline" onClick={() => setSelectedResource(null)}>
              Close
            </Button>
            <Link
              to="/playground"
              className="inline-flex h-10 items-center rounded-[10px] bg-[#635BDB] px-4 text-sm font-semibold text-white hover:bg-[#5249C9]"
            >
              Try in Playground
            </Link>
          </>
        }
      >
        {selectedResource && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[#172033]">
              {selectedResource.explanation}
            </p>
            <pre className="overflow-x-auto rounded-[10px] bg-[#111827] p-3.5 font-mono text-xs text-slate-200">
              <code>{selectedResource.example}</code>
            </pre>
            <div className="rounded-[10px] border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Watch out:</strong> {selectedResource.commonMistake}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
