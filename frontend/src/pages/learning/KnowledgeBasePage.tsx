import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { useAppStore } from '../../store/useAppStore';

const CATEGORIES = [
  'All',
  'Fundamentals',
  'Control Flow',
  'Functions',
  'Data Structures',
  'Debugging',
] as const;

export function KnowledgeBasePage() {
  const resources = useAppStore((s) => s.resources);
  const loadingResources = useAppStore((s) => Boolean(s.loading.resources));
  const resourcesError = useAppStore((s) => s.errors.resources);
  const fetchResources = useAppStore((s) => s.fetchResources);

  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [query, setQuery] = useState('');
  const [selectedSlugOrId, setSelectedSlugOrId] = useState<string>('');

  useEffect(() => {
    void fetchResources();
  }, [fetchResources]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources.filter((r) => {
      const catOk = category === 'All' || r.category === category;
      const textOk =
        !q ||
        `${r.title} ${r.summary} ${r.explanation} ${r.commonMistake}`.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [resources, category, query]);

  const active =
    resources.find((r) => r.id === selectedSlugOrId || r.slug === selectedSlugOrId) || filtered[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Concept Explanations"
        title="Knowledge Base"
        description="Search programming concepts, annotated code examples, and common mistakes stored in the curriculum catalog."
      />

      {resourcesError && (
        <ApiErrorBanner message={resourcesError} onRetry={() => void fetchResources()} />
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-[10px] border px-3 py-1.5 text-xs font-semibold transition-colors ${
                category === cat
                  ? 'border-[#635BDB] bg-[#EEF0FF] text-[#635BDB]'
                  : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#172033]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search concepts…"
            className="h-9 w-full rounded-[10px] border border-[#E5E7EB] bg-white pl-9 pr-3 text-xs outline-none focus:border-[#635BDB]"
          />
        </div>
      </div>

      {loadingResources && resources.length === 0 ? (
        <LoadingSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No matching resources found"
          description="Try clearing your search query or choosing a different category filter."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-5">
            {filtered.map((res) => {
              const isSelected = res.id === active?.id;
              return (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => setSelectedSlugOrId(res.slug || res.id)}
                  className={`w-full rounded-[12px] border p-4 text-left transition-all ${
                    isSelected
                      ? 'border-[#635BDB] bg-[#EEF0FF]/70 shadow-card'
                      : 'border-[#E5E7EB] bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#172033]">{res.title}</h3>
                    <Badge variant="default">{res.category}</Badge>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{res.summary}</p>
                </button>
              );
            })}
          </div>

          {active && (
            <article className="space-y-5 rounded-[12px] border border-[#E5E7EB] bg-white p-6 shadow-card lg:col-span-7">
              <div>
                <Badge variant="primary">{active.category}</Badge>
                <h2 className="mt-2 text-xl font-bold text-[#172033]">{active.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{active.explanation}</p>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Code Example
                </p>
                <pre className="overflow-x-auto rounded-[10px] bg-[#111827] p-4 font-mono text-xs leading-relaxed text-slate-200">
                  <code>{active.example}</code>
                </pre>
              </div>

              <div className="rounded-[10px] border border-amber-200 bg-amber-50/70 p-4">
                <p className="text-xs font-bold text-amber-800">Common Mistake</p>
                <p className="mt-1 text-xs leading-relaxed text-amber-900">
                  {active.commonMistake}
                </p>
              </div>

              {active.relatedIds.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    Related Concepts
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {active.relatedIds.map((relId) => {
                      const rel = resources.find((r) => r.slug === relId || r.id === relId);
                      if (!rel) return null;
                      return (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => setSelectedSlugOrId(rel.slug || rel.id)}
                          className="rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#635BDB] hover:border-[#635BDB]"
                        >
                          {rel.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </article>
          )}
        </div>
      )}
    </div>
  );
}
