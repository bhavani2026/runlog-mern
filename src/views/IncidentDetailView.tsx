import { ArrowLeft, BookOpen, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/TableSkeleton';
import { ApiClientError, api } from '../lib/api';
import {
  ACTION_PRIORITY_LABEL,
  ACTION_PRIORITY_TONE,
  ENVIRONMENT_LABEL,
  INCIDENT_STATUS_LABEL,
  INCIDENT_STATUS_TONE,
  SEVERITY_LABEL,
  SEVERITY_TONE,
  TIER_LABEL,
  TIMELINE_KIND_LABEL,
  computeDurationBetween,
  formatDateOnly,
  formatDateTime,
  isOverdue,
  safeExternalUrl,
} from '../lib/format';
import type {
  ActionItemRecord,
  ActionStatus,
  IncidentDetailResponse,
  IncidentSeverity,
  IncidentStatus,
  TimelineKind,
} from '../types/api';

interface IncidentDetailViewProps {
  detail: IncidentDetailResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onBack: () => void;
  onEditIncident: () => void;
  onDeleteIncident: () => void;
  onAddActionItem: () => void;
  onEditActionItem: (item: ActionItemRecord) => void;
  onDeleteActionItem: (item: ActionItemRecord) => void;
  onOpenRunbook: (runbookId: string) => void;
  onRefresh: () => void;
  onNotify: (message: string) => void;
}

export function IncidentDetailView({
  detail,
  loading,
  error,
  onRetry,
  onBack,
  onEditIncident,
  onDeleteIncident,
  onAddActionItem,
  onEditActionItem,
  onDeleteActionItem,
  onOpenRunbook,
  onRefresh,
  onNotify,
}: IncidentDetailViewProps) {
  const [author, setAuthor] = useState('');
  const [kind, setKind] = useState<TimelineKind>('update');
  const [message, setMessage] = useState('');
  const [posting, setPosting] = useState(false);
  const [timelineError, setTimelineError] = useState<string | null>(null);
  const [updatingMeta, setUpdatingMeta] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);

  if (loading && !detail) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to incidents
        </button>
        <div className="rounded-lg border border-slate-200 bg-white">
          <TableSkeleton rows={6} columns={4} />
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to incidents
        </button>
        <ErrorBanner message={error ?? 'Incident could not be loaded.'} onRetry={onRetry} />
      </div>
    );
  }

  const { item: incident, actionItems, relatedRunbooks } = detail;
  const repoHref = safeExternalUrl(incident.service?.repoUrl);

  const handleQuickUpdate = async (patch: { status?: IncidentStatus; severity?: IncidentSeverity }) => {
    setInlineError(null);
    setUpdatingMeta(true);
    try {
      await api.updateIncident(incident._id, patch);
      onRefresh();
      onNotify(
        patch.status
          ? `Status updated to ${INCIDENT_STATUS_LABEL[patch.status]}.`
          : `Severity updated to ${SEVERITY_LABEL[patch.severity!]}.`,
      );
    } catch (err) {
      setInlineError(err instanceof ApiClientError ? err.message : 'Failed to update incident.');
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handlePostTimeline = async (event: FormEvent) => {
    event.preventDefault();
    setTimelineError(null);
    if (!author.trim()) {
      setTimelineError('Enter your name before posting an update.');
      return;
    }
    if (message.trim().length < 2) {
      setTimelineError('Write a brief update message.');
      return;
    }

    setPosting(true);
    try {
      await api.addTimelineEntry(incident._id, {
        author: author.trim(),
        kind,
        message: message.trim(),
      });
      setMessage('');
      setKind('update');
      onRefresh();
      onNotify('Timeline update posted.');
    } catch (err) {
      setTimelineError(err instanceof ApiClientError ? err.message : 'Could not post update.');
    } finally {
      setPosting(false);
    }
  };

  const handleActionStatusChange = async (actionItem: ActionItemRecord, status: ActionStatus) => {
    setInlineError(null);
    setActionBusyId(actionItem._id);
    try {
      await api.updateActionItem(actionItem._id, { status });
      onRefresh();
    } catch (err) {
      setInlineError(err instanceof ApiClientError ? err.message : 'Could not update action item.');
    } finally {
      setActionBusyId(null);
    }
  };

  const chronologicalTimeline = [...incident.timeline].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Incidents
          </button>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-mono font-medium tabular-nums text-slate-700">{incident.key}</span>
            <span aria-hidden="true">·</span>
            <span className={SEVERITY_TONE[incident.severity]}>{SEVERITY_LABEL[incident.severity]}</span>
            <span aria-hidden="true">·</span>
            <span className={INCIDENT_STATUS_TONE[incident.status]}>
              {INCIDENT_STATUS_LABEL[incident.status]}
            </span>
            {incident.service ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{incident.service.name}</span>
              </>
            ) : null}
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {incident.title}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onEditIncident}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </button>
          <button
            type="button"
            onClick={onDeleteIncident}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-red-700 transition-colors hover:border-red-200 hover:bg-red-50 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete
          </button>
        </div>
      </div>

      {inlineError ? (
        <ErrorBanner message={inlineError} onDismiss={() => setInlineError(null)} />
      ) : null}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Main column */}
        <div className="space-y-8 lg:col-span-8">
          {/* Summary / Impact / Root Cause */}
          <section className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            <div className="p-6">
              <h2 className="text-xs font-medium text-slate-500">Summary</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                {incident.summary}
              </p>
            </div>
            <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="p-6">
                <h2 className="text-xs font-medium text-slate-500">Impact</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-800">
                  {incident.impact || 'No impact statement recorded yet.'}
                </p>
              </div>
              <div className="p-6">
                <h2 className="text-xs font-medium text-slate-500">Root cause</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-800">
                  {incident.rootCause || 'Not yet determined.'}
                </p>
              </div>
            </div>
          </section>

          {/* Response timeline */}
          <section className="space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Response timeline
            </h2>
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <ol className="divide-y divide-slate-200">
                {chronologicalTimeline.map((entry) => (
                  <li key={entry._id} className="px-6 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-slate-900">{entry.author}</span>
                        <span aria-hidden="true">·</span>
                        <span>{TIMELINE_KIND_LABEL[entry.kind]}</span>
                      </div>
                      <time className="font-mono tabular-nums" dateTime={entry.createdAt}>
                        {formatDateTime(entry.createdAt)}
                      </time>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                      {entry.message}
                    </p>
                  </li>
                ))}
              </ol>

              {/* Inline composer */}
              <form
                onSubmit={handlePostTimeline}
                className="space-y-3 border-t border-slate-200 bg-slate-50/60 p-5"
                noValidate
              >
                <div className="text-xs font-medium text-slate-700">Post timeline update</div>
                {timelineError ? (
                  <p role="alert" className="text-xs text-red-700">
                    {timelineError}
                  </p>
                ) : null}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="Your name (e.g., Priya Nair)"
                    aria-label="Update author"
                    maxLength={60}
                    className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                  />
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as TimelineKind)}
                    aria-label="Update type"
                    className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-700 focus:outline-none"
                  >
                    <option value="update">Investigation update</option>
                    <option value="mitigation">Mitigation applied</option>
                    <option value="note">Internal note</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share findings, rollout steps, or verification results..."
                  aria-label="Update message"
                  maxLength={1000}
                  className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={posting}
                    className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {posting ? 'Posting...' : 'Post update'}
                  </button>
                </div>
              </form>
            </div>
          </section>

          {/* Post-incident follow-ups */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Action items
              </h2>
              <button
                type="button"
                onClick={onAddActionItem}
                className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add follow-up
              </button>
            </div>
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              {actionItems.length > 0 ? (
                <ul className="divide-y divide-slate-200">
                  {actionItems.map((action) => {
                    const overdue = isOverdue(action.dueDate, action.status);
                    return (
                      <li
                        key={action._id}
                        className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-medium ${
                              action.status === 'done'
                                ? 'text-slate-500 line-through'
                                : 'text-slate-900'
                            }`}
                          >
                            {action.title}
                          </div>
                          {action.notes ? (
                            <p className="mt-0.5 text-xs text-slate-600">{action.notes}</p>
                          ) : null}
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span>{action.owner}</span>
                            <span aria-hidden="true">·</span>
                            <span className={ACTION_PRIORITY_TONE[action.priority]}>
                              {ACTION_PRIORITY_LABEL[action.priority]} priority
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={overdue ? 'font-medium text-red-700' : undefined}>
                              {overdue ? 'Overdue: ' : 'Due '}
                              {formatDateOnly(action.dueDate)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            value={action.status}
                            disabled={actionBusyId === action._id}
                            onChange={(e) =>
                              handleActionStatusChange(action, e.target.value as ActionStatus)
                            }
                            aria-label={`Status for ${action.title}`}
                            className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-700 focus:outline-none disabled:opacity-50"
                          >
                            <option value="open">Open</option>
                            <option value="in_progress">In progress</option>
                            <option value="done">Done</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => onEditActionItem(action)}
                            aria-label={`Edit ${action.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteActionItem(action)}
                            aria-label={`Delete ${action.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="px-5 py-8 text-center text-sm text-slate-500">
                  No follow-up tasks linked to this incident yet.
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right-hand details sidebar */}
        <aside className="space-y-6 lg:col-span-4">
          <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="font-display text-sm font-semibold text-slate-900">Details</h2>

            <div>
              <label htmlFor="detail-status" className="block text-xs font-medium text-slate-500">
                Status
              </label>
              <select
                id="detail-status"
                value={incident.status}
                disabled={updatingMeta}
                onChange={(e) => handleQuickUpdate({ status: e.target.value as IncidentStatus })}
                className="mt-1.5 h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-blue-700 focus:outline-none disabled:opacity-50"
              >
                <option value="investigating">Investigating</option>
                <option value="identified">Identified</option>
                <option value="monitoring">Monitoring</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>

            <div>
              <label htmlFor="detail-severity" className="block text-xs font-medium text-slate-500">
                Severity
              </label>
              <select
                id="detail-severity"
                value={incident.severity}
                disabled={updatingMeta}
                onChange={(e) =>
                  handleQuickUpdate({ severity: e.target.value as IncidentSeverity })
                }
                className="mt-1.5 h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-blue-700 focus:outline-none disabled:opacity-50"
              >
                <option value="sev1">Sev 1 — Critical</option>
                <option value="sev2">Sev 2 — Major</option>
                <option value="sev3">Sev 3 — Minor</option>
                <option value="sev4">Sev 4 — Low</option>
              </select>
            </div>

            <dl className="divide-y divide-slate-200 border-t border-slate-200 text-sm">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500">Owner</dt>
                <dd className="font-medium text-slate-900">{incident.assignee}</dd>
              </div>
              <div className="flex items-start justify-between gap-3 py-2.5">
                <dt className="text-slate-500">Service</dt>
                <dd className="text-right">
                  <div className="font-medium text-slate-900">{incident.service?.name ?? '—'}</div>
                  {incident.service ? (
                    <div className="text-xs text-slate-500">
                      {ENVIRONMENT_LABEL[incident.service.environment]} ·{' '}
                      {TIER_LABEL[incident.service.tier]}
                    </div>
                  ) : null}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500">Started</dt>
                <dd className="font-mono text-xs tabular-nums text-slate-700">
                  {formatDateTime(incident.startedAt)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500">Resolved</dt>
                <dd className="font-mono text-xs tabular-nums text-slate-700">
                  {incident.resolvedAt ? formatDateTime(incident.resolvedAt) : 'Ongoing'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500">Duration</dt>
                <dd className="font-mono text-xs tabular-nums text-slate-700">
                  {computeDurationBetween(incident.startedAt, incident.resolvedAt)}
                </dd>
              </div>
            </dl>

            {repoHref ? (
              <a
                href={repoHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline"
              >
                Open service repository
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : null}
          </section>

          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Related runbooks
              </h2>
            </div>
            {relatedRunbooks.length > 0 ? (
              <ul className="divide-y divide-slate-200">
                {relatedRunbooks.map((book) => (
                  <li key={book._id}>
                    <button
                      type="button"
                      onClick={() => onOpenRunbook(book._id)}
                      className="flex w-full items-start gap-2.5 px-5 py-3.5 text-left transition-colors hover:bg-slate-50"
                    >
                      <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900">{book.title}</div>
                        <div className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                          {book.trigger}
                        </div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-xs text-slate-500">
                No runbooks linked to this service yet.
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
