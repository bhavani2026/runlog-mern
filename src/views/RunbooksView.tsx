import { Check, Pencil, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/TableSkeleton';
import { formatDateOnly } from '../lib/format';
import type { RunbookRecord, ServiceRecord } from '../types/api';

interface RunbooksViewProps {
  runbooks: RunbookRecord[];
  services: ServiceRecord[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onCreate: () => void;
  onEdit: (runbook: RunbookRecord) => void;
  onDelete: (runbook: RunbookRecord) => void;
}

export function RunbooksView({
  runbooks,
  services,
  selectedId,
  onSelect,
  loading,
  error,
  onRetry,
  onCreate,
  onEdit,
  onDelete,
}: RunbooksViewProps) {
  const [search, setSearch] = useState('');
  const [serviceId, setServiceId] = useState('all');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return runbooks.filter((book) => {
      if (serviceId !== 'all' && book.serviceId !== serviceId) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.trigger.toLowerCase().includes(q) ||
        book.owner.toLowerCase().includes(q) ||
        (book.service?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [runbooks, search, serviceId]);

  useEffect(() => {
    if (filtered.length === 0) {
      if (selectedId !== null) onSelect(null);
      return;
    }
    const stillVisible = filtered.some((book) => book._id === selectedId);
    if (!stillVisible) {
      onSelect(filtered[0]._id);
    }
  }, [filtered, selectedId, onSelect]);

  const activeRunbook = filtered.find((book) => book._id === selectedId) ?? filtered[0] ?? null;

  const toggleStep = (bookId: string, index: number) => {
    const key = `${bookId}:${index}`;
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resetChecks = (bookId: string) => {
    setCheckedSteps((prev) => {
      const next: Record<string, boolean> = {};
      for (const [key, value] of Object.entries(prev)) {
        if (!key.startsWith(`${bookId}:`)) {
          next[key] = value;
        }
      }
      return next;
    });
  };

  const completedCount = activeRunbook
    ? activeRunbook.steps.filter((_, idx) => checkedSteps[`${activeRunbook._id}:${idx}`]).length
    : 0;

  const hasFilters = search.trim() !== '' || serviceId !== 'all';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Runbooks
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Step-by-step response checklists that engineers can walk through during active incidents.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1 sm:flex-initial">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, trigger, owner..."
            aria-label="Search runbooks"
            className="h-9 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none sm:w-72"
          />
        </div>
        <select
          value={serviceId}
          onChange={(e) => setServiceId(e.target.value)}
          aria-label="Filter runbooks by service"
          className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-700 focus:outline-none"
        >
          <option value="all">All services</option>
          {services.map((service) => (
            <option key={service._id} value={service._id}>
              {service.name}
            </option>
          ))}
        </select>
      </div>

      {error ? <ErrorBanner message={error} onRetry={onRetry} /> : null}

      {loading ? (
        <div className="rounded-lg border border-slate-200 bg-white">
          <TableSkeleton rows={4} columns={4} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white">
          <EmptyState
            title={hasFilters ? 'No runbooks match your filters' : 'No runbooks written yet'}
            description={
              hasFilters
                ? 'Clear your search query or service filter to see available runbooks.'
                : 'Capture repeatable troubleshooting procedures so the whole team responds consistently.'
            }
            actionLabel={hasFilters ? 'Clear filters' : 'New runbook'}
            onAction={
              hasFilters
                ? () => {
                    setSearch('');
                    setServiceId('all');
                  }
                : onCreate
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Directory list */}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-4 lg:self-start">
            <ul className="divide-y divide-slate-200" aria-label="Runbook list">
              {filtered.map((book) => {
                const selected = activeRunbook?._id === book._id;
                return (
                  <li key={book._id}>
                    <button
                      type="button"
                      onClick={() => onSelect(book._id)}
                      aria-current={selected ? 'true' : undefined}
                      className={`block w-full px-4 py-3.5 text-left transition-colors ${
                        selected ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-sm font-medium text-slate-900">{book.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span>{book.service?.name ?? 'General'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {book.steps.length} step{book.steps.length === 1 ? '' : 's'}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Checklist reader */}
          {activeRunbook ? (
            <article className="rounded-lg border border-slate-200 bg-white lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 p-6">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span>{activeRunbook.service?.name ?? 'General'}</span>
                    <span aria-hidden="true">·</span>
                    <span>Owner: {activeRunbook.owner}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Updated {formatDateOnly(activeRunbook.updatedAt)}
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    {activeRunbook.title}
                  </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEdit(activeRunbook)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(activeRunbook)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:border-red-200 hover:bg-red-50 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-200">
                <div className="px-6 py-4">
                  <h3 className="text-xs font-medium text-slate-500">When to use</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-800">
                    {activeRunbook.trigger}
                  </p>
                </div>

                <div className="p-6">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="text-xs font-medium text-slate-500 tabular-nums">
                      Checklist ({completedCount} of {activeRunbook.steps.length} checked)
                    </h3>
                    {completedCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => resetChecks(activeRunbook._id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Reset checks
                      </button>
                    ) : null}
                  </div>
                  <ol className="mt-4 divide-y divide-slate-200">
                    {activeRunbook.steps.map((step, index) => {
                      const checked = Boolean(checkedSteps[`${activeRunbook._id}:${index}`]);
                      return (
                        <li key={index} className="py-3 first:pt-0 last:pb-0">
                          <label className="flex cursor-pointer items-start gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleStep(activeRunbook._id, index)}
                              className="sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                                checked
                                  ? 'border-blue-700 bg-blue-700 text-white'
                                  : 'border-slate-300 bg-white text-transparent'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </span>
                            <span className="flex-1 text-sm leading-relaxed">
                              <span className="mr-2 font-mono text-xs tabular-nums text-slate-400">
                                {index + 1}.
                              </span>
                              <span className={checked ? 'text-slate-500 line-through' : 'text-slate-800'}>
                                {step}
                              </span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                {activeRunbook.notes ? (
                  <div className="bg-slate-50/60 px-6 py-4">
                    <h3 className="text-xs font-medium text-slate-500">Notes and cautions</h3>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                      {activeRunbook.notes}
                    </p>
                  </div>
                ) : null}
              </div>
            </article>
          ) : null}
        </div>
      )}
    </div>
  );
}
