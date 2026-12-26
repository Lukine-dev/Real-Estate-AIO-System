import type { Request, Response } from 'express';
import type {
  CreateLeaseInput,
  LeaseListQuery,
  UpdateLeaseInput,
} from '@real-estate/shared';
import { requireAuthContext } from '../../middleware/rbac.js';
import { LeasesService } from './leases.service.js';

export class LeasesController {
  constructor(private readonly service = new LeasesService()) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const query = req.query as unknown as LeaseListQuery;
    const result = await this.service.list(auth, query);
    res.json({
      success: true,
      data: result.items,
      meta: {
        page: Number(query.page ?? 1),
        limit: Number(query.limit ?? 20),
        total: result.total,
      },
    });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const lease = await this.service.create(auth, req.body as CreateLeaseInput);
    res.status(201).json({ success: true, data: lease });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const lease = await this.service.update(
      auth,
      String(req.params.id),
      req.body as UpdateLeaseInput,
    );
    res.json({ success: true, data: lease });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    await this.service.remove(auth, String(req.params.id));
    res.json({ success: true, data: { deleted: true } });
  };
}
