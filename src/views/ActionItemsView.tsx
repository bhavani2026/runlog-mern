import { Pencil, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/TableSkeleton';
import { ApiClientError, api } from '../lib/api';
import {
  ACTION_PRIORITY_LABEL,
  ACTION_PRIORITY_TONE,
  formatDateOnly,
  isOverdue,
} from '../lib/format';
import type { ActionItemRecord, ActionStatus } from '../types/api';

export interface ActionItemFilters {
  search: string;
  status: string;
  priority: string;
}

interface ActionItemsViewProps {
  items: ActionItemRecord[];
  filters: ActionItemFilters;
  onChangeFilters: (next: ActionItemFilters) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onCreate: () => void;
  onEdit: (item: ActionItemRecord) => void;
  onDelete: (item: ActionItemRecord) => void;
  onOpenIncident: (incidentId: string) => void;
  onChanged: () => void;
}

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'done', label: 'Done' },
];

export function ActionItemsView({
  items,
  filters,
  onChangeFilters,
  loading,
  error,
  onRetry,
  onCreate,
  onEdit,
  onDelete,
  onOpenIncident,
  onChanged,
}: ActionItemsViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const hasFilters =
    filters.search.trim() !== '' || filters.status !== 'all' || filters.priority !== 'all';

  const handleStatusChange = async (item: ActionItemRecord, status: ActionStatus) => {
    setMutationError(null);
    setBusyId(item._id);
    try {
      await api.updateActionItem(item._id, { status });
      onChanged();
    } catch (err) {
      setMutationError(err instanceof ApiClientError ? err.message : 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Action items
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Follow-up fixes and preventive work tracked across all incidents.
        </p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="inline-flex w-fit items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1"
          role="tablist"
          aria-label="Filter action items by status"
        >
          {STATUS_TABS.map((tab) => {
            const active = filters.status === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeFilters({ ...filters, status: tab.id })}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.search}
              onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
              placeholder="Search task or owner..."
              aria-label="Search action items"
              className="h-9 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none sm:w-64"
            />
          </div>

          <select
            value={filters.priority}
            onChange={(e) => onChangeFilters({ ...filters, priority: e.target.value })}
            aria-label="Filter by priority"
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-700 focus:outline-none"
          >
            <option value="all">All priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {error ? <ErrorBanner message={error} onRetry={onRetry} /> : null}
      {mutationError ? (
        <ErrorBanner message={mutationError} onDismiss={() => setMutationError(null)} />
      ) : null}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : items.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-4 py-2.5 font-medium">Task</th>
                  <th className="px-4 py-2.5 font-medium">Incident</th>
                  <th className="px-4 py-2.5 font-medium">Owner</th>
                  <th className="px-4 py-2.5 font-medium">Priority</th>
                  <th className="px-4 py-2.5 font-medium">Due date</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item) => {
                  const overdue = isOverdue(item.dueDate, item.status);
                  return (
                    <tr key={item._id} className="transition-colors hover:bg-slate-50/70">
                      <td className="max-w-md px-4 py-3">
                        <div
                          className={`font-medium ${
                            item.status === 'done' ? 'text-slate-500 line-through' : 'text-slate-900'
                          }`}
                        >
                          {item.title}
                        </div>
                        {item.notes ? (
                          <div className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                            {item.notes}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {item.incident ? (
                          <button
                            type="button"
                            onClick={() => onOpenIncident(item.incident!._id)}
                            className="font-mono text-xs text-blue-700 hover:underline"
                          >
                            {item.incident.key}
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{item.owner}</td>
                      <td className={`px-4 py-3 whitespace-nowrap ${ACTION_PRIORITY_TONE[item.priority]}`}>
                        {ACTION_PRIORITY_LABEL[item.priority]}
                      </td>
                      <td
                        className={`px-4 py-3 text-xs tabular-nums whitespace-nowrap ${
                          overdue ? 'font-medium text-red-700' : 'text-slate-600'
                        }`}
                      >
                        {overdue ? `Overdue · ${formatDateOnly(item.dueDate)}` : formatDateOnly(item.dueDate)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <select
                          value={item.status}
                          disabled={busyId === item._id}
                          onChange={(e) =>
                            handleStatusChange(item, e.target.value as ActionStatus)
                          }
                          aria-label={`Status for ${item.title}`}
                          className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-700 focus:border-blue-700 focus:outline-none disabled:opacity-50"
                        >
                          <option value="open">Open</option>
                          <option value="in_progress">In progress</option>
                          <option value="done">Done</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            aria-label={`Edit ${item.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item)}
                            aria-label={`Delete ${item.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700"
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
        ) : (
          <EmptyState
            title={hasFilters ? 'No action items match your filters' : 'No action items yet'}
            description={
              hasFilters
                ? 'Clear the current search or filter options to see all follow-up tasks.'
                : 'Create follow-up tasks to ensure every incident leads to a concrete fix.'
            }
            actionLabel={hasFilters ? 'Clear filters' : 'New action item'}
            onAction={
              hasFilters
                ? () => onChangeFilters({ search: '', status: 'all', priority: 'all' })
                : onCreate
            }
          />
        )}
      </div>
    </div>
  );
}
