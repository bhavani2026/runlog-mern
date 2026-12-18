/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { ActionItemModal } from './components/ActionItemModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { IncidentModal } from './components/IncidentModal';
import { Layout, type BreadcrumbItem, type NavSection } from './components/Layout';
import { RunbookModal } from './components/RunbookModal';
import { ServiceModal } from './components/ServiceModal';
import { ApiClientError, api } from './lib/api';
import type {
  ActionItemRecord,
  IncidentDetailResponse,
  IncidentRecord,
  OverviewResponse,
  RunbookRecord,
  ServiceRecord,
} from './types/api';
import { ActionItemsView, type ActionItemFilters } from './views/ActionItemsView';
import { IncidentDetailView } from './views/IncidentDetailView';
import { IncidentsView, type IncidentFilters } from './views/IncidentsView';
import { OverviewView } from './views/OverviewView';
import { RunbooksView } from './views/RunbooksView';
import { ServicesView } from './views/ServicesView';

type DeleteTarget =
  | { kind: 'incident'; id: string; label: string }
  | { kind: 'service'; id: string; label: string }
  | { kind: 'action'; id: string; label: string }
  | { kind: 'runbook'; id: string; label: string };

export default function App() {
  const [section, setSection] = useState<NavSection>('overview');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [selectedRunbookId, setSelectedRunbookId] = useState<string | null>(null);

  // Shared reference lists
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState<string | null>(null);

  const [allIncidents, setAllIncidents] = useState<IncidentRecord[]>([]);

  // Overview state
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  // Filtered incidents state
  const [incidentFilters, setIncidentFilters] = useState<IncidentFilters>({
    search: '',
    status: 'all',
    severity: 'all',
    serviceId: 'all',
  });
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [incidentsLoading, setIncidentsLoading] = useState(true);
  const [incidentsError, setIncidentsError] = useState<string | null>(null);

  // Incident detail state
  const [incidentDetail, setIncidentDetail] = useState<IncidentDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Action items state
  const [actionFilters, setActionFilters] = useState<ActionItemFilters>({
    search: '',
    status: 'all',
    priority: 'all',
  });
  const [actionItems, setActionItems] = useState<ActionItemRecord[]>([]);
  const [actionsLoading, setActionsLoading] = useState(true);
  const [actionsError, setActionsError] = useState<string | null>(null);

  // Runbooks state
  const [runbooks, setRunbooks] = useState<RunbookRecord[]>([]);
  const [runbooksLoading, setRunbooksLoading] = useState(true);
  const [runbooksError, setRunbooksError] = useState<string | null>(null);

  // Modals
  const [incidentModalOpen, setIncidentModalOpen] = useState(false);
  const [editingIncident, setEditingIncident] = useState<IncidentRecord | null>(null);

  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceRecord | null>(null);

  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [editingAction, setEditingAction] = useState<ActionItemRecord | null>(null);
  const [defaultActionIncidentId, setDefaultActionIncidentId] = useState<string | undefined>(
    undefined,
  );

  const [runbookModalOpen, setRunbookModalOpen] = useState(false);
  const [editingRunbook, setEditingRunbook] = useState<RunbookRecord | null>(null);

  // Delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Brief feedback banner
  const [toast, setToast] = useState<string | null>(null);
  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Data loaders
  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const data = await api.getOverview();
      setOverview(data);
    } catch (err) {
      setOverviewError(err instanceof ApiClientError ? err.message : 'Failed to load overview.');
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const loadServices = useCallback(async () => {
    setServicesLoading(true);
    setServicesError(null);
    try {
      const data = await api.listServices();
      setServices(data.items);
    } catch (err) {
      setServicesError(err instanceof ApiClientError ? err.message : 'Failed to load services.');
    } finally {
      setServicesLoading(false);
    }
  }, []);

  const loadAllIncidents = useCallback(async () => {
    try {
      const data = await api.listIncidents();
      setAllIncidents(data.items);
    } catch {
      // Used only as dropdown options in ActionItemModal; main views show explicit errors.
    }
  }, []);

  const loadFilteredIncidents = useCallback(async (filters: IncidentFilters) => {
    setIncidentsLoading(true);
    setIncidentsError(null);
    try {
      const data = await api.listIncidents({
        search: filters.search,
        status: filters.status,
        severity: filters.severity,
        serviceId: filters.serviceId,
      });
      setIncidents(data.items);
    } catch (err) {
      setIncidentsError(err instanceof ApiClientError ? err.message : 'Failed to load incidents.');
    } finally {
      setIncidentsLoading(false);
    }
  }, []);

  const loadIncidentDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const data = await api.getIncident(id);
      setIncidentDetail(data);
    } catch (err) {
      setDetailError(err instanceof ApiClientError ? err.message : 'Failed to load incident.');
      setIncidentDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const loadActionItems = useCallback(async (filters: ActionItemFilters) => {
    setActionsLoading(true);
    setActionsError(null);
    try {
      const data = await api.listActionItems({
        search: filters.search,
        status: filters.status,
        priority: filters.priority,
      });
      setActionItems(data.items);
    } catch (err) {
      setActionsError(err instanceof ApiClientError ? err.message : 'Failed to load action items.');
    } finally {
      setActionsLoading(false);
    }
  }, []);

  const loadRunbooks = useCallback(async () => {
    setRunbooksLoading(true);
    setRunbooksError(null);
    try {
      const data = await api.listRunbooks();
      setRunbooks(data.items);
    } catch (err) {
      setRunbooksError(err instanceof ApiClientError ? err.message : 'Failed to load runbooks.');
    } finally {
      setRunbooksLoading(false);
    }
  }, []);

  const refreshWorkspace = useCallback(
    async (keepDetailId?: string | null) => {
      await Promise.all([
        loadOverview(),
        loadServices(),
        loadAllIncidents(),
        loadFilteredIncidents(incidentFilters),
        loadActionItems(actionFilters),
        loadRunbooks(),
        keepDetailId ? loadIncidentDetail(keepDetailId) : Promise.resolve(),
      ]);
    },
    [
      loadOverview,
      loadServices,
      loadAllIncidents,
      loadFilteredIncidents,
      loadActionItems,
      loadRunbooks,
      loadIncidentDetail,
      incidentFilters,
      actionFilters,
    ],
  );

  // Initial load
  useEffect(() => {
    void loadOverview();
    void loadServices();
    void loadAllIncidents();
    void loadRunbooks();
  }, [loadOverview, loadServices, loadAllIncidents, loadRunbooks]);

  // Debounced incident filtering
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadFilteredIncidents(incidentFilters);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [incidentFilters, loadFilteredIncidents]);

  // Debounced action item filtering
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadActionItems(actionFilters);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [actionFilters, loadActionItems]);

  // Load incident detail whenever selected
  useEffect(() => {
    if (!selectedIncidentId) {
      setIncidentDetail(null);
      setDetailError(null);
      return;
    }
    void loadIncidentDetail(selectedIncidentId);
  }, [selectedIncidentId, loadIncidentDetail]);

  const handleNavigate = (next: NavSection) => {
    setSection(next);
    setSelectedIncidentId(null);
  };

  const handleOpenIncident = (id: string) => {
    setSection('incidents');
    setSelectedIncidentId(id);
  };

  const handleOpenRunbook = (runbookId: string) => {
    setSection('runbooks');
    setSelectedIncidentId(null);
    setSelectedRunbookId(runbookId);
  };

  const handleSeedSample = async () => {
    try {
      const result = await api.seedWorkspace();
      await refreshWorkspace(null);
      notify(result.message);
    } catch (err) {
      setOverviewError(
        err instanceof ApiClientError ? err.message : 'Could not load sample data.',
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      if (deleteTarget.kind === 'incident') {
        await api.deleteIncident(deleteTarget.id);
        setSelectedIncidentId(null);
        notify(`Deleted ${deleteTarget.label}.`);
      } else if (deleteTarget.kind === 'service') {
        await api.deleteService(deleteTarget.id);
        notify(`Deleted service ${deleteTarget.label}.`);
      } else if (deleteTarget.kind === 'action') {
        await api.deleteActionItem(deleteTarget.id);
        notify('Deleted action item.');
      } else if (deleteTarget.kind === 'runbook') {
        await api.deleteRunbook(deleteTarget.id);
        if (selectedRunbookId === deleteTarget.id) {
          setSelectedRunbookId(null);
        }
        notify(`Deleted runbook ${deleteTarget.label}.`);
      }
      const detailToRefresh =
        deleteTarget.kind === 'incident' ? null : selectedIncidentId;
      setDeleteTarget(null);
      await refreshWorkspace(detailToRefresh);
    } catch (err) {
      setDeleteError(err instanceof ApiClientError ? err.message : 'Delete failed.');
    } finally {
      setDeleteBusy(false);
    }
  };

  // Contextual breadcrumb + single primary header action
  const sectionLabels: Record<NavSection, string> = {
    overview: 'Overview',
    incidents: 'Incidents',
    actions: 'Action items',
    services: 'Services',
    runbooks: 'Runbooks',
  };

  const breadcrumbs: BreadcrumbItem[] = [
    { label: 'Runlog', onClick: () => handleNavigate('overview') },
    {
      label: sectionLabels[section],
      onClick: selectedIncidentId ? () => setSelectedIncidentId(null) : undefined,
    },
  ];
  if (section === 'incidents' && selectedIncidentId) {
    breadcrumbs.push({ label: incidentDetail?.item.key ?? 'Details' });
  }

  const openReportIncident = () => {
    setEditingIncident(null);
    setIncidentModalOpen(true);
  };

  const openNewService = () => {
    setEditingService(null);
    setServiceModalOpen(true);
  };

  const openNewAction = (incidentId?: string) => {
    setEditingAction(null);
    setDefaultActionIncidentId(incidentId);
    setActionModalOpen(true);
  };

  const openNewRunbook = () => {
    setEditingRunbook(null);
    setRunbookModalOpen(true);
  };

  const primaryAction =
    section === 'services'
      ? { label: 'Add service', onClick: openNewService }
      : section === 'runbooks'
        ? { label: 'New runbook', onClick: openNewRunbook }
        : section === 'actions'
          ? { label: 'New action item', onClick: () => openNewAction() }
          : { label: 'Report incident', onClick: openReportIncident };

  return (
    <>
      <Layout
        activeSection={section}
        onNavigate={handleNavigate}
        breadcrumbs={breadcrumbs}
        primaryAction={primaryAction}
        openIncidentCount={overview?.metrics.openIncidents}
      >
        {section === 'overview' ? (
          <OverviewView
            data={overview}
            loading={overviewLoading}
            error={overviewError}
            onRetry={() => void loadOverview()}
            onOpenIncident={handleOpenIncident}
            onReportIncident={openReportIncident}
            onGoIncidents={() => handleNavigate('incidents')}
            onGoActions={() => handleNavigate('actions')}
            onGoServices={() => handleNavigate('services')}
            onSeedSample={() => void handleSeedSample()}
          />
        ) : null}

        {section === 'incidents' && !selectedIncidentId ? (
          <IncidentsView
            incidents={incidents}
            services={services}
            filters={incidentFilters}
            onChangeFilters={setIncidentFilters}
            loading={incidentsLoading}
            error={incidentsError}
            onRetry={() => void loadFilteredIncidents(incidentFilters)}
            onOpenIncident={handleOpenIncident}
            onReportIncident={openReportIncident}
          />
        ) : null}

        {section === 'incidents' && selectedIncidentId ? (
          <IncidentDetailView
            detail={incidentDetail}
            loading={detailLoading}
            error={detailError}
            onRetry={() => void loadIncidentDetail(selectedIncidentId)}
            onBack={() => setSelectedIncidentId(null)}
            onEditIncident={() => {
              if (!incidentDetail) return;
              setEditingIncident(incidentDetail.item);
              setIncidentModalOpen(true);
            }}
            onDeleteIncident={() => {
              if (!incidentDetail) return;
              setDeleteError(null);
              setDeleteTarget({
                kind: 'incident',
                id: incidentDetail.item._id,
                label: incidentDetail.item.key,
              });
            }}
            onAddActionItem={() => openNewAction(selectedIncidentId)}
            onEditActionItem={(item) => {
              setEditingAction(item);
              setDefaultActionIncidentId(item.incidentId);
              setActionModalOpen(true);
            }}
            onDeleteActionItem={(item) => {
              setDeleteError(null);
              setDeleteTarget({ kind: 'action', id: item._id, label: item.title });
            }}
            onOpenRunbook={handleOpenRunbook}
            onRefresh={() => void refreshWorkspace(selectedIncidentId)}
            onNotify={notify}
          />
        ) : null}

        {section === 'actions' ? (
          <ActionItemsView
            items={actionItems}
            filters={actionFilters}
            onChangeFilters={setActionFilters}
            loading={actionsLoading}
            error={actionsError}
            onRetry={() => void loadActionItems(actionFilters)}
            onCreate={() => openNewAction()}
            onEdit={(item) => {
              setEditingAction(item);
              setDefaultActionIncidentId(item.incidentId);
              setActionModalOpen(true);
            }}
            onDelete={(item) => {
              setDeleteError(null);
              setDeleteTarget({ kind: 'action', id: item._id, label: item.title });
            }}
            onOpenIncident={handleOpenIncident}
            onChanged={() => void refreshWorkspace(selectedIncidentId)}
          />
        ) : null}

        {section === 'services' ? (
          <ServicesView
            services={services}
            loading={servicesLoading}
            error={servicesError}
            onRetry={() => void loadServices()}
            onCreate={openNewService}
            onEdit={(service) => {
              setEditingService(service);
              setServiceModalOpen(true);
            }}
            onDelete={(service) => {
              setDeleteError(null);
              setDeleteTarget({ kind: 'service', id: service._id, label: service.name });
            }}
            onFilterIncidentsByService={(serviceId) => {
              setIncidentFilters({
                search: '',
                status: 'all',
                severity: 'all',
                serviceId,
              });
              setSection('incidents');
              setSelectedIncidentId(null);
            }}
          />
        ) : null}

        {section === 'runbooks' ? (
          <RunbooksView
            runbooks={runbooks}
            services={services}
            selectedId={selectedRunbookId}
            onSelect={setSelectedRunbookId}
            loading={runbooksLoading}
            error={runbooksError}
            onRetry={() => void loadRunbooks()}
            onCreate={openNewRunbook}
            onEdit={(book) => {
              setEditingRunbook(book);
              setRunbookModalOpen(true);
            }}
            onDelete={(book) => {
              setDeleteError(null);
              setDeleteTarget({ kind: 'runbook', id: book._id, label: book.title });
            }}
          />
        ) : null}
      </Layout>

      {/* CRUD Modals */}
      <IncidentModal
        open={incidentModalOpen}
        incident={editingIncident}
        services={services}
        onClose={() => setIncidentModalOpen(false)}
        onNeedService={openNewService}
        onSaved={(saved) => {
          const isNew = !editingIncident;
          notify(isNew ? `Created incident ${saved.key}.` : `Updated ${saved.key}.`);
          if (isNew) {
            setSection('incidents');
            setSelectedIncidentId(saved._id);
          }
          void refreshWorkspace(isNew ? saved._id : selectedIncidentId);
        }}
      />

      <ServiceModal
        open={serviceModalOpen}
        service={editingService}
        onClose={() => setServiceModalOpen(false)}
        onSaved={(saved) => {
          notify(editingService ? `Updated ${saved.name}.` : `Added service ${saved.name}.`);
          void refreshWorkspace(selectedIncidentId);
        }}
      />

      <ActionItemModal
        open={actionModalOpen}
        item={editingAction}
        incidents={allIncidents}
        defaultIncidentId={defaultActionIncidentId}
        onClose={() => setActionModalOpen(false)}
        onSaved={() => {
          notify(editingAction ? 'Updated action item.' : 'Created action item.');
          void refreshWorkspace(selectedIncidentId);
        }}
      />

      <RunbookModal
        open={runbookModalOpen}
        runbook={editingRunbook}
        services={services}
        onClose={() => setRunbookModalOpen(false)}
        onSaved={(saved) => {
          notify(editingRunbook ? `Updated ${saved.title}.` : `Created runbook ${saved.title}.`);
          setSelectedRunbookId(saved._id);
          void refreshWorkspace(selectedIncidentId);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget
            ? `Delete ${deleteTarget.kind === 'action' ? 'action item' : deleteTarget.kind}?`
            : 'Confirm delete'
        }
        message={
          deleteTarget?.kind === 'incident'
            ? `This permanently deletes ${deleteTarget.label}, its response timeline, and all linked follow-up action items.`
            : deleteTarget?.kind === 'service'
              ? `This permanently deletes ${deleteTarget.label}. Services referenced by existing incidents cannot be deleted.`
              : `This permanently deletes "${deleteTarget?.label ?? ''}". This action cannot be undone.`
        }
        confirmLabel="Delete"
        busy={deleteBusy}
        error={deleteError}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        onConfirm={() => void handleConfirmDelete()}
      />

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs text-slate-300 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      ) : null}
    </>
  );
}
