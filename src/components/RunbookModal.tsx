import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, api } from '../lib/api';
import type { RunbookRecord, ServiceRecord } from '../types/api';
import { Modal } from './Modal';

interface RunbookModalProps {
  open: boolean;
  runbook?: RunbookRecord | null;
  services: ServiceRecord[];
  onClose: () => void;
  onSaved: (runbook: RunbookRecord) => void;
}

const INPUT_CLASS =
  'mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none';
const LABEL_CLASS = 'block text-sm font-medium text-slate-700';

export function RunbookModal({
  open,
  runbook,
  services,
  onClose,
  onSaved,
}: RunbookModalProps) {
  const isEditing = Boolean(runbook);

  const [title, setTitle] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [owner, setOwner] = useState('');
  const [trigger, setTrigger] = useState('');
  const [steps, setSteps] = useState<string[]>(['']);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    if (runbook) {
      setTitle(runbook.title);
      setServiceId(runbook.serviceId || runbook.service?._id || '');
      setOwner(runbook.owner);
      setTrigger(runbook.trigger);
      setSteps(runbook.steps.length > 0 ? [...runbook.steps] : ['']);
      setNotes(runbook.notes ?? '');
    } else {
      setTitle('');
      setServiceId('');
      setOwner('');
      setTrigger('');
      setSteps(['', '']);
      setNotes('');
    }
    setFormError(null);
    setFieldErrors({});
  }, [open, runbook]);

  const updateStep = (index: number, value: string) => {
    setSteps((prev) => prev.map((step, i) => (i === index ? value : step)));
  };

  const addStep = () => {
    if (steps.length >= 30) return;
    setSteps((prev) => [...prev, '']);
  };

  const removeStep = (index: number) => {
    if (steps.length <= 1) return;
    setSteps((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const cleanedSteps = steps.map((step) => step.trim()).filter(Boolean);
    const nextErrors: Record<string, string> = {};
    if (title.trim().length < 3) nextErrors.title = 'Title must be at least 3 characters.';
    if (owner.trim().length < 1) nextErrors.owner = 'Owner or team is required.';
    if (trigger.trim().length < 3) nextErrors.trigger = 'Describe when to use this runbook.';
    if (cleanedSteps.length === 0) nextErrors.steps = 'Add at least one checklist step.';

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const payload = {
        title: title.trim(),
        serviceId: serviceId || null,
        owner: owner.trim(),
        trigger: trigger.trim(),
        steps: cleanedSteps,
        notes: notes.trim(),
      };
      const result = runbook
        ? await api.updateRunbook(runbook._id, payload)
        : await api.createRunbook(payload);
      onSaved(result.item);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFieldErrors(err.fieldErrors());
        setFormError(err.message);
      } else {
        setFormError('Could not save runbook. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? () => {} : onClose}
      title={isEditing ? 'Edit runbook' : 'New runbook'}
      description="Write a repeatable step-by-step response checklist for on-call engineers."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </div>
        ) : null}

        <div>
          <label htmlFor="rb-title" className={LABEL_CLASS}>
            Runbook title
          </label>
          <input
            id="rb-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Worker Queue Backlog Drain Procedure"
            maxLength={140}
            className={INPUT_CLASS}
            required
          />
          {fieldErrors.title ? (
            <p className="mt-1 text-xs text-red-700">{fieldErrors.title}</p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="rb-service" className={LABEL_CLASS}>
              Linked service (optional)
            </label>
            <select
              id="rb-service"
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">General / all services</option>
              {services.map((service) => (
                <option key={service._id} value={service._id}>
                  {service.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="rb-owner" className={LABEL_CLASS}>
              Owner team
            </label>
            <input
              id="rb-owner"
              type="text"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="e.g., Platform"
              maxLength={60}
              className={INPUT_CLASS}
              required
            />
            {fieldErrors.owner ? (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.owner}</p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="rb-trigger" className={LABEL_CLASS}>
            When to use this runbook
          </label>
          <input
            id="rb-trigger"
            type="text"
            value={trigger}
            onChange={(e) => setTrigger(e.target.value)}
            placeholder="e.g., Pending jobs climb for 10+ minutes or workers restart with OOMKilled."
            maxLength={260}
            className={INPUT_CLASS}
            required
          />
          {fieldErrors.trigger ? (
            <p className="mt-1 text-xs text-red-700">{fieldErrors.trigger}</p>
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <span className={LABEL_CLASS}>Checklist steps</span>
            <button
              type="button"
              onClick={addStep}
              disabled={steps.length >= 30}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add step
            </button>
          </div>
          <div className="mt-2 space-y-2">
            {steps.map((step, index) => (
              <div key={index} className="flex items-center gap-2">
                <span className="w-6 shrink-0 text-right font-mono text-xs tabular-nums text-slate-500">
                  {index + 1}.
                </span>
                <input
                  type="text"
                  value={step}
                  onChange={(e) => updateStep(index, e.target.value)}
                  placeholder={`Step ${index + 1}`}
                  maxLength={400}
                  aria-label={`Step ${index + 1}`}
                  className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeStep(index)}
                  disabled={steps.length <= 1}
                  aria-label={`Remove step ${index + 1}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-red-700 disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          {fieldErrors.steps ? (
            <p className="mt-1 text-xs text-red-700">{fieldErrors.steps}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="rb-notes" className={LABEL_CLASS}>
            Escalation notes or cautions (optional)
          </label>
          <textarea
            id="rb-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Important guardrails to keep in mind before running commands."
            maxLength={1500}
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
            {submitting ? 'Saving...' : isEditing ? 'Save changes' : 'Create runbook'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
