import mongoose from 'mongoose';
import { ActionItem } from '../models/ActionItem.ts';
import { Counter } from '../models/Counter.ts';
import { Incident } from '../models/Incident.ts';
import { Runbook } from '../models/Runbook.ts';
import { Service } from '../models/Service.ts';

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function daysFromNow(days: number): Date {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

export async function seedIfEmpty(): Promise<boolean> {
  const existingServices = await Service.countDocuments();
  const existingIncidents = await Incident.countDocuments();
  if (existingServices > 0 || existingIncidents > 0) {
    return false;
  }

  await resetAndSeedSampleData();
  return true;
}

export async function resetAndSeedSampleData(): Promise<void> {
  await Promise.all([
    ActionItem.deleteMany({}),
    Incident.deleteMany({}),
    Runbook.deleteMany({}),
    Service.deleteMany({}),
    Counter.deleteMany({}),
  ]);

  const services = await Service.insertMany([
    {
      name: 'Payments API',
      slug: 'payments-api',
      team: 'Core Commerce',
      environment: 'production',
      tier: 'tier-1',
      description: 'Handles card authorizations, settlement webhooks, and idempotency keys.',
      repoUrl: 'https://github.com/example-org/payments-api',
    },
    {
      name: 'Auth Gateway',
      slug: 'auth-gateway',
      team: 'Identity',
      environment: 'production',
      tier: 'tier-1',
      description: 'Edge token verification, session rotation, and SSO callback routing.',
      repoUrl: 'https://github.com/example-org/auth-gateway',
    },
    {
      name: 'Job Worker Queue',
      slug: 'job-worker-queue',
      team: 'Platform',
      environment: 'production',
      tier: 'tier-2',
      description: 'Consumes asynchronous invoice exports, email dispatches, and retry batches.',
      repoUrl: 'https://github.com/example-org/job-worker-queue',
    },
    {
      name: 'Primary Postgres',
      slug: 'primary-postgres',
      team: 'Infrastructure',
      environment: 'production',
      tier: 'tier-1',
      description: 'Transactional database cluster with streaming read replicas.',
      repoUrl: 'https://github.com/example-org/infra-postgres',
    },
    {
      name: 'Staging Preview Proxy',
      slug: 'staging-preview-proxy',
      team: 'Developer Experience',
      environment: 'staging',
      tier: 'tier-3',
      description: 'Routes pull-request preview environments and TLS termination for QA.',
      repoUrl: 'https://github.com/example-org/preview-proxy',
    },
  ]);

  const bySlug = new Map(services.map((service) => [service.slug, service._id]));

  const incidents = await Incident.insertMany([
    {
      key: 'INC-101',
      title: 'Elevated 502 responses on checkout webhook retries',
      summary:
        'Upstream payment processor webhook callbacks began returning 502 errors after a burst of retry traffic saturated the HTTP connection pool.',
      impact: 'Roughly 6% of settlement confirmations delayed by 4 to 8 minutes.',
      rootCause:
        'Default keep-alive socket limit (64) was exhausted when downstream webhook latency increased.',
      serviceId: bySlug.get('payments-api')!,
      severity: 'sev2',
      status: 'resolved',
      assignee: 'Rohan Mehta',
      startedAt: hoursAgo(52),
      resolvedAt: hoursAgo(49.5),
      timeline: [
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Rohan Mehta',
          message: 'Incident opened with severity Sev 2 (Investigating).',
          kind: 'status',
          createdAt: hoursAgo(52),
        },
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Rohan Mehta',
          message: 'Isolated elevated timeouts to the webhook worker pool; checkout API itself remained unaffected.',
          kind: 'update',
          createdAt: hoursAgo(51.4),
        },
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Ananya Rao',
          message: 'Raised max outbound sockets to 256 and enabled jittered exponential backoff.',
          kind: 'mitigation',
          createdAt: hoursAgo(50.2),
        },
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Rohan Mehta',
          message: 'Status changed from Monitoring to Resolved after queue depth returned to zero.',
          kind: 'status',
          createdAt: hoursAgo(49.5),
        },
      ],
    },
    {
      key: 'INC-102',
      title: 'Token refresh latency spikes after key rotation',
      summary:
        'Following the scheduled JWKS signing key rotation, edge auth pods briefly missed cache and triggered synchronous fetches against the identity store.',
      impact: 'Intermittent 1.8s sign-in and session refresh delays for EU region requests.',
      rootCause: 'JWKS cache refresh did not pre-warm before previous key TTL expired.',
      serviceId: bySlug.get('auth-gateway')!,
      severity: 'sev2',
      status: 'monitoring',
      assignee: 'Priya Nair',
      startedAt: hoursAgo(4.5),
      resolvedAt: null,
      timeline: [
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Priya Nair',
          message: 'Incident opened with severity Sev 2 (Investigating).',
          kind: 'status',
          createdAt: hoursAgo(4.5),
        },
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Priya Nair',
          message: 'Confirmed repeated JWKS cache misses in logs coinciding with rotation timestamp.',
          kind: 'update',
          createdAt: hoursAgo(3.8),
        },
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Priya Nair',
          message: 'Pinned stale-while-revalidate header on key endpoint and rolled auth-gateway pods.',
          kind: 'mitigation',
          createdAt: hoursAgo(2.1),
        },
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Priya Nair',
          message: 'Status changed from Identified to Monitoring. Watching through the next rotation window.',
          kind: 'status',
          createdAt: hoursAgo(1.9),
        },
      ],
    },
    {
      key: 'INC-103',
      title: 'Connection pool exhaustion on reporting read replica',
      summary:
        'An unindexed export query held open transactions on the read replica, blocking adjacent billing queries from acquiring connections.',
      impact: 'Monthly CSV invoice downloads failing with connection timeout errors.',
      rootCause: 'Missing composite index on audit_events(account_id, created_at) caused sequential scans.',
      serviceId: bySlug.get('primary-postgres')!,
      severity: 'sev1',
      status: 'investigating',
      assignee: 'Karthik Iyer',
      startedAt: hoursAgo(1.2),
      resolvedAt: null,
      timeline: [
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Karthik Iyer',
          message: 'Incident opened with severity Sev 1 (Investigating).',
          kind: 'status',
          createdAt: hoursAgo(1.2),
        },
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Karthik Iyer',
          message: 'Identified 42 active export queries running longer than 90 seconds on replica-02.',
          kind: 'update',
          createdAt: hoursAgo(0.8),
        },
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Meera Kulkarni',
          message: 'Paused scheduled batch exports temporarily while preparing concurrent index migration.',
          kind: 'note',
          createdAt: hoursAgo(0.4),
        },
      ],
    },
    {
      key: 'INC-104',
      title: 'Delayed PDF invoice worker backlog',
      summary:
        'Background queue accumulated roughly 3,400 pending jobs after two worker containers restarted due to memory spikes on oversized attachments.',
      impact: 'Invoice emails arriving 15 to 20 minutes behind schedule.',
      rootCause: 'Worker concurrency was set too high for headless PDF rendering memory ceiling.',
      serviceId: bySlug.get('job-worker-queue')!,
      severity: 'sev3',
      status: 'identified',
      assignee: 'Ananya Rao',
      startedAt: hoursAgo(3.0),
      resolvedAt: null,
      timeline: [
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Ananya Rao',
          message: 'Incident opened with severity Sev 3 (Investigating).',
          kind: 'status',
          createdAt: hoursAgo(3.0),
        },
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Ananya Rao',
          message: 'Status changed from Investigating to Identified. Lowering worker concurrency from 8 to 3.',
          kind: 'status',
          createdAt: hoursAgo(1.6),
        },
      ],
    },
    {
      key: 'INC-105',
      title: 'Expired TLS certificate on staging preview wildcard host',
      summary:
        'Automated ACME DNS-01 renewal failed silently after a staging DNS token expired, causing browser warnings on PR preview links.',
      impact: 'Internal QA blocked on staging preview URLs; production traffic unaffected.',
      rootCause: 'DNS provider API token rotated without updating staging cert-manager secret.',
      serviceId: bySlug.get('staging-preview-proxy')!,
      severity: 'sev4',
      status: 'resolved',
      assignee: 'Meera Kulkarni',
      startedAt: hoursAgo(30),
      resolvedAt: hoursAgo(28.5),
      timeline: [
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Meera Kulkarni',
          message: 'Incident opened with severity Sev 4 (Investigating).',
          kind: 'status',
          createdAt: hoursAgo(30),
        },
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Meera Kulkarni',
          message: 'Updated DNS token secret and triggered certificate re-issuance.',
          kind: 'mitigation',
          createdAt: hoursAgo(29),
        },
        {
          _id: new mongoose.Types.ObjectId(),
          author: 'Meera Kulkarni',
          message: 'Status changed from Monitoring to Resolved. Verified valid certificate chain.',
          kind: 'status',
          createdAt: hoursAgo(28.5),
        },
      ],
    },
  ]);

  const byKey = new Map(incidents.map((incident) => [incident.key, incident._id]));

  await ActionItem.insertMany([
    {
      incidentId: byKey.get('INC-103')!,
      title: 'Create concurrent index on audit_events(account_id, created_at)',
      notes: 'Verify query plan switches from sequential scan to index scan before resuming batch exports.',
      owner: 'Karthik Iyer',
      priority: 'high',
      status: 'in_progress',
      dueDate: daysFromNow(1),
    },
    {
      incidentId: byKey.get('INC-103')!,
      title: 'Enforce 15-second statement timeout on reporting replica role',
      notes: 'Prevents runaway export queries from starving other connections.',
      owner: 'Meera Kulkarni',
      priority: 'high',
      status: 'open',
      dueDate: daysFromNow(2),
    },
    {
      incidentId: byKey.get('INC-102')!,
      title: 'Add background pre-warm job 15 minutes before JWKS key expiry',
      notes: 'Avoid cold cache misses across regional auth-gateway pods.',
      owner: 'Priya Nair',
      priority: 'medium',
      status: 'open',
      dueDate: daysFromNow(4),
    },
    {
      incidentId: byKey.get('INC-104')!,
      title: 'Cap PDF worker concurrency at 3 and add 25 MB input guard',
      notes: 'Update container deployment manifest and document sizing limit.',
      owner: 'Ananya Rao',
      priority: 'medium',
      status: 'in_progress',
      dueDate: daysFromNow(3),
    },
    {
      incidentId: byKey.get('INC-101')!,
      title: 'Add alert when outbound webhook socket utilization exceeds 75%',
      notes: 'Gives on-call headroom before connection queuing triggers 502s.',
      owner: 'Rohan Mehta',
      priority: 'low',
      status: 'done',
      dueDate: daysFromNow(-1),
    },
    {
      incidentId: byKey.get('INC-105')!,
      title: 'Add reminder for staging DNS token expiration 14 days ahead',
      notes: 'Track secret rotation date in infrastructure maintenance calendar.',
      owner: 'Meera Kulkarni',
      priority: 'low',
      status: 'open',
      dueDate: daysFromNow(-2),
    },
  ]);

  await Runbook.insertMany([
    {
      title: 'PostgreSQL Read Replica Connection Exhaustion',
      serviceId: bySlug.get('primary-postgres')!,
      trigger: 'Active connections exceed 85% of max_connections or clients report pool timeout errors.',
      owner: 'Infrastructure',
      steps: [
        'Inspect active queries sorted by duration using pg_stat_activity on the affected replica.',
        'Check whether a single database role or scheduled batch export owns the majority of open connections.',
        'Pause non-critical batch export workers before terminating queries so they do not immediately retry.',
        'Cancel blocking queries with pg_cancel_backend; escalate to pg_terminate_backend only if unresponsive after 30 seconds.',
        'Confirm available connections stabilize below 60% and record the offending query hash in the incident timeline.',
      ],
      notes: 'Never drop connection limits on the primary instance during replica saturation; isolate reporting traffic first.',
    },
    {
      title: 'Auth Gateway JWKS Rotation Recovery',
      serviceId: bySlug.get('auth-gateway')!,
      trigger: 'Spike in 401 token errors or refresh latency immediately following key rotation.',
      owner: 'Identity',
      steps: [
        'Verify the new signing key ID (kid) is published at the identity provider JWKS endpoint.',
        'Confirm the previous key remains in the JWKS response until all issued access tokens expire.',
        'Check auth-gateway cache hit ratio and stale-while-revalidate response headers.',
        'Perform a staggered pod restart in one region first and verify refresh latency drops before proceeding globally.',
        'Document the rotation timestamp and observed cache behavior in the incident record.',
      ],
      notes: 'Keep at least a 30-minute overlap window between publishing a new key and retiring the previous key.',
    },
    {
      title: 'Worker Queue Backlog Drain Procedure',
      serviceId: bySlug.get('job-worker-queue')!,
      trigger: 'Pending job count climbs steadily for more than 10 minutes or workers restart with OOMKilled.',
      owner: 'Platform',
      steps: [
        'Inspect recent worker restart reasons and memory usage before scaling up replicas.',
        'Identify whether a single malformed payload is repeatedly failing and move it to the dead-letter queue.',
        'Lower per-pod concurrency if OOMKills are present so workers complete jobs safely.',
        'Scale worker replicas horizontally in small increments while watching downstream database load.',
        'Once backlog drops back to baseline, restore normal replica count and create a follow-up for the root payload.',
      ],
      notes: 'Avoid purging the main queue blindly; invoice and email jobs require auditability.',
    },
  ]);

  await Counter.create({ _id: 'incident', seq: 105 });
}
