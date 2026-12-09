import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ApiError } from '../utils/apiError';
import type { ApiErrorResponse, FieldError } from '../types/api';

/** Unknown route -> 404 in the standard envelope. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(ApiError.notFound(`Route ${req.method} ${req.path} was not found`));
};

function prismaErrorToApiError(error: unknown): ApiError | undefined {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return ApiError.conflict('A record with the same unique value already exists');
    }
    if (error.code === 'P2025') {
      return ApiError.notFound('The requested resource was not found');
    }
    if (error.code === 'P2003') {
      return ApiError.conflict('The operation would violate a data relationship');
    }
  }
  if (error instanceof Prisma.PrismaClientValidationError) {
    return ApiError.badRequest('Validation failed', [
      { field: 'request', message: 'Request data does not match the expected format' },
    ]);
  }
  return undefined;
}

/**
 * Centralized error handling. Database stack traces and internal messages are
 * logged server side only - the client receives a stable envelope.
 */
export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  if (error instanceof ApiError) {
    const body: ApiErrorResponse = {
      success: false,
      message: error.message,
      ...(error.errors && error.errors.length > 0 ? { errors: error.errors } : {}),
    };
    res.status(error.statusCode).json(body);
    return;
  }

  // Malformed JSON body (body-parser SyntaxError)
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({
      success: false,
      message: 'Malformed JSON in request body',
    } satisfies ApiErrorResponse);
    return;
  }

  const prismaError = prismaErrorToApiError(error);
  if (prismaError) {
    const body: ApiErrorResponse = {
      success: false,
      message: prismaError.message,
      ...(prismaError.errors ? { errors: prismaError.errors } : {}),
    };
    res.status(prismaError.statusCode).json(body);
    return;
  }

  // Unexpected failure: log it, never expose it.
  console.error(`[error] ${req.method} ${req.originalUrl}`, error);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
  } satisfies ApiErrorResponse);
};
