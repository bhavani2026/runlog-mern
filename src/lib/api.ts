import type {
  ActionItemRecord,
  ActionPriority,
  ActionStatus,
  ApiErrorDetail,
  ApiErrorPayload,
  IncidentDetailResponse,
  IncidentRecord,
  IncidentSeverity,
  IncidentStatus,
  OverviewResponse,
  RunbookRecord,
  ServiceEnvironment,
  ServiceRecord,
  ServiceTier,
  TimelineEntry,
  TimelineKind,
} from '../types/api';

export class ApiClientError extends Error {
  status: number;
  code: string;
  details: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[] = []) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  fieldErrors(): Record<string, string> {
    const map: Record<string, string> = {};
    for (const detail of this.details) {
      if (!map[detail.field]) {
        map[detail.field] = detail.message;
      }
    }
    return map;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Could not reach the server. Check that the backend is running and try again.',
    );
  }

  let data: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  }

  if (!response.ok) {
    const payload = (data ?? {}) as ApiErrorPayload;
    throw new ApiClientError(
      response.status,
      payload.error?.code ?? 'REQUEST_FAILED',
      payload.error?.message ?? `Request failed with status ${response.status}.`,
      payload.error?.details ?? [],
    );
  }

  return data as T;
}

function buildQuery(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && value.trim() !== '') {
      search.set(key, value.trim());
    }
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

export const api = {
  getOverview: () => request<OverviewResponse>('/api/overview'),

  seedWorkspace: () =>
    request<{ seeded: boolean; message: string }>('/api/seed', { method: 'POST' }),

  listServices: (params: { search?: string; environment?: string; tier?: string } = {}) =>
    request<{ items: ServiceRecord[] }>(`/api/services${buildQuery(params)}`),

  createService: (payload: {
    name: string;
    slug: string;
    team: string;
    environment: ServiceEnvironment;
    tier: ServiceTier;
    description: string;
    repoUrl: string;
  }) =>
    request<{ item: ServiceRecord }>('/api/services', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateService: (
    id: string,
    payload: Partial<{
      name: string;
      slug: string;
      team: string;
      environment: ServiceEnvironment;
      tier: ServiceTier;
      description: string;
      repoUrl: string;
    }>,
  ) =>
    request<{ item: ServiceRecord }>(`/api/services/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteService: (id: string) =>
    request<{ deletedId: string }>(`/api/services/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listIncidents: (
    params: { search?: string; status?: string; severity?: string; serviceId?: string } = {},
  ) => request<{ items: IncidentRecord[] }>(`/api/incidents${buildQuery(params)}`),

  getIncident: (id: string) =>
    request<IncidentDetailResponse>(`/api/incidents/${encodeURIComponent(id)}`),

  createIncident: (payload: {
    title: string;
    summary: string;
    impact: string;
    rootCause: string;
    serviceId: string;
    severity: IncidentSeverity;
    status: IncidentStatus;
    assignee: string;
    reporter?: string;
  }) =>
    request<{ item: IncidentRecord }>('/api/incidents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateIncident: (
    id: string,
    payload: Partial<{
      title: string;
      summary: string;
      impact: string;
      rootCause: string;
      serviceId: string;
      severity: IncidentSeverity;
      status: IncidentStatus;
      assignee: string;
      updatedBy: string;
    }>,
  ) =>
    request<{ item: IncidentRecord }>(`/api/incidents/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  addTimelineEntry: (
    id: string,
    payload: { author: string; message: string; kind: TimelineKind },
  ) =>
    request<{ entry: TimelineEntry; item: IncidentRecord }>(
      `/api/incidents/${encodeURIComponent(id)}/timeline`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  deleteIncident: (id: string) =>
    request<{ deletedId: string }>(`/api/incidents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listActionItems: (
    params: { search?: string; status?: string; priority?: string; incidentId?: string } = {},
  ) => request<{ items: ActionItemRecord[] }>(`/api/action-items${buildQuery(params)}`),

  createActionItem: (payload: {
    incidentId: string;
    title: string;
    notes: string;
    owner: string;
    priority: ActionPriority;
    status: ActionStatus;
    dueDate: string | null;
  }) =>
    request<{ item: ActionItemRecord }>('/api/action-items', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateActionItem: (
    id: string,
    payload: Partial<{
      title: string;
      notes: string;
      owner: string;
      priority: ActionPriority;
      status: ActionStatus;
      dueDate: string | null;
    }>,
  ) =>
    request<{ item: ActionItemRecord }>(`/api/action-items/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteActionItem: (id: string) =>
    request<{ deletedId: string }>(`/api/action-items/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listRunbooks: (params: { search?: string; serviceId?: string } = {}) =>
    request<{ items: RunbookRecord[] }>(`/api/runbooks${buildQuery(params)}`),

  createRunbook: (payload: {
    title: string;
    serviceId: string | null;
    trigger: string;
    owner: string;
    steps: string[];
    notes: string;
  }) =>
    request<{ item: RunbookRecord }>('/api/runbooks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRunbook: (
    id: string,
    payload: Partial<{
      title: string;
      serviceId: string | null;
      trigger: string;
      owner: string;
      steps: string[];
      notes: string;
    }>,
  ) =>
    request<{ item: RunbookRecord }>(`/api/runbooks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteRunbook: (id: string) =>
    request<{ deletedId: string }>(`/api/runbooks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
