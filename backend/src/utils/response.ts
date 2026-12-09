import type { Response } from 'express';
import type { ApiSuccessResponse, PaginationMeta } from '../types/api';

/**
 * Uniform success envelope: { "success": true, "data": ... }
 */
export function sendSuccess<T>(
  res: Response,
  data: T,
  options: { status?: number; meta?: PaginationMeta } = {},
): void {
  const body: ApiSuccessResponse<T> = {
    success: true,
    data,
    ...(options.meta ? { meta: options.meta } : {}),
  };
  res.status(options.status ?? 200).json(body);
}

export function sendCreated<T>(res: Response, data: T): void {
  sendSuccess(res, data, { status: 201 });
}

export function sendNoContent(res: Response): void {
  res.status(204).send();
}
