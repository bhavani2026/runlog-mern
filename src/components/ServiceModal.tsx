import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, api } from '../lib/api';
import { safeExternalUrl, slugify } from '../lib/format';
import type { ServiceEnvironment, ServiceRecord, ServiceTier } from '../types/api';
import { Modal } from './Modal';

interface ServiceModalProps {
  open: boolean;
  service?: ServiceRecord | null;
  onClose: () => void;
  onSaved: (service: ServiceRecord) => void;
}

const INPUT_CLASS =
  'mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none';
const LABEL_CLASS = 'block text-sm font-medium text-slate-700';

export function ServiceModal({ open, service, onClose, onSaved }: ServiceModalProps) {
  const isEditing = Boolean(service);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [team, setTeam] = useState('');
  const [environment, setEnvironment] = useState<ServiceEnvironment>('production');
  const [tier, setTier] = useState<ServiceTier>('tier-2');
  const [description, setDescription] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    if (service) {
      setName(service.name);
      setSlug(service.slug);
      setSlugTouched(true);
      setTeam(service.team);
      setEnvironment(service.environment);
      setTier(service.tier);
      setDescription(service.description ?? '');
      setRepoUrl(service.repoUrl ?? '');
    } else {
      setName('');
      setSlug('');
      setSlugTouched(false);
      setTeam('');
      setEnvironment('production');
      setTier('tier-2');
      setDescription('');
      setRepoUrl('');
    }
    setFormError(null);
    setFieldErrors({});
  }, [open, service]);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) {
      setSlug(slugify(value));
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) nextErrors.name = 'Name must be at least 2 characters.';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim())) {
      nextErrors.slug = 'Use lowercase letters, numbers, and hyphens only.';
    }
    if (team.trim().length < 2) nextErrors.team = 'Owner team is required.';
    if (repoUrl.trim() && !safeExternalUrl(repoUrl.trim())) {
      nextErrors.repoUrl = 'Enter a valid http:// or https:// URL.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const payload = {
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        team: team.trim(),
        environment,
        tier,
        description: description.trim(),
        repoUrl: repoUrl.trim(),
      };
      const result = service
        ? await api.updateService(service._id, payload)
        : await api.createService(payload);
      onSaved(result.item);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFieldErrors(err.fieldErrors());
        setFormError(err.message);
      } else {
        setFormError('Could not save service. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? () => {} : onClose}
      title={isEditing ? 'Edit service' : 'Add service'}
      description="Register a monitored application or infrastructure component."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="svc-name" className={LABEL_CLASS}>
              Service name
            </label>
            <input
              id="svc-name"
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g., Notification API"
              maxLength={80}
              className={INPUT_CLASS}
              required
            />
            {fieldErrors.name ? (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.name}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="svc-slug" className={LABEL_CLASS}>
              Identifier slug
            </label>
            <input
              id="svc-slug"
              type="text"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase());
              }}
              placeholder="notification-api"
              maxLength={80}
              className={`${INPUT_CLASS} font-mono`}
              required
            />
            {fieldErrors.slug ? (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.slug}</p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="svc-team" className={LABEL_CLASS}>
              Owner team
            </label>
            <input
              id="svc-team"
              type="text"
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              placeholder="Platform"
              maxLength={60}
              className={INPUT_CLASS}
              required
            />
            {fieldErrors.team ? (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.team}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="svc-env" className={LABEL_CLASS}>
              Environment
            </label>
            <select
              id="svc-env"
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as ServiceEnvironment)}
              className={INPUT_CLASS}
            >
              <option value="production">Production</option>
              <option value="staging">Staging</option>
              <option value="shared">Shared</option>
            </select>
          </div>

          <div>
            <label htmlFor="svc-tier" className={LABEL_CLASS}>
              Criticality tier
            </label>
            <select
              id="svc-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as ServiceTier)}
              className={INPUT_CLASS}
            >
              <option value="tier-1">Tier 1 — Critical</option>
              <option value="tier-2">Tier 2 — Standard</option>
              <option value="tier-3">Tier 3 — Low</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="svc-desc" className={LABEL_CLASS}>
            Description (optional)
          </label>
          <textarea
            id="svc-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief note on what this service owns."
            maxLength={400}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="svc-repo" className={LABEL_CLASS}>
            Repository URL (optional)
          </label>
          <input
            id="svc-repo"
            type="url"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="https://github.com/your-org/service"
            maxLength={300}
            className={INPUT_CLASS}
          />
          {fieldErrors.repoUrl ? (
            <p className="mt-1 text-xs text-red-700">{fieldErrors.repoUrl}</p>
          ) : null}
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
            {submitting ? 'Saving...' : isEditing ? 'Save changes' : 'Add service'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
