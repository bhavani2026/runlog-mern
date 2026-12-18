import { Search } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/TableSkeleton';
import {
  INCIDENT_STATUS_LABEL,
  INCIDENT_STATUS_TONE,
  SEVERITY_LABEL,
  SEVERITY_TONE,
  formatRelativeTime,
} from '../lib/format';
import type { IncidentRecord, ServiceRecord } from '../types/api';

export interface IncidentFilters {
  search: string;
  status: string;
  severity: string;
  serviceId: string;
}

interface IncidentsViewProps {
  incidents: IncidentRecord[];
  services: ServiceRecord[];
  filters: IncidentFilters;
  onChangeFilters: (next: IncidentFilters) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenIncident: (id: string) => void;
  onReportIncident: () => void;
}

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'investigating', label: 'Investigating' },
  { id: 'monitoring', label: 'Monitoring' },
  { id: 'resolved', label: 'Resolved' },
];

export function IncidentsView({
  incidents,
  services,
  filters,
  onChangeFilters,
  loading,
  error,
  onRetry,
  onOpenIncident,
  onReportIncident,
}: IncidentsViewProps) {
  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.status !== 'all' ||
    filters.severity !== 'all' ||
    filters.serviceId !== 'all';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Incidents
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Track ongoing disruptions, inspect response timelines, and review resolved records.
        </p>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div
          className="inline-flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-100 p-1"
          role="tablist"
          aria-label="Filter incidents by status"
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
              placeholder="Search key, title, owner..."
              aria-label="Search incidents"
              className="h-9 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none sm:w-64"
            />
          </div>

          <select
            value={filters.severity}
            onChange={(e) => onChangeFilters({ ...filters, severity: e.target.value })}
            aria-label="Filter by severity"
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-700 focus:outline-none"
          >
            <option value="all">All severities</option>
            <option value="sev1">Sev 1</option>
            <option value="sev2">Sev 2</option>
            <option value="sev3">Sev 3</option>
            <option value="sev4">Sev 4</option>
          </select>

          <select
            value={filters.serviceId}
            onChange={(e) => onChangeFilters({ ...filters, serviceId: e.target.value })}
            aria-label="Filter by service"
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
      </div>

      {error ? <ErrorBanner message={error} onRetry={onRetry} /> : null}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <TableSkeleton rows={6} columns={7} />
        ) : incidents.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-4 py-2.5 font-medium">Key</th>
                  <th className="px-4 py-2.5 font-medium">Title</th>
                  <th className="px-4 py-2.5 font-medium">Service</th>
                  <th className="px-4 py-2.5 font-medium">Severity</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Owner</th>
                  <th className="px-4 py-2.5 text-right font-medium">Follow-ups</th>
                  <th className="px-4 py-2.5 text-right font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {incidents.map((incident) => (
                  <tr
                    key={incident._id}
                    onClick={() => onOpenIncident(incident._id)}
                    className="cursor-pointer transition-colors hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                      {incident.key}
                    </td>
                    <td className="max-w-md px-4 py-3 font-medium text-slate-900">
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
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                      {incident.totalActionCount
                        ? `${incident.openActionCount ?? 0} / ${incident.totalActionCount} open`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                      {formatRelativeTime(incident.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title={hasActiveFilters ? 'No incidents match your filters' : 'No incidents logged yet'}
            description={
              hasActiveFilters
                ? 'Adjust or clear your search query and filters to see more records.'
                : 'Report your first incident to start building a response timeline.'
            }
            actionLabel={hasActiveFilters ? 'Clear filters' : 'Report incident'}
            onAction={
              hasActiveFilters
                ? () =>
                    onChangeFilters({
                      search: '',
                      status: 'all',
                      severity: 'all',
                      serviceId: 'all',
                    })
                : onReportIncident
            }
          />
        )}
      </div>
    </div>
  );
}
