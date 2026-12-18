import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../app.ts';
import { connectDatabase, disconnectDatabase } from '../config/db.ts';
import { resetAndSeedSampleData } from '../utils/seed.ts';

let baseUrl = '';
let closeServer: () => Promise<void>;

async function apiFetch(path: string, init?: RequestInit) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

before(async () => {
  await connectDatabase('');
  await resetAndSeedSampleData();

  const app = createApp();
  await new Promise<void>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const address = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${address.port}`;
      closeServer = () =>
        new Promise<void>((done) => {
          server.close(() => done());
        });
      resolve();
    });
  });
});

after(async () => {
  if (closeServer) {
    await closeServer();
  }
  await disconnectDatabase();
});

describe('Health, seed, and overview endpoints', () => {
  it('returns healthy status when connected to MongoDB', async () => {
    const { status, body } = await apiFetch('/api/health');
    assert.equal(status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.database, 'connected');
  });

  it('does not overwrite existing data when /api/seed is called', async () => {
    const { status, body } = await apiFetch('/api/seed', { method: 'POST' });
    assert.equal(status, 200);
    assert.equal(body.seeded, false);
  });

  it('returns computed overview metrics and lists', async () => {
    const { status, body } = await apiFetch('/api/overview');
    assert.equal(status, 200);
    assert.equal(body.metrics.totalServices, 5);
    assert.equal(body.metrics.totalIncidents, 5);
    assert.equal(body.metrics.openIncidents, 3);
    assert.equal(body.metrics.sev1Open, 1);
    assert.ok(typeof body.metrics.mttrMinutes === 'number' && body.metrics.mttrMinutes > 0);
    assert.equal(body.activeIncidents.length, 3);
  });

  it('returns 404 JSON for unknown API endpoints', async () => {
    const { status, body } = await apiFetch('/api/does-not-exist');
    assert.equal(status, 404);
    assert.equal(body.error.code, 'NOT_FOUND');
  });
});

describe('Services API validation and CRUD', () => {
  let createdServiceId = '';

  it('rejects invalid slugs and non-HTTP repository URLs', async () => {
    const { status, body } = await apiFetch('/api/services', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Bad Service',
        slug: 'INVALID SLUG!',
        team: 'Core',
        repoUrl: 'javascript:alert(1)',
      }),
    });
    assert.equal(status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });

  it('rejects NoSQL operator objects in body fields', async () => {
    const { status } = await apiFetch('/api/services', {
      method: 'POST',
      body: JSON.stringify({
        name: { $ne: '' },
        slug: 'operator-test',
        team: 'Core',
      }),
    });
    assert.equal(status, 400);
  });

  it('creates, enforces unique slug, updates, and deletes a service', async () => {
    const created = await apiFetch('/api/services', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Billing Ledger',
        slug: 'billing-ledger',
        team: 'Finance',
        environment: 'production',
        tier: 'tier-2',
        description: 'Stores immutable invoice ledger entries.',
        repoUrl: 'https://github.com/example-org/billing-ledger',
      }),
    });
    assert.equal(created.status, 201);
    createdServiceId = created.body.item._id;

    const duplicate = await apiFetch('/api/services', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Duplicate Billing',
        slug: 'billing-ledger',
        team: 'Finance',
      }),
    });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.error.code, 'DUPLICATE_RECORD');

    const updated = await apiFetch(`/api/services/${createdServiceId}`, {
      method: 'PATCH',
      body: JSON.stringify({ tier: 'tier-1' }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.item.tier, 'tier-1');

    const deleted = await apiFetch(`/api/services/${createdServiceId}`, {
      method: 'DELETE',
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.deletedId, createdServiceId);
  });

  it('prevents deleting a service referenced by existing incidents', async () => {
    const list = await apiFetch('/api/services');
    const payments = list.body.items.find((s: { slug: string }) => s.slug === 'payments-api');
    assert.ok(payments);

    const attempt = await apiFetch(`/api/services/${payments._id}`, { method: 'DELETE' });
    assert.equal(attempt.status, 409);
    assert.equal(attempt.body.error.code, 'SERVICE_IN_USE');
  });
});

describe('Incidents, timeline, action items, and runbooks workflow', () => {
  it('supports full incident lifecycle, timeline updates, action items, and cascade delete', async () => {
    const servicesRes = await apiFetch('/api/services');
    const serviceId = servicesRes.body.items[0]._id;

    // Invalid ID returns 400
    const badGet = await apiFetch('/api/incidents/not-an-object-id');
    assert.equal(badGet.status, 400);

    // Create incident
    const createRes = await apiFetch('/api/incidents', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Webhook signature mismatch in test run',
        summary: 'Automated integration test verifying incident creation and timeline tracking.',
        serviceId,
        severity: 'sev2',
        status: 'investigating',
        assignee: 'Test Engineer',
        reporter: 'Test Suite',
      }),
    });
    assert.equal(createRes.status, 201);
    const incidentId = createRes.body.item._id;
    assert.match(createRes.body.item.key, /^INC-\d+$/);
    assert.equal(createRes.body.item.timeline.length, 1);

    // Post timeline update
    const timelineRes = await apiFetch(`/api/incidents/${incidentId}/timeline`, {
      method: 'POST',
      body: JSON.stringify({
        author: 'Test Engineer',
        kind: 'mitigation',
        message: 'Reloaded webhook signing secret.',
      }),
    });
    assert.equal(timelineRes.status, 201);
    assert.equal(timelineRes.body.item.timeline.length, 2);

    // Resolve incident -> sets resolvedAt and adds status change timeline entry
    const resolveRes = await apiFetch(`/api/incidents/${incidentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'resolved', updatedBy: 'Test Engineer' }),
    });
    assert.equal(resolveRes.status, 200);
    assert.ok(resolveRes.body.item.resolvedAt);
    assert.equal(resolveRes.body.item.timeline.length, 3);

    // Create action item with dueDate
    const dueDate = '2027-01-15T00:00:00.000Z';
    const actionRes = await apiFetch('/api/action-items', {
      method: 'POST',
      body: JSON.stringify({
        incidentId,
        title: 'Add regression test for signing secret reload',
        owner: 'Test Engineer',
        priority: 'high',
        status: 'open',
        dueDate,
      }),
    });
    assert.equal(actionRes.status, 201);
    const actionId = actionRes.body.item._id;

    // PATCH only status -> dueDate must be preserved (not cleared)
    const patchAction = await apiFetch(`/api/action-items/${actionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'in_progress' }),
    });
    assert.equal(patchAction.status, 200);
    assert.equal(patchAction.body.item.status, 'in_progress');
    assert.equal(patchAction.body.item.dueDate, dueDate);

    // Delete incident -> cascades to action items
    const delRes = await apiFetch(`/api/incidents/${incidentId}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);

    const remainingActions = await apiFetch(`/api/action-items?incidentId=${incidentId}`);
    assert.equal(remainingActions.status, 200);
    assert.equal(remainingActions.body.items.length, 0);
  });

  it('filters incidents by open status and search text safely', async () => {
    const openRes = await apiFetch('/api/incidents?status=open');
    assert.equal(openRes.status, 200);
    assert.ok(openRes.body.items.every((i: { status: string }) => i.status !== 'resolved'));

    const searchRes = await apiFetch('/api/incidents?search=webhook');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.items.length, 1);

    // Regex special characters in search should be escaped, not fail with 500
    const regexRes = await apiFetch('/api/incidents?search=(((test');
    assert.equal(regexRes.status, 200);
  });

  it('creates, updates, and deletes a runbook', async () => {
    const createRes = await apiFetch('/api/runbooks', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Redis Cache Flush Procedure',
        trigger: 'Stale configuration keys persist across API nodes.',
        owner: 'Platform',
        steps: ['Verify cache namespace prefix.', 'Run targeted key scan and delete.'],
        notes: 'Avoid running FLUSHALL on shared clusters.',
      }),
    });
    assert.equal(createRes.status, 201);
    const runbookId = createRes.body.item._id;

    const updateRes = await apiFetch(`/api/runbooks/${runbookId}`, {
      method: 'PATCH',
      body: JSON.stringify({ owner: 'Infrastructure' }),
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.item.owner, 'Infrastructure');

    const delRes = await apiFetch(`/api/runbooks/${runbookId}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
  });
});
