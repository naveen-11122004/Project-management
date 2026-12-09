import type { FieldError } from '../types/api';

/**
 * Application error carrying the HTTP status that will be sent to the client.
 * Only the message (plus field errors) is ever serialized - never a stack.
 */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly errors?: FieldError[];

  constructor(statusCode: number, message: string, errors?: FieldError[]) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors;
  }

  static badRequest(message: string, errors?: FieldError[]): ApiError {
    return new ApiError(400, message, errors);
  }

  static unauthorized(message = 'Authentication is required'): ApiError {
    return new ApiError(401, message);
  }

  static forbidden(message = 'Admin privileges are required to access this resource'): ApiError {
    return new ApiError(403, message);
  }

  static notFound(message: string): ApiError {
    return new ApiError(404, message);
  }

  static conflict(message: string): ApiError {
    return new ApiError(409, message);
  }
}
