import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@real-estate/shared';
import { ForbiddenError, UnauthorizedError } from '../common/errors.js';

/**
 * Enforces that the authenticated caller holds one of the allowed RBAC roles.
 */
export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new UnauthorizedError());
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      next(
        new ForbiddenError(
          `Role '${req.auth.role}' is not permitted to perform this action`,
        ),
      );
      return;
    }

    next();
  };
}

export function requireAuthContext(req: Request) {
  if (!req.auth) {
    throw new UnauthorizedError();
  }
  return req.auth;
}
