import type { Request, Response } from 'express';
import { dashboardService } from '../services/dashboard.service';
import { sendSuccess } from '../utils/response';

export async function getDashboard(req: Request, res: Response): Promise<void> {
  const organizationId = req.user?.organizationId || (req.query.organizationId as string) || 'org-001';
  const data = await dashboardService.getOverview(organizationId);
  sendSuccess(res, data);
}
