import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Eye, History as HistoryIcon, Search } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { useAppStore } from '../../store/useAppStore';
import type { SessionHistoryItem } from '../../types/domain';
import { formatRelativeDate } from '../../utils/format';
import { cn } from '../../utils/cn';

const KIND_FILTERS = ['All', 'Playground', 'Prediction', 'Bug Replay', 'Simulator'] as const;

export function HistoryPage() {
  const sessions = useAppStore((s) => s.sessions);

  const [kindFilter, setKindFilter] = useState<(typeof KIND_FILTERS)[number]>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Completed' | 'Runtime Error' | 'Simulated'>('All');
  const [query, setQuery] = useState('');
  const [selectedSession, setSelectedSession] = useState<SessionHistoryItem | null>(null);

  const filtered = sessions.filter((item) => {
    const matchKind = kindFilter === 'All' || item.kind === kindFilter;
    const matchStatus = statusFilter === 'All' || item.executionStatus === statusFilter;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.kind.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q);
    return matchKind && matchStatus && matchQuery;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Saved Practice Log"
        title="Session History"
        description="Review previous playground sessions, prediction outcomes, and execution states."
      />

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {KIND_FILTERS.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setKindFilter(kind)}
              className={cn(
                'rounded-[10px] px-3 py-1.5 text-xs font-semibold transition-colors',
                kindFilter === kind
                  ? 'bg-[#635BDB] text-white'
                  : 'bg-[#F8FAFC] text-[#64748B] hover:bg-[#EEF0FF] hover:text-[#635BDB]'
              )}
            >
              {kind}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by execution status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-9 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#172033]"
          >
            <option value="All">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Simulated">Simulated</option>
            <option value="Runtime Error">Runtime Error</option>
          </select>

          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sessions…"
              aria-label="Search session history"
              className="h-9 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#172033] outline-none focus:border-[#635BDB] focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* Table / List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<HistoryIcon className="h-5 w-5" />}
          title="No matching coding sessions"
          description="Try clearing filters or save a new session from the Code Playground."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setKindFilter('All');
                setStatusFilter('All');
                setQuery('');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-white shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  <th className="px-4 py-3">Session</th>
                  <th className="px-4 py-3">Language</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Prediction Result</th>
                  <th className="px-4 py-3">Execution Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#172033]">{item.title}</p>
                      <p className="text-[11px] text-[#64748B]">{item.kind}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="default">{item.language}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-[#64748B]">
                      {formatRelativeDate(item.date)}
                    </td>
                    <td className="px-4 py-3.5">
                      {item.predictionResult ? (
                        <Badge
                          variant={
                            item.predictionResult === 'Correct'
                              ? 'success'
                              : item.predictionResult === 'Incorrect'
                              ? 'warning'
                              : 'default'
                          }
                        >
                          {item.predictionResult}
                        </Badge>
                      ) : (
                        <span className="text-[#64748B]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          item.executionStatus === 'Runtime Error' ? 'danger' : 'success'
                        }
                      >
                        {item.executionStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedSession(item)}
                        >
                          <Eye className="h-3.5 w-3.5" /> View Session
                        </Button>
                        {item.traceId && (
                          <Link
                            to={`/visualizer/${item.traceId}`}
                            className="inline-flex h-8 items-center gap-1 rounded-[10px] bg-[#EEF0FF] px-2.5 text-xs font-semibold text-[#635BDB] hover:bg-[#E2E5FF]"
                          >
                            <Activity className="h-3.5 w-3.5" /> Replay
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(selectedSession)}
        onClose={() => setSelectedSession(null)}
        title={selectedSession?.title || 'Session Detail'}
        description={
          selectedSession
            ? `${selectedSession.kind} · ${selectedSession.language} · ${formatRelativeDate(
                selectedSession.date
              )}`
            : undefined
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setSelectedSession(null)}>
              Close
            </Button>
            {selectedSession?.traceId && (
              <Link
                to={`/visualizer/${selectedSession.traceId}`}
                className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#635BDB] px-4 text-sm font-semibold text-white hover:bg-[#5249C9]"
              >
                <Activity className="h-4 w-4" /> Open in Visualizer
              </Link>
            )}
          </>
        }
      >
        {selectedSession && (
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#64748B]">Code Snapshot</p>
              <pre className="overflow-x-auto rounded-[10px] bg-[#111827] p-3.5 font-mono text-xs text-slate-200">
                <code>{selectedSession.code}</code>
              </pre>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#64748B]">Recorded Output</p>
              <pre className="overflow-x-auto rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 font-mono text-xs text-[#172033]">
                {selectedSession.output}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
