import { ArrowRight } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/TableSkeleton';
import {
  ACTION_PRIORITY_LABEL,
  ACTION_PRIORITY_TONE,
  ENVIRONMENT_LABEL,
  INCIDENT_STATUS_LABEL,
  INCIDENT_STATUS_TONE,
  SEVERITY_LABEL,
  SEVERITY_TONE,
  TIER_LABEL,
  formatDateOnly,
  formatDurationMinutes,
  formatRelativeTime,
  isOverdue,
} from '../lib/format';
import type { OverviewResponse } from '../types/api';

interface OverviewViewProps {
  data: OverviewResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenIncident: (id: string) => void;
  onReportIncident: () => void;
  onGoIncidents: () => void;
  onGoActions: () => void;
  onGoServices: () => void;
  onSeedSample: () => void;
}

export function OverviewView({
  data,
  loading,
  error,
  onRetry,
  onOpenIncident,
  onReportIncident,
  onGoIncidents,
  onGoActions,
  onGoServices,
  onSeedSample,
}: OverviewViewProps) {
  const isWorkspaceEmpty =
    data &&
    data.metrics.totalIncidents === 0 &&
    data.metrics.totalServices === 0 &&
    data.metrics.totalRunbooks === 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Operations overview
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Current incident queue, unresolved follow-up work, and service exposure.
        </p>
      </div>

      {error ? <ErrorBanner message={error} onRetry={onRetry} /> : null}

      {/* KPI Strip — flat grid divided by hairlines */}
      <section
        aria-label="Key metrics"
        className="grid grid-cols-2 divide-x divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white lg:grid-cols-4 lg:divide-y-0"
      >
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Open incidents</div>
          <div className="mt-2 font-mono text-3xl font-medium tabular-nums text-slate-900">
            {loading || !data ? '—' : data.metrics.openIncidents}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {data
              ? `${data.metrics.sev1Open} critical (Sev 1) · ${data.metrics.resolvedIncidents} resolved`
              : 'Loading summary'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Mean time to resolve</div>
          <div className="mt-2 font-mono text-3xl font-medium tabular-nums text-slate-900">
            {loading || !data ? '—' : formatDurationMinutes(data.metrics.mttrMinutes)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {data
              ? data.metrics.resolvedIncidents > 0
                ? `Across ${data.metrics.resolvedIncidents} resolved incident${data.metrics.resolvedIncidents === 1 ? '' : 's'}`
                : 'No resolved incidents yet'
              : 'Loading summary'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Open action items</div>
          <div className="mt-2 font-mono text-3xl font-medium tabular-nums text-slate-900">
            {loading || !data ? '—' : data.metrics.openActionItems}
          </div>
          <div className="mt-1 text-xs tabular-nums">
            {data ? (
              <span
                className={
                  data.metrics.overdueActionItems > 0
                    ? 'font-medium text-red-700'
                    : 'text-slate-500'
                }
              >
                {data.metrics.overdueActionItems} overdue
              </span>
            ) : (
              <span className="text-slate-500">Loading summary</span>
            )}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Tracked services</div>
          <div className="mt-2 font-mono text-3xl font-medium tabular-nums text-slate-900">
            {loading || !data ? '—' : data.metrics.totalServices}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {data
              ? `${data.metrics.totalRunbooks} documented runbook${data.metrics.totalRunbooks === 1 ? '' : 's'}`
              : 'Loading summary'}
          </div>
        </div>
      </section>

      {isWorkspaceEmpty ? (
        <section className="rounded-lg border border-slate-200 bg-white">
          <EmptyState
            title="Your workspace is empty"
            description="Start by registering your services and logging an incident, or load a sample dataset to explore the workflow."
            actionLabel="Load sample data"
            onAction={onSeedSample}
            secondaryLabel="Report incident"
            onSecondary={onReportIncident}
          />
        </section>
      ) : (
        <>
          {/* Active incidents queue */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Active incidents
              </h2>
              <button
                type="button"
                onClick={onGoIncidents}
                className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              {loading && !data ? (
                <TableSkeleton rows={4} columns={6} />
              ) : data && data.activeIncidents.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="px-4 py-2.5 font-medium">Key</th>
                        <th className="px-4 py-2.5 font-medium">Incident</th>
                        <th className="px-4 py-2.5 font-medium">Service</th>
                        <th className="px-4 py-2.5 font-medium">Severity</th>
                        <th className="px-4 py-2.5 font-medium">Status</th>
                        <th className="px-4 py-2.5 font-medium">Owner</th>
                        <th className="px-4 py-2.5 text-right font-medium">Started</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.activeIncidents.map((incident) => (
                        <tr
                          key={incident._id}
                          onClick={() => onOpenIncident(incident._id)}
                          className="cursor-pointer transition-colors hover:bg-slate-50"
                        >
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                            {incident.key}
                          </td>
                          <td className="max-w-sm px-4 py-3 font-medium text-slate-900">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenIncident(incident._id);
                              }}
                              className="line-clamp-1 text-left hover:text-blue-700"
                            >
                              {incident.title}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                            {incident.service?.name ?? '—'}
                          </td>
                          <td className={`px-4 py-3 whitespace-nowrap ${SEVERITY_TONE[incident.severity]}`}>
                            {SEVERITY_LABEL[incident.severity]}
                          </td>
                          <td className={`px-4 py-3 whitespace-nowrap ${INCIDENT_STATUS_TONE[incident.status]}`}>
                            {INCIDENT_STATUS_LABEL[incident.status]}
                          </td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                            {incident.assignee}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                            {formatRelativeTime(incident.startedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  title="No active incidents"
                  description="All logged incidents are currently resolved. Report a new incident whenever an issue begins."
                  actionLabel="Report incident"
                  onAction={onReportIncident}
                />
              )}
            </div>
          </section>

          {/* Bottom 2-column split: Open follow-ups & Service exposure */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <section className="space-y-3 lg:col-span-7">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Upcoming action items
                </h2>
                <button
                  type="button"
                  onClick={onGoActions}
                  className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                >
                  View all
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                {loading && !data ? (
                  <TableSkeleton rows={4} columns={4} />
                ) : data && data.openActionItems.length > 0 ? (
                  <ul className="divide-y divide-slate-200">
                    {data.openActionItems.map((item) => {
                      const overdue = isOverdue(item.dueDate, item.status);
                      return (
                        <li
                          key={item._id}
                          className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-slate-900">
                              {item.title}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              {item.incident ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenIncident(item.incident!._id)}
                                  className="font-mono text-blue-700 hover:underline"
                                >
                                  {item.incident.key}
                                </button>
                              ) : null}
                              {item.incident ? <span aria-hidden="true">·</span> : null}
                              <span>{item.owner}</span>
                              <span aria-hidden="true">·</span>
                              <span className={ACTION_PRIORITY_TONE[item.priority]}>
                                {ACTION_PRIORITY_LABEL[item.priority]} priority
                              </span>
                            </div>
                          </div>
                          <div
                            className={`shrink-0 text-xs tabular-nums whitespace-nowrap ${
                              overdue ? 'font-medium text-red-700' : 'text-slate-500'
                            }`}
                          >
                            {overdue ? `Overdue · ${formatDateOnly(item.dueDate)}` : formatDateOnly(item.dueDate)}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="px-4 py-10 text-center text-sm text-slate-500">
                    No open follow-up tasks.
                  </div>
                )}
              </div>
            </section>

            <section className="space-y-3 lg:col-span-5">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Services
                </h2>
                <button
                  type="button"
                  onClick={onGoServices}
                  className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                >
                  Manage
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                {loading && !data ? (
                  <TableSkeleton rows={4} columns={3} />
                ) : data && data.serviceSummary.length > 0 ? (
                  <ul className="divide-y divide-slate-200">
                    {data.serviceSummary.map((service) => (
                      <li
                        key={service._id}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-slate-900">
                            {service.name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                            <span>{service.team}</span>
                            <span aria-hidden="true">·</span>
                            <span>{ENVIRONMENT_LABEL[service.environment]}</span>
                            <span aria-hidden="true">·</span>
                            <span>{TIER_LABEL[service.tier]}</span>
                          </div>
                        </div>
                        <div
                          className={`shrink-0 text-xs tabular-nums whitespace-nowrap ${
                            service.openIncidents > 0
                              ? 'font-medium text-red-700'
                              : 'text-emerald-700 font-medium'
                          }`}
                        >
                          {service.openIncidents > 0
                            ? `${service.openIncidents} open`
                            : 'Clear'}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="px-4 py-10 text-center text-sm text-slate-500">
                    No services registered yet.
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
