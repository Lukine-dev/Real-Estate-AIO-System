import type { Request, Response } from 'express';
import type {
  CreatePropertyInput,
  CreateUnitInput,
  CreateViewingInquiryInput,
  PropertyListQuery,
  UnitListQuery,
  UpdatePropertyInput,
  UpdateUnitInput,
} from '@real-estate/shared';
import { requireAuthContext } from '../../middleware/rbac.js';
import { PropertiesService } from './properties.service.js';

export class PropertiesController {
  constructor(private readonly service = new PropertiesService()) {}

  listPublic = async (req: Request, res: Response): Promise<void> => {
    const query = req.query as unknown as PropertyListQuery;
    const result = await this.service.listPublic(query);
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

  getPublicBySlug = async (req: Request, res: Response): Promise<void> => {
    const property = await this.service.getPublicBySlug(String(req.params.slug));
    res.json({ success: true, data: property });
  };

  submitInquiry = async (req: Request, res: Response): Promise<void> => {
    const inquiry = await this.service.submitViewingInquiry(
      req.body as CreateViewingInquiryInput,
    );
    res.status(201).json({ success: true, data: inquiry });
  };

  listOrg = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const query = req.query as unknown as PropertyListQuery;
    const result = await this.service.listForOrg(auth, query);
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

  getById = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const property = await this.service.getById(auth, String(req.params.id));
    res.json({ success: true, data: property });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const property = await this.service.createForOrg(auth, req.body as CreatePropertyInput);
    res.status(201).json({ success: true, data: property });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const property = await this.service.updateForOrg(
      auth,
      String(req.params.id),
      req.body as UpdatePropertyInput,
    );
    res.json({ success: true, data: property });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    await this.service.deleteForOrg(auth, String(req.params.id));
    res.json({ success: true, data: { deleted: true } });
  };

  listUnits = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const query = req.query as unknown as UnitListQuery;
    const result = await this.service.listUnits(auth, String(req.params.id), query);
    res.json({
      success: true,
      data: result.items,
      meta: {
        page: Number(query.page ?? 1),
        limit: Number(query.limit ?? 50),
        total: result.total,
      },
    });
  };

  createUnit = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const unit = await this.service.createUnit(
      auth,
      String(req.params.id),
      req.body as CreateUnitInput,
    );
    res.status(201).json({ success: true, data: unit });
  };

  updateUnit = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const unit = await this.service.updateUnit(
      auth,
      String(req.params.id),
      String(req.params.unitId),
      req.body as UpdateUnitInput,
    );
    res.json({ success: true, data: unit });
  };

  deleteUnit = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    await this.service.deleteUnit(
      auth,
      String(req.params.id),
      String(req.params.unitId),
    );
    res.json({ success: true, data: { deleted: true } });
  };
}
