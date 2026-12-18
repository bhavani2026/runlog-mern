import type { Request, Response } from 'express';
import { trusted } from 'mongoose';
import { ActionItem } from '../models/ActionItem.ts';
import { Incident } from '../models/Incident.ts';
import { Runbook } from '../models/Runbook.ts';
import { Service } from '../models/Service.ts';

const SEVERITY_ORDER: Record<string, number> = {
  sev1: 1,
  sev2: 2,
  sev3: 3,
  sev4: 4,
};

export async function getOverview(_req: Request, res: Response): Promise<void> {
  const [incidents, openActionItems, totalServices, totalRunbooks, services] = await Promise.all([
    Incident.find()
      .populate('serviceId', 'name slug environment tier team')
      .sort({ updatedAt: -1 })
      .lean(),
    ActionItem.find({ status: trusted({ $ne: 'done' }) })
      .populate('incidentId', 'key title severity status')
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(8)
      .lean(),
    Service.countDocuments(),
    Runbook.countDocuments(),
    Service.find().sort({ tier: 1, name: 1 }).lean(),
  ]);

  const activeIncidents = incidents
    .filter((incident) => incident.status !== 'resolved')
    .sort((a, b) => {
      const sevDiff = (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9);
      if (sevDiff !== 0) {
        return sevDiff;
      }
      return new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime();
    });

  const resolvedIncidents = incidents.filter(
    (incident) => incident.status === 'resolved' && incident.resolvedAt,
  );

  let mttrMinutes: number | null = null;
  if (resolvedIncidents.length > 0) {
    const totalMs = resolvedIncidents.reduce((sum, incident) => {
      const start = new Date(incident.startedAt).getTime();
      const end = new Date(incident.resolvedAt!).getTime();
      return sum + Math.max(0, end - start);
    }, 0);
    mttrMinutes = Math.round(totalMs / resolvedIncidents.length / 60000);
  }

  const openByService = new Map<string, number>();
  for (const incident of activeIncidents) {
    const serviceRef = incident.serviceId as unknown as { _id?: { toString(): string } } | null;
    const id = serviceRef?._id?.toString();
    if (id) {
      openByService.set(id, (openByService.get(id) ?? 0) + 1);
    }
  }

  const severityCounts = {
    sev1: activeIncidents.filter((i) => i.severity === 'sev1').length,
    sev2: activeIncidents.filter((i) => i.severity === 'sev2').length,
    sev3: activeIncidents.filter((i) => i.severity === 'sev3').length,
    sev4: activeIncidents.filter((i) => i.severity === 'sev4').length,
  };

  const totalOpenActions = await ActionItem.countDocuments({ status: trusted({ $ne: 'done' }) });
  const nowStart = new Date();
  nowStart.setUTCHours(0, 0, 0, 0);
  const overdueActions = await ActionItem.countDocuments({
    status: trusted({ $ne: 'done' }),
    dueDate: trusted({ $lt: nowStart }),
  });

  const serviceSummary = services.map((service) => ({
    _id: service._id.toString(),
    name: service.name,
    slug: service.slug,
    team: service.team,
    environment: service.environment,
    tier: service.tier,
    openIncidents: openByService.get(service._id.toString()) ?? 0,
  }));

  res.json({
    metrics: {
      openIncidents: activeIncidents.length,
      sev1Open: severityCounts.sev1,
      resolvedIncidents: resolvedIncidents.length,
      totalIncidents: incidents.length,
      mttrMinutes,
      openActionItems: totalOpenActions,
      overdueActionItems: overdueActions,
      totalServices,
      totalRunbooks,
      severityCounts,
    },
    activeIncidents: activeIncidents.slice(0, 8).map((incident) => ({
      _id: incident._id.toString(),
      key: incident.key,
      title: incident.title,
      severity: incident.severity,
      status: incident.status,
      assignee: incident.assignee,
      startedAt: incident.startedAt,
      updatedAt: incident.updatedAt,
      service: incident.serviceId,
    })),
    openActionItems: openActionItems.map((item) => ({
      _id: item._id.toString(),
      title: item.title,
      owner: item.owner,
      priority: item.priority,
      status: item.status,
      dueDate: item.dueDate,
      incident: item.incidentId,
    })),
    serviceSummary,
  });
}
