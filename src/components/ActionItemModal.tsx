import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, api } from '../lib/api';
import { toDateInputValue } from '../lib/format';
import type { ActionItemRecord, ActionPriority, ActionStatus, IncidentRecord } from '../types/api';
import { Modal } from './Modal';

interface ActionItemModalProps {
  open: boolean;
  item?: ActionItemRecord | null;
  incidents: IncidentRecord[];
  defaultIncidentId?: string;
  onClose: () => void;
  onSaved: (item: ActionItemRecord) => void;
}

const INPUT_CLASS =
  'mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none';
const LABEL_CLASS = 'block text-sm font-medium text-slate-700';

export function ActionItemModal({
  open,
  item,
  incidents,
  defaultIncidentId,
  onClose,
  onSaved,
}: ActionItemModalProps) {
  const isEditing = Boolean(item);

  const [incidentId, setIncidentId] = useState('');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [owner, setOwner] = useState('');
  const [priority, setPriority] = useState<ActionPriority>('medium');
  const [status, setStatus] = useState<ActionStatus>('open');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    if (item) {
      setIncidentId(item.incidentId || item.incident?._id || '');
      setTitle(item.title);
      setNotes(item.notes ?? '');
      setOwner(item.owner);
      setPriority(item.priority);
      setStatus(item.status);
      setDueDate(toDateInputValue(item.dueDate));
    } else {
      setIncidentId(defaultIncidentId || incidents[0]?._id || '');
      setTitle('');
      setNotes('');
      setOwner('');
      setPriority('medium');
      setStatus('open');
      setDueDate('');
    }
    setFormError(null);
    setFieldErrors({});
  }, [open, item, defaultIncidentId, incidents]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const nextErrors: Record<string, string> = {};
    if (!isEditing && !incidentId) nextErrors.incidentId = 'Select a parent incident.';
    if (title.trim().length < 3) nextErrors.title = 'Title must be at least 3 characters.';
    if (owner.trim().length < 1) nextErrors.owner = 'Owner is required.';

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const normalizedDueDate = dueDate ? `${dueDate}T00:00:00.000Z` : null;
      const result = item
        ? await api.updateActionItem(item._id, {
            title: title.trim(),
            notes: notes.trim(),
            owner: owner.trim(),
            priority,
            status,
            dueDate: normalizedDueDate,
          })
        : await api.createActionItem({
            incidentId,
            title: title.trim(),
            notes: notes.trim(),
            owner: owner.trim(),
            priority,
            status,
            dueDate: normalizedDueDate,
          });
      onSaved(result.item);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFieldErrors(err.fieldErrors());
        setFormError(err.message);
      } else {
        setFormError('Could not save action item. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? () => {} : onClose}
      title={isEditing ? 'Edit action item' : 'New action item'}
      description="Track a concrete remediation or follow-up task tied to an incident."
    >
      {!isEditing && incidents.length === 0 ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Action items are linked to an incident. Report an incident before creating follow-up tasks.
          </p>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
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

          {!isEditing ? (
            <div>
              <label htmlFor="act-incident" className={LABEL_CLASS}>
                Incident
              </label>
              <select
                id="act-incident"
                value={incidentId}
                onChange={(e) => setIncidentId(e.target.value)}
                disabled={Boolean(defaultIncidentId)}
                className={`${INPUT_CLASS} disabled:bg-slate-100`}
              >
                {incidents.map((inc) => (
                  <option key={inc._id} value={inc._id}>
                    {inc.key} — {inc.title}
                  </option>
                ))}
              </select>
              {fieldErrors.incidentId ? (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.incidentId}</p>
              ) : null}
            </div>
          ) : null}

          <div>
            <label htmlFor="act-title" className={LABEL_CLASS}>
              Task title
            </label>
            <input
              id="act-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Add statement timeout to reporting replica role"
              maxLength={160}
              className={INPUT_CLASS}
              required
            />
            {fieldErrors.title ? (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.title}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="act-owner" className={LABEL_CLASS}>
                Owner
              </label>
              <input
                id="act-owner"
                type="text"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                placeholder="e.g., Meera Kulkarni"
                maxLength={60}
                className={INPUT_CLASS}
                required
              />
              {fieldErrors.owner ? (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.owner}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="act-due" className={LABEL_CLASS}>
                Due date (optional)
              </label>
              <input
                id="act-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="act-priority" className={LABEL_CLASS}>
                Priority
              </label>
              <select
                id="act-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ActionPriority)}
                className={INPUT_CLASS}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div>
              <label htmlFor="act-status" className={LABEL_CLASS}>
                Status
              </label>
              <select
                id="act-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ActionStatus)}
                className={INPUT_CLASS}
              >
                <option value="open">Open</option>
                <option value="in_progress">In progress</option>
                <option value="done">Done</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="act-notes" className={LABEL_CLASS}>
              Notes (optional)
            </label>
            <textarea
              id="act-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Acceptance criteria or verification details."
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save changes' : 'Create action item'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
