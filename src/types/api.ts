export type ServiceEnvironment = 'production' | 'staging' | 'shared';
export type ServiceTier = 'tier-1' | 'tier-2' | 'tier-3';

export type IncidentSeverity = 'sev1' | 'sev2' | 'sev3' | 'sev4';
export type IncidentStatus = 'investigating' | 'identified' | 'monitoring' | 'resolved';
export type TimelineKind = 'update' | 'status' | 'mitigation' | 'note';

export type ActionPriority = 'high' | 'medium' | 'low';
export type ActionStatus = 'open' | 'in_progress' | 'done';

export interface ServiceRef {
  _id: string;
  name: string;
  slug: string;
  team: string;
  environment: ServiceEnvironment;
  tier: ServiceTier;
  repoUrl?: string;
}

export interface ServiceRecord extends ServiceRef {
  description: string;
  repoUrl: string;
  openIncidents: number;
  totalIncidents: number;
  runbookCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TimelineEntry {
  _id: string;
  author: string;
  message: string;
  kind: TimelineKind;
  createdAt: string;
}

export interface IncidentRecord {
  _id: string;
  key: string;
  title: string;
  summary: string;
  impact: string;
  rootCause: string;
  serviceId: string;
  service: ServiceRef | null;
  severity: IncidentSeverity;
  status: IncidentStatus;
  assignee: string;
  startedAt: string;
  resolvedAt: string | null;
  timeline: TimelineEntry[];
  openActionCount?: number;
  totalActionCount?: number;
  timelineCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface IncidentRef {
  _id: string;
  key: string;
  title: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
}

export interface ActionItemRecord {
  _id: string;
  incidentId: string;
  incident: IncidentRef | null;
  title: string;
  notes: string;
  owner: string;
  priority: ActionPriority;
  status: ActionStatus;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RunbookRecord {
  _id: string;
  title: string;
  serviceId: string | null;
  service: ServiceRef | null;
  trigger: string;
  owner: string;
  steps: string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface OverviewResponse {
  metrics: {
    openIncidents: number;
    sev1Open: number;
    resolvedIncidents: number;
    totalIncidents: number;
    mttrMinutes: number | null;
    openActionItems: number;
    overdueActionItems: number;
    totalServices: number;
    totalRunbooks: number;
    severityCounts: Record<IncidentSeverity, number>;
  };
  activeIncidents: Array<{
    _id: string;
    key: string;
    title: string;
    severity: IncidentSeverity;
    status: IncidentStatus;
    assignee: string;
    startedAt: string;
    updatedAt: string;
    service: ServiceRef | null;
  }>;
  openActionItems: Array<{
    _id: string;
    title: string;
    owner: string;
    priority: ActionPriority;
    status: ActionStatus;
    dueDate: string | null;
    incident: IncidentRef | null;
  }>;
  serviceSummary: Array<{
    _id: string;
    name: string;
    slug: string;
    team: string;
    environment: ServiceEnvironment;
    tier: ServiceTier;
    openIncidents: number;
  }>;
}

export interface IncidentDetailResponse {
  item: IncidentRecord;
  actionItems: ActionItemRecord[];
  relatedRunbooks: Array<Pick<RunbookRecord, '_id' | 'title' | 'trigger' | 'owner' | 'steps' | 'updatedAt'>>;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: ApiErrorDetail[];
  };
}
