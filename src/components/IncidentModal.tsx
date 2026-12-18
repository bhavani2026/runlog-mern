import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, api } from '../lib/api';
import type {
  IncidentRecord,
  IncidentSeverity,
  IncidentStatus,
  ServiceRecord,
} from '../types/api';
import { Modal } from './Modal';

interface IncidentModalProps {
  open: boolean;
  incident?: IncidentRecord | null;
  services: ServiceRecord[];
  onClose: () => void;
  onSaved: (incident: IncidentRecord) => void;
  onNeedService: () => void;
}

const INPUT_CLASS =
  'mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none';
const LABEL_CLASS = 'block text-sm font-medium text-slate-700';

export function IncidentModal({
  open,
  incident,
  services,
  onClose,
  onSaved,
  onNeedService,
}: IncidentModalProps) {
  const isEditing = Boolean(incident);

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [impact, setImpact] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [severity, setSeverity] = useState<IncidentSeverity>('sev2');
  const [status, setStatus] = useState<IncidentStatus>('investigating');
  const [assignee, setAssignee] = useState('');
  const [actor, setActor] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    if (incident) {
      setTitle(incident.title);
      setSummary(incident.summary);
      setImpact(incident.impact ?? '');
      setRootCause(incident.rootCause ?? '');
      setServiceId(incident.serviceId || incident.service?._id || services[0]?._id || '');
      setSeverity(incident.severity);
      setStatus(incident.status);
      setAssignee(incident.assignee === 'Unassigned' ? '' : incident.assignee);
    } else {
      setTitle('');
      setSummary('');
      setImpact('');
      setRootCause('');
      setServiceId(services[0]?._id ?? '');
      setSeverity('sev2');
      setStatus('investigating');
      setAssignee('');
    }
    setActor('');
    setFormError(null);
    setFieldErrors({});
  }, [open, incident, services]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const nextErrors: Record<string, string> = {};
    if (title.trim().length < 4) nextErrors.title = 'Enter a title of at least 4 characters.';
    if (summary.trim().length < 8) nextErrors.summary = 'Provide a summary of at least 8 characters.';
    if (!serviceId) nextErrors.serviceId = 'Select an affected service.';

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      if (incident) {
        const result = await api.updateIncident(incident._id, {
          title: title.trim(),
          summary: summary.trim(),
          impact: impact.trim(),
          rootCause: rootCause.trim(),
          serviceId,
          severity,
          status,
          assignee: assignee.trim() || 'Unassigned',
          updatedBy: actor.trim() || undefined,
        });
        onSaved(result.item);
      } else {
        const result = await api.createIncident({
          title: title.trim(),
          summary: summary.trim(),
          impact: impact.trim(),
          rootCause: rootCause.trim(),
          serviceId,
          severity,
          status,
          assignee: assignee.trim() || 'Unassigned',
          reporter: actor.trim() || undefined,
        });
        onSaved(result.item);
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFieldErrors(err.fieldErrors());
        setFormError(err.message);
      } else {
        setFormError('Could not save incident. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? () => {} : onClose}
      title={isEditing ? `Edit ${incident?.key}` : 'Report incident'}
      description={
        isEditing
          ? 'Update severity, status, owner, or post-incident findings. Status and severity changes are recorded in the timeline.'
          : 'Log a new incident against a service and start its response timeline.'
      }
      size="lg"
    >
      {services.length === 0 ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Every incident must be linked to a service. Add at least one service first.
          </p>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNeedService();
              }}
              className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
            >
              Add service
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError ? (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          ) : null}

          <div>
            <label htmlFor="inc-title" className={LABEL_CLASS}>
              Title
            </label>
            <input
              id="inc-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Elevated 502 responses on checkout webhook retries"
              maxLength={140}
              className={INPUT_CLASS}
              required
            />
            {fieldErrors.title ? (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.title}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="inc-service" className={LABEL_CLASS}>
                Affected service
              </label>
              <select
                id="inc-service"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className={INPUT_CLASS}
              >
                {services.map((service) => (
                  <option key={service._id} value={service._id}>
                    {service.name}
                  </option>
                ))}
              </select>
              {fieldErrors.serviceId ? (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.serviceId}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="inc-severity" className={LABEL_CLASS}>
                Severity
              </label>
              <select
                id="inc-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as IncidentSeverity)}
                className={INPUT_CLASS}
              >
                <option value="sev1">Sev 1 — Critical outage</option>
                <option value="sev2">Sev 2 — Major degradation</option>
                <option value="sev3">Sev 3 — Minor impact</option>
                <option value="sev4">Sev 4 — Low / internal</option>
              </select>
            </div>

            <div>
              <label htmlFor="inc-status" className={LABEL_CLASS}>
                Status
              </label>
              <select
                id="inc-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as IncidentStatus)}
                className={INPUT_CLASS}
              >
                <option value="investigating">Investigating</option>
                <option value="identified">Identified</option>
                <option value="monitoring">Monitoring</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="inc-summary" className={LABEL_CLASS}>
              Summary
            </label>
            <textarea
              id="inc-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe what failed, when it started, and what is currently observed."
              maxLength={2000}
              className={INPUT_CLASS}
              required
            />
            {fieldErrors.summary ? (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.summary}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="inc-assignee" className={LABEL_CLASS}>
                Incident owner
              </label>
              <input
                id="inc-assignee"
                type="text"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="e.g., Priya Nair"
                maxLength={60}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="inc-actor" className={LABEL_CLASS}>
                {isEditing ? 'Updated by (optional)' : 'Reported by (optional)'}
              </label>
              <input
                id="inc-actor"
                type="text"
                value={actor}
                onChange={(e) => setActor(e.target.value)}
                placeholder="e.g., Karthik Iyer"
                maxLength={60}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="inc-impact" className={LABEL_CLASS}>
              Customer or team impact (optional)
            </label>
            <input
              id="inc-impact"
              type="text"
              value={impact}
              onChange={(e) => setImpact(e.target.value)}
              placeholder="e.g., ~6% of webhook confirmations delayed by 4–8 minutes"
              maxLength={500}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="inc-root-cause" className={LABEL_CLASS}>
              Root cause (optional)
            </label>
            <textarea
              id="inc-root-cause"
              rows={2}
              value={rootCause}
              onChange={(e) => setRootCause(e.target.value)}
              placeholder="Document the underlying cause once identified."
              maxLength={1500}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save changes' : 'Create incident'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
