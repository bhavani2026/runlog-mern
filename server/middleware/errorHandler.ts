import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/errors.ts';

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, 'NOT_FOUND', 'The requested API endpoint does not exist.'));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  const candidate = err as {
    name?: string;
    code?: number;
    type?: string;
    keyPattern?: Record<string, unknown>;
    errors?: Record<string, { message?: string }>;
  };

  if (candidate?.type === 'entity.parse.failed') {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body must contain valid JSON.',
      },
    });
    return;
  }

  if (candidate?.name === 'CastError') {
    res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: 'One or more supplied identifiers are not valid.',
      },
    });
    return;
  }

  if (candidate?.code === 11000) {
    const duplicateField = candidate.keyPattern ? Object.keys(candidate.keyPattern)[0] : 'value';
    res.status(409).json({
      error: {
        code: 'DUPLICATE_RECORD',
        message: `A record with that ${duplicateField} already exists.`,
        details: [{ field: duplicateField, message: `This ${duplicateField} is already in use.` }],
      },
    });
    return;
  }

  if (candidate?.name === 'ValidationError' && candidate.errors) {
    const details = Object.entries(candidate.errors).map(([field, detail]) => ({
      field,
      message: detail.message ?? 'Invalid value.',
    }));
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Database validation failed.',
        details,
      },
    });
    return;
  }

  console.error('Unhandled API error:', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred. Please try again.',
    },
  });
}
