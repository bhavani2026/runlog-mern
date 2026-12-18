import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { AppError } from '../utils/errors.ts';

interface ValidationTargets {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

export interface ValidatedRequest<TBody = unknown, TParams = unknown, TQuery = unknown>
  extends Request {
  validatedBody?: TBody;
  validatedParams?: TParams;
  validatedQuery?: TQuery;
}

function formatIssues(issues: Array<{ path: PropertyKey[]; message: string }>) {
  return issues.map((issue) => ({
    field: issue.path.map(String).join('.') || 'request',
    message: issue.message,
  }));
}

export function validate(targets: ValidationTargets) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const targetReq = req as ValidatedRequest;

    if (targets.params) {
      const parsed = targets.params.safeParse(req.params);
      if (!parsed.success) {
        next(
          new AppError(
            400,
            'VALIDATION_ERROR',
            'Invalid route parameters.',
            formatIssues(parsed.error.issues),
          ),
        );
        return;
      }
      targetReq.validatedParams = parsed.data;
    }

    if (targets.query) {
      const parsed = targets.query.safeParse(req.query);
      if (!parsed.success) {
        next(
          new AppError(
            400,
            'VALIDATION_ERROR',
            'Invalid query parameters.',
            formatIssues(parsed.error.issues),
          ),
        );
        return;
      }
      targetReq.validatedQuery = parsed.data;
    }

    if (targets.body) {
      const parsed = targets.body.safeParse(req.body);
      if (!parsed.success) {
        next(
          new AppError(
            400,
            'VALIDATION_ERROR',
            'Request payload failed validation.',
            formatIssues(parsed.error.issues),
          ),
        );
        return;
      }
      targetReq.validatedBody = parsed.data;
    }

    next();
  };
}
