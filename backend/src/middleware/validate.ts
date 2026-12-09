import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError, type ZodType } from 'zod';
import { ApiError } from '../utils/apiError';
import type { FieldError } from '../types/api';

function toFieldErrors(error: ZodError): FieldError[] {
  return error.issues.map((issue) => {
    const path = [...issue.path];
    // The schema wraps the request as { body, query, params } - clients should
    // see the field inside the payload, e.g. "email" rather than "body.email".
    if (path[0] === 'body' || path[0] === 'query' || path[0] === 'params') {
      path.shift();
    }
    return {
      field: path.length > 0 ? path.join('.') : 'request',
      message: issue.message,
    };
  });
}

/**
 * Validates a schema shaped as `z.object({ body?, query?, params? })` and
 * installs the parsed (coerced/defaulted) values back on the request, so
 * controllers can trust `req.body` / `req.query` / `req.params`.
 *
 * Express 5 exposes `req.query` through a getter, so parsed values are
 * installed as own properties.
 */
export function validate(schema: ZodType): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const input = {
        body: req.body ?? {},
        query: req.query,
        params: req.params,
      };

      const parsed = schema.parse(input) as Record<string, unknown>;

      if ('params' in parsed) {
        Object.defineProperty(req, 'params', {
          value: parsed.params,
          writable: true,
          configurable: true,
          enumerable: true,
        });
      }

      if ('query' in parsed) {
        Object.defineProperty(req, 'query', {
          value: parsed.query,
          writable: true,
          configurable: true,
          enumerable: true,
        });
      }

      if ('body' in parsed) {
        req.body = parsed.body;
      }

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(ApiError.badRequest('Validation failed', toFieldErrors(error)));
        return;
      }
      next(error);
    }
  };
}
