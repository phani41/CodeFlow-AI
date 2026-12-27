import { Link } from 'react-router-dom';
import { ArrowRight, BrainCircuit, Repeat } from 'lucide-react';
import type { MisconceptionItem } from '../../types/domain';
import { Badge } from '../../components/ui/Badge';

interface MisconceptionCardProps {
  item: MisconceptionItem;
  onStatusChange: (id: string, status: MisconceptionItem['status']) => void;
}

export function MisconceptionCard({ item, onStatusChange }: MisconceptionCardProps) {
  const severityVariant =
    item.severity === 'High' ? 'danger' : item.severity === 'Moderate' ? 'warning' : 'default';
  const statusVariant =
    item.status === 'Resolved' ? 'success' : item.status === 'Improving' ? 'primary' : 'warning';

  return (
    <article className="flex flex-col justify-between rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
              <BrainCircuit className="h-4 w-4" />
            </span>
            <Badge variant="secondary" className="capitalize">
              {item.category}
            </Badge>
            <Badge variant={severityVariant}>{item.severity} severity</Badge>
          </div>
          <Badge variant={statusVariant}>{item.status}</Badge>
        </div>

        <h3 className="mt-3 text-base font-bold text-[#172033]">{item.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{item.description}</p>

        <div className="mt-4 space-y-2.5">
          {item.evidence.map((ev, index) => (
            <div
              key={`${ev.attemptTitle}-${index}`}
              className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs"
            >
              <div className="flex items-center justify-between font-semibold text-[#172033]">
                <span>Attempt: {ev.attemptTitle || 'Recorded attempt'}</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                  <Repeat className="h-3 w-3" /> {item.frequency}× observed
                </span>
              </div>
              {ev.codeSnippet && (
                <pre className="mt-2 overflow-x-auto rounded-lg bg-[#111827] p-2.5 font-mono text-[11px] text-slate-200">
                  {ev.codeSnippet}
                </pre>
              )}
              {(ev.studentExpectation || ev.actualBehavior) && (
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {ev.studentExpectation && (
                    <p className="text-[11px] text-amber-700">
                      <strong>Expected:</strong> {ev.studentExpectation}
                    </p>
                  )}
                  {ev.actualBehavior && (
                    <p className="text-[11px] text-[#16A37A]">
                      <strong>Actual:</strong> {ev.actualBehavior}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-3.5">
        <div className="flex flex-wrap gap-2">
          {item.recommendedExercises.map((ex) => (
            <Link
              key={ex.id}
              to="/learning-path"
              className="inline-flex items-center gap-1 rounded-[10px] bg-[#EEF0FF] px-2.5 py-1.5 text-[11px] font-semibold text-[#635BDB] hover:bg-[#E2E5FF]"
            >
              {ex.title} <ArrowRight className="h-3 w-3" />
            </Link>
          ))}
        </div>

        <select
          aria-label={`Improvement status for ${item.title}`}
          value={item.status}
          onChange={(e) =>
            onStatusChange(item.id, e.target.value as MisconceptionItem['status'])
          }
          className="h-8 rounded-[10px] border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#172033] outline-none focus:border-[#635BDB]"
        >
          <option value="Needs Review">Needs Review</option>
          <option value="Improving">Improving</option>
          <option value="Resolved">Resolved</option>
        </select>
      </div>
    </article>
  );
}
