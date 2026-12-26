import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';

type ValidationTarget = 'body' | 'query' | 'params';

export function validate<T>(schema: ZodSchema<T>, target: ValidationTarget = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.parse(req[target]);
    if (target === 'body') {
      req.body = parsed;
    } else if (target === 'query') {
      // Express v5 defines req.query as a getter, so update in place when possible
      Object.assign(req.query, parsed);
    } else {
      Object.assign(req.params, parsed);
    }
    next();
  };
}
