import type {
  ActionPriority,
  ActionStatus,
  IncidentSeverity,
  IncidentStatus,
  ServiceEnvironment,
  ServiceTier,
  TimelineKind,
} from '../types/api';

export const SEVERITY_LABEL: Record<IncidentSeverity, string> = {
  sev1: 'Sev 1',
  sev2: 'Sev 2',
  sev3: 'Sev 3',
  sev4: 'Sev 4',
};

export const SEVERITY_TONE: Record<IncidentSeverity, string> = {
  sev1: 'text-red-700 font-semibold',
  sev2: 'text-orange-700 font-medium',
  sev3: 'text-amber-700 font-medium',
  sev4: 'text-slate-600 font-medium',
};

export const INCIDENT_STATUS_LABEL: Record<IncidentStatus, string> = {
  investigating: 'Investigating',
  identified: 'Identified',
  monitoring: 'Monitoring',
  resolved: 'Resolved',
};

export const INCIDENT_STATUS_TONE: Record<IncidentStatus, string> = {
  investigating: 'text-red-700 font-medium',
  identified: 'text-orange-700 font-medium',
  monitoring: 'text-amber-700 font-medium',
  resolved: 'text-emerald-700 font-medium',
};

export const TIMELINE_KIND_LABEL: Record<TimelineKind, string> = {
  update: 'Update',
  status: 'Status change',
  mitigation: 'Mitigation',
  note: 'Note',
};

export const ACTION_PRIORITY_LABEL: Record<ActionPriority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const ACTION_PRIORITY_TONE: Record<ActionPriority, string> = {
  high: 'text-red-700 font-medium',
  medium: 'text-amber-700 font-medium',
  low: 'text-slate-600',
};

export const ACTION_STATUS_LABEL: Record<ActionStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  done: 'Done',
};

export const ACTION_STATUS_TONE: Record<ActionStatus, string> = {
  open: 'text-slate-800 font-medium',
  in_progress: 'text-blue-700 font-medium',
  done: 'text-emerald-700 font-medium',
};

export const ENVIRONMENT_LABEL: Record<ServiceEnvironment, string> = {
  production: 'Production',
  staging: 'Staging',
  shared: 'Shared',
};

export const TIER_LABEL: Record<ServiceTier, string> = {
  'tier-1': 'Tier 1',
  'tier-2': 'Tier 2',
  'tier-3': 'Tier 3',
};

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateOnly(iso: string | null | undefined): string {
  if (!iso) return 'No due date';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'No due date';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function isOverdue(iso: string | null | undefined, status: ActionStatus): boolean {
  if (!iso || status === 'done') return false;
  const due = new Date(iso);
  if (Number.isNaN(due.getTime())) return false;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return due.getTime() < today.getTime();
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffMinutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (diffMinutes < 1) return 'Just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatDateTime(iso);
}

export function formatDurationMinutes(minutes: number | null): string {
  if (minutes === null) return '—';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (hours < 24) {
    return rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function computeDurationBetween(startIso: string, endIso: string | null): string {
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end)) return '—';
  const mins = Math.max(0, Math.round((end - start) / 60000));
  return formatDurationMinutes(mins);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function safeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
