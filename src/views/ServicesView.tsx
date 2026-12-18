import { ExternalLink, Pencil, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/TableSkeleton';
import { ENVIRONMENT_LABEL, TIER_LABEL, safeExternalUrl } from '../lib/format';
import type { ServiceRecord } from '../types/api';

interface ServicesViewProps {
  services: ServiceRecord[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onCreate: () => void;
  onEdit: (service: ServiceRecord) => void;
  onDelete: (service: ServiceRecord) => void;
  onFilterIncidentsByService: (serviceId: string) => void;
}

export function ServicesView({
  services,
  loading,
  error,
  onRetry,
  onCreate,
  onEdit,
  onDelete,
  onFilterIncidentsByService,
}: ServicesViewProps) {
  const [search, setSearch] = useState('');
  const [environment, setEnvironment] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((service) => {
      if (environment !== 'all' && service.environment !== environment) return false;
      if (!q) return true;
      return (
        service.name.toLowerCase().includes(q) ||
        service.slug.toLowerCase().includes(q) ||
        service.team.toLowerCase().includes(q) ||
        service.description.toLowerCase().includes(q)
      );
    });
  }, [services, search, environment]);

  const hasFilters = search.trim() !== '' || environment !== 'all';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Services
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Catalog of monitored applications and infrastructure components with ownership and criticality.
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
            placeholder="Search service, slug, team..."
            aria-label="Search services"
            className="h-9 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none sm:w-72"
          />
        </div>
        <select
          value={environment}
          onChange={(e) => setEnvironment(e.target.value)}
          aria-label="Filter by environment"
          className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-700 focus:outline-none"
        >
          <option value="all">All environments</option>
          <option value="production">Production</option>
          <option value="staging">Staging</option>
          <option value="shared">Shared</option>
        </select>
      </div>

      {error ? <ErrorBanner message={error} onRetry={onRetry} /> : null}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-4 py-2.5 font-medium">Service</th>
                  <th className="px-4 py-2.5 font-medium">Team</th>
                  <th className="px-4 py-2.5 font-medium">Environment</th>
                  <th className="px-4 py-2.5 font-medium">Tier</th>
                  <th className="px-4 py-2.5 text-right font-medium">Incidents</th>
                  <th className="px-4 py-2.5 text-right font-medium">Runbooks</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((service) => {
                  const repoHref = safeExternalUrl(service.repoUrl);
                  return (
                    <tr key={service._id} className="transition-colors hover:bg-slate-50/70">
                      <td className="max-w-sm px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900">{service.name}</span>
                          {repoHref ? (
                            <a
                              href={repoHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open ${service.name} repository`}
                              className="text-slate-400 hover:text-blue-700"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          ) : null}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-slate-500">{service.slug}</div>
                        {service.description ? (
                          <div className="mt-0.5 line-clamp-1 text-xs text-slate-600">
                            {service.description}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{service.team}</td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {ENVIRONMENT_LABEL[service.environment]}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {TIER_LABEL[service.tier]}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onFilterIncidentsByService(service._id)}
                          className={`font-mono text-xs tabular-nums hover:underline ${
                            service.openIncidents > 0
                              ? 'font-medium text-red-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {service.openIncidents} open / {service.totalIncidents} total
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {service.runbookCount}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(service)}
                            aria-label={`Edit ${service.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(service)}
                            aria-label={`Delete ${service.name}`}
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
            title={hasFilters ? 'No services match your filters' : 'No services registered yet'}
            description={
              hasFilters
                ? 'Try a different search term or environment filter.'
                : 'Add your first service so incidents and runbooks can be linked to it.'
            }
            actionLabel={hasFilters ? 'Clear filters' : 'Add service'}
            onAction={
              hasFilters
                ? () => {
                    setSearch('');
                    setEnvironment('all');
                  }
                : onCreate
            }
          />
        )}
      </div>
    </div>
  );
}
