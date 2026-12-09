import type { Request, Response } from 'express';
import { accessRequestService } from '../services/accessRequest.service';
import { sendSuccess, sendCreated } from '../utils/response';
import { ApiError } from '../utils/apiError';
import type { AccessRequestStatus } from '@prisma/client';

export async function getAvailableModules(_req: Request, res: Response): Promise<void> {
  const modules = accessRequestService.getAvailableModules();
  sendSuccess(res, modules);
}

export async function getMyRequests(req: Request, res: Response): Promise<void> {
  if (!req.user?.id) {
    throw ApiError.unauthorized('Authentication is required');
  }
  const requests = await accessRequestService.getMyRequests(req.user.id);
  sendSuccess(res, requests);
}

export async function createRequest(req: Request, res: Response): Promise<void> {
  if (!req.user?.id) {
    throw ApiError.unauthorized('Authentication is required');
  }

  const { moduleKey, reason } = req.body || {};
  if (!moduleKey || typeof moduleKey !== 'string') {
    throw ApiError.badRequest('moduleKey is required and must be a string');
  }

  const request = await accessRequestService.createRequest(
    req.user.id,
    moduleKey.trim(),
    typeof reason === 'string' ? reason.trim() : undefined
  );
  sendCreated(res, request);
}

export async function cancelRequest(req: Request, res: Response): Promise<void> {
  if (!req.user?.id) {
    throw ApiError.unauthorized('Authentication is required');
  }

  const rawId = req.params.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!id) {
    throw ApiError.badRequest('Request ID is required');
  }

  const request = await accessRequestService.cancelRequest(id, req.user.id);
  sendSuccess(res, request);
}

export async function listAllRequestsAdmin(req: Request, res: Response): Promise<void> {
  const { status, moduleKey, page, limit } = req.query;

  const result = await accessRequestService.listAllRequests({
    status: status as AccessRequestStatus | undefined,
    moduleKey: moduleKey as string | undefined,
    page: page ? Number(page) : undefined,
    limit: limit ? Number(limit) : undefined,
  });

  sendSuccess(res, result);
}

export async function approveRequestAdmin(req: Request, res: Response): Promise<void> {
  if (!req.user?.id) {
    throw ApiError.unauthorized('Authentication is required');
  }

  const rawId = req.params.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!id) {
    throw ApiError.badRequest('Request ID is required');
  }

  const result = await accessRequestService.approveRequest(id, req.user);
  sendSuccess(res, result);
}

export async function rejectRequestAdmin(req: Request, res: Response): Promise<void> {
  if (!req.user?.id) {
    throw ApiError.unauthorized('Authentication is required');
  }

  const rawId = req.params.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!id) {
    throw ApiError.badRequest('Request ID is required');
  }

  const { rejectionReason } = req.body || {};
  const result = await accessRequestService.rejectRequest(id, req.user, rejectionReason);
  sendSuccess(res, result);
}
