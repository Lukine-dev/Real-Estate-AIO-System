import type { Request, Response } from 'express';
import type {
  ConfirmPaymentInput,
  CreateCheckoutInput,
  CreateInvoiceInput,
  InvoiceListQuery,
  PaymentListQuery,
  RecordPaymentInput,
  UpdateInvoiceInput,
} from '@real-estate/shared';
import { requireAuthContext } from '../../middleware/rbac.js';
import { PaymentsService } from './payments.service.js';

export class PaymentsController {
  constructor(private readonly service = new PaymentsService()) {}

  listInvoices = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const query = req.query as unknown as InvoiceListQuery;
    const result = await this.service.listInvoices(auth, query);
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

  createInvoice = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const invoice = await this.service.createInvoice(auth, req.body as CreateInvoiceInput);
    res.status(201).json({ success: true, data: invoice });
  };

  updateInvoice = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const invoice = await this.service.updateInvoice(
      auth,
      String(req.params.id),
      req.body as UpdateInvoiceInput,
    );
    res.json({ success: true, data: invoice });
  };

  deleteInvoice = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    await this.service.deleteInvoice(auth, String(req.params.id));
    res.json({ success: true, data: { deleted: true } });
  };

  listPayments = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const query = req.query as unknown as PaymentListQuery;
    const result = await this.service.listPayments(auth, query);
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

  createCheckout = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const result = await this.service.createCheckout(
      auth,
      req.body as CreateCheckoutInput,
    );
    res.status(201).json({ success: true, data: result });
  };

  confirmPayment = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const result = await this.service.confirmPayment(
      auth,
      req.body as ConfirmPaymentInput,
    );
    res.json({ success: true, data: result });
  };

  getReceipt = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const receipt = await this.service.getReceipt(auth, String(req.params.paymentId));
    res.json({ success: true, data: receipt });
  };

  recordPayment = async (req: Request, res: Response): Promise<void> => {
    const auth = requireAuthContext(req);
    const result = await this.service.recordManualPayment(
      auth,
      req.body as RecordPaymentInput,
    );
    res.status(201).json({ success: true, data: result });
  };
}
