import type { Request, Response } from 'express';
import type {
  CreateMaintenanceTicketInput,
  MaintenanceListQuery,
  UpdateMaintenanceTicketInput,
} from '@real-estate/shared';
import { requireAuthContext } from '../../middleware/rbac.js';
import { MaintenanceService } from './maintenance.service.js';

export class MaintenanceController {
  constructor(private readonly service = new MaintenanceService()) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const query = req.query as unknown as MaintenanceListQuery;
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
    const ticket = await this.service.create(
      auth,
      req.body as CreateMaintenanceTicketInput,
    );
    res.status(201).json({ success: true, data: ticket });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const ticket = await this.service.update(
      auth,
      String(req.params.id),
      req.body as UpdateMaintenanceTicketInput,
    );
    res.json({ success: true, data: ticket });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    await this.service.remove(auth, String(req.params.id));
    res.json({ success: true, data: { deleted: true } });
  };
}
