import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, GitBranch, History as HistoryIcon, Loader2, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { Modal } from '../../components/ui/Modal';
import { useAppStore } from '../../store/useAppStore';
import type { SessionHistoryItem } from '../../types/domain';
import { formatRelativeDate } from '../../utils/format';

export function HistoryPage() {
  const sessions = useAppStore((s) => s.sessions);
  const sessionsHasMore = useAppStore((s) => s.sessionsHasMore);
  const sessionsNextCursor = useAppStore((s) => s.sessionsNextCursor);
  const loadingSessions = useAppStore((s) => Boolean(s.loading.sessions));
  const sessionsError = useAppStore((s) => s.errors.sessions);
  const fetchSessions = useAppStore((s) => s.fetchSessions);
  const deleteSession = useAppStore((s) => s.deleteSession);
  const setPlaygroundDraft = useAppStore((s) => s.setPlaygroundDraft);
  const notify = useAppStore((s) => s.notify);

  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [inspected, setInspected] = useState<SessionHistoryItem | null>(null);

  useEffect(() => {
    void fetchSessions({
      kind: kindFilter,
      executionStatus: statusFilter,
      q: search,
    });
  }, [fetchSessions, kindFilter, statusFilter, search]);

  const filtered = useMemo(() => {
    return sessions.filter((s) => {
      const kindOk = kindFilter === 'All' || s.kind === kindFilter;
      const statusOk = statusFilter === 'All' || s.executionStatus === statusFilter;
      const q = search.trim().toLowerCase();
      const textOk =
        !q ||
        `${s.title} ${s.code} ${s.language} ${s.kind}`.toLowerCase().includes(q);
      return kindOk && statusOk && textOk;
    });
  }, [sessions, kindFilter, statusFilter, search]);

  const handleDelete = async (id: string) => {
    try {
      await deleteSession(id);
      if (inspected?.id === id) setInspected(null);
      notify('Coding session deleted.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete session.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Recorded Practice Log"
        title="History"
        description="Search past coding runs, prediction checks, and stored execution traces."
      />

      {sessionsError && (
        <ApiErrorBanner
          message={sessionsError}
          onRetry={() => void fetchSessions()}
        />
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by mode"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="h-9 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#172033]"
          >
            <option value="All">All Modes</option>
            <option value="Playground">Playground</option>
            <option value="Prediction">Prediction</option>
            <option value="Bug Replay">Bug Replay</option>
            <option value="Simulator">Simulator</option>
          </select>

          <select
            aria-label="Filter by execution status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#172033]"
          >
            <option value="All">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Runtime Error">Runtime Error</option>
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter sessions…"
            className="h-9 w-full rounded-[10px] border border-[#E5E7EB] bg-white pl-9 pr-3 text-xs outline-none focus:border-[#635BDB]"
          />
        </div>
      </div>

      {loadingSessions && sessions.length === 0 ? (
        <LoadingSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<HistoryIcon className="h-5 w-5" />}
          title="No coding sessions yet"
          description="Execute code in the Playground, Simulator, Bug Replay, or Predict Output to log persistent session history."
          action={
            <Link to="/playground">
              <Button size="sm">Open Playground</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-white shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Session</th>
                    <th className="px-4 py-3 font-semibold">Language</th>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Prediction</th>
                    <th className="px-4 py-3 font-semibold">Execution</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {filtered.map((item) => {
                    const traceId =
                      (item.metadata && typeof item.metadata.traceId === 'string'
                        ? item.metadata.traceId
                        : undefined) || item.traceId;
                    return (
                      <tr key={item.id} className="hover:bg-[#F8FAFC]/80">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#172033]">{item.title}</div>
                          <div className="text-[11px] text-[#64748B]">{item.kind}</div>
                        </td>
                        <td className="px-4 py-3 text-[#64748B]">{item.language}</td>
                        <td className="px-4 py-3 text-[#64748B]">
                          {formatRelativeDate(item.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              item.predictionResult === 'Correct'
                                ? 'success'
                                : item.predictionResult === 'Incorrect'
                                ? 'danger'
                                : 'default'
                            }
                          >
                            {item.predictionResult || 'Not Predicted'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={item.executionStatus === 'Completed' ? 'success' : 'warning'}>
                            {item.executionStatus}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setInspected(item)}
                            >
                              <Eye className="h-3.5 w-3.5" /> View
                            </Button>
                            {traceId && (
                              <Link to={`/visualizer/${traceId}`}>
                                <Button size="sm" variant="secondary">
                                  <GitBranch className="h-3.5 w-3.5" /> Trace
                                </Button>
                              </Link>
                            )}
                            <button
                              type="button"
                              aria-label={`Delete ${item.title}`}
                              onClick={() => void handleDelete(item.id)}
                              className="rounded p-1.5 text-[#64748B] hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {sessionsHasMore && sessionsNextCursor && (
            <div className="flex justify-center">
              <Button
                variant="outline"
                size="sm"
                disabled={loadingSessions}
                onClick={() =>
                  void fetchSessions({
                    cursor: sessionsNextCursor,
                    append: true,
                    kind: kindFilter,
                    executionStatus: statusFilter,
                    q: search,
                  })
                }
              >
                {loadingSessions ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Load Older Sessions
              </Button>
            </div>
          )}
        </div>
      )}

      <Modal
        open={Boolean(inspected)}
        onClose={() => setInspected(null)}
        title={inspected?.title || 'Session Detail'}
        description={
          inspected ? `${inspected.kind} · ${inspected.language} · ${formatRelativeDate(inspected.createdAt)}` : ''
        }
        footer={
          inspected && (
            <>
              <Button variant="outline" onClick={() => setInspected(null)}>
                Close
              </Button>
              <Link
                to="/playground"
                onClick={() => {
                  setPlaygroundDraft(inspected.code, inspected.title);
                  setInspected(null);
                }}
              >
                <Button>Load in Playground</Button>
              </Link>
            </>
          )
        }
      >
        {inspected && (
          <div className="space-y-3">
            <pre className="overflow-x-auto rounded-[10px] bg-[#111827] p-3 font-mono text-xs text-slate-200">
              <code>{inspected.code}</code>
            </pre>
            <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 font-mono text-xs text-[#172033]">
              <strong>Output:</strong> {inspected.output || inspected.errorMessage || '(none)'}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
