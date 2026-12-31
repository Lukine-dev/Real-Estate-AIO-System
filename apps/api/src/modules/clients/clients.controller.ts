import type { Request, Response } from 'express';
import type {
  ClientListQuery,
  ConvertInquiryInput,
  CreateClientInput,
  InquiryListQuery,
  PublicWebhookInquiryInput,
  QuickAssignClientInput,
  UpdateClientInput,
  UpdateViewingInquiryInput,
} from '@real-estate/shared';
import { UnauthorizedError } from '../../common/errors.js';
import { env } from '../../config/env.js';
import { requireAuthContext } from '../../middleware/rbac.js';
import { ClientsService } from './clients.service.js';

export class ClientsController {
  constructor(private readonly service = new ClientsService()) {}

  listClients = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const query = req.query as unknown as ClientListQuery;
    const result = await this.service.listClients(auth, query);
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

  createClient = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const client = await this.service.createClient(auth, req.body as CreateClientInput);
    res.status(201).json({ success: true, data: client });
  };

  getClientById = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const client = await this.service.getClientById(auth, String(req.params.id));
    res.json({ success: true, data: client });
  };

  quickAssign = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const result = await this.service.quickAssign(
      auth,
      req.body as QuickAssignClientInput,
    );
    res.status(201).json({ success: true, data: result });
  };

  updateClient = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const client = await this.service.updateClient(
      auth,
      String(req.params.id),
      req.body as UpdateClientInput,
    );
    res.json({ success: true, data: client });
  };

  deleteClient = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    await this.service.deleteClient(auth, String(req.params.id));
    res.json({ success: true, data: { deleted: true } });
  };

  listInquiries = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const query = req.query as unknown as InquiryListQuery;
    const result = await this.service.listInquiries(auth, query);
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

  updateInquiry = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const inquiry = await this.service.updateInquiry(
      auth,
      String(req.params.id),
      req.body as UpdateViewingInquiryInput,
    );
    res.json({ success: true, data: inquiry });
  };

  convertInquiry = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const result = await this.service.convertInquiryToClient(
      auth,
      String(req.params.id),
      req.body as ConvertInquiryInput,
    );
    res.status(201).json({ success: true, data: result });
  };

  deleteInquiry = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    await this.service.deleteInquiry(auth, String(req.params.id));
    res.json({ success: true, data: { deleted: true } });
  };

  getClientMessages = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const result = await this.service.getClientMessages(auth, String(req.params.id));
    res.json({ success: true, data: result });
  };

  submitPublicInquiry = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.ingestPublicOrWebhookInquiry(
      req.body as PublicWebhookInquiryInput,
      'website',
    );
    res.status(201).json({ success: true, data: result });
  };

  ingestWebhookInquiry = async (req: Request, res: Response): Promise<void> => {
    const secret = req.headers['x-webhook-secret'];
    if (
      (env.NODE_ENV === 'production' || Boolean(env.INQUIRY_WEBHOOK_SECRET)) &&
      (!env.INQUIRY_WEBHOOK_SECRET || secret !== env.INQUIRY_WEBHOOK_SECRET)
    ) {
      throw new UnauthorizedError('Invalid or missing x-webhook-secret header');
    }
    const source = String(req.params.source || 'external');
    const result = await this.service.ingestPublicOrWebhookInquiry(
      req.body as PublicWebhookInquiryInput,
      source,
    );
    res.status(201).json({ success: true, data: result });
  };
}
