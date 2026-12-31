import type {
  ConfirmPaymentInput,
  CreateCheckoutInput,
  CreateInvoiceInput,
  InvoiceListQuery,
  PaymentListQuery,
  RecordPaymentInput,
  UpdateInvoiceInput,
} from '@real-estate/shared';
import { BadRequestError, ForbiddenError } from '../../common/errors.js';
import { createSupabaseUserClient } from '../../config/supabase.js';
import type { AuthContext } from '../../types/express.d.ts';
import type { PaymentProvider } from './payment-provider.interface.js';
import { PaymentsRepository } from './payments.repository.js';
import { PrototypePaymentProvider } from './prototype-payment.provider.js';

export class PaymentsService {
  constructor(
    private readonly repo = new PaymentsRepository(),
    private readonly provider: PaymentProvider = new PrototypePaymentProvider(),
  ) {}

  listInvoices(auth: AuthContext, query: InvoiceListQuery) {
    const client = createSupabaseUserClient(auth.accessToken);
    const tenantFilter = auth.role === 'tenant' ? auth.userId : undefined;
    return this.repo.listInvoices(client, auth.organizationId, query, tenantFilter);
  }

  async createInvoice(auth: AuthContext, input: CreateInvoiceInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const meta = await this.repo.getOrganizationBillingMeta(auth.organizationId);
    const generatedNumber = `${meta.invoice_prefix}-${new Date().getFullYear()}-${Math.floor(
      100000 + Math.random() * 900000,
    )}`;

    return this.repo.createInvoice(client, auth.organizationId, {
      ...input,
      invoice_number: input.invoice_number ?? generatedNumber,
      currency: input.currency ?? meta.currency,
    });
  }

  async updateInvoice(auth: AuthContext, invoiceId: string, input: UpdateInvoiceInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const existing = await this.repo.findInvoiceById(client, invoiceId);
    if (existing.organization_id !== auth.organizationId) {
      throw new ForbiddenError('Invoice belongs to another organization');
    }
    if (existing.status === 'paid' && input.status && input.status !== 'paid') {
      throw new BadRequestError('Paid invoices cannot be reverted');
    }
    return this.repo.updateInvoice(client, auth.organizationId, invoiceId, input);
  }

  async deleteInvoice(auth: AuthContext, invoiceId: string) {
    const client = createSupabaseUserClient(auth.accessToken);
    const existing = await this.repo.findInvoiceById(client, invoiceId);
    if (existing.status === 'paid') {
      throw new BadRequestError('Paid invoices cannot be deleted');
    }
    return this.repo.deleteInvoice(client, auth.organizationId, invoiceId);
  }

  listPayments(auth: AuthContext, query: PaymentListQuery) {
    const client = createSupabaseUserClient(auth.accessToken);
    const tenantFilter = auth.role === 'tenant' ? auth.userId : undefined;
    return this.repo.listPayments(client, auth.organizationId, query, tenantFilter);
  }

  async createCheckout(auth: AuthContext, input: CreateCheckoutInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const invoice = await this.repo.findInvoiceById(client, input.invoice_id);

    if (invoice.organization_id !== auth.organizationId) {
      throw new ForbiddenError('Invoice belongs to a different organization');
    }
    if (auth.role === 'tenant' && invoice.tenant_user_id !== auth.userId) {
      throw new ForbiddenError('You can only pay your own invoices');
    }
    if (invoice.status === 'paid' || invoice.status === 'void') {
      throw new BadRequestError(`Invoice is already ${invoice.status}`);
    }

    const session = await this.provider.createCheckoutSession({
      invoice,
      paymentMethod: input.payment_method,
      actorUserId: auth.userId,
    });

    const payment = await this.repo.createPendingPayment({
      organization_id: invoice.organization_id,
      invoice_id: invoice.id,
      tenant_user_id: invoice.tenant_user_id ?? auth.userId,
      provider: this.provider.name,
      provider_reference: session.provider_reference,
      amount: Number(invoice.amount),
      currency: invoice.currency,
      payment_method: input.payment_method,
      metadata: session.metadata,
    });

    return {
      payment,
      checkout_url: session.checkout_url,
      provider_reference: session.provider_reference,
    };
  }

  async confirmPayment(auth: AuthContext, input: ConfirmPaymentInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const payment = await this.repo.findPaymentById(client, input.payment_id);

    if (payment.organization_id !== auth.organizationId) {
      throw new ForbiddenError('Payment belongs to a different organization');
    }
    if (auth.role === 'tenant' && payment.tenant_user_id !== auth.userId) {
      throw new ForbiddenError('You can only confirm your own payments');
    }

    const invoice = await this.repo.findInvoiceById(client, payment.invoice_id);
    const outcome = await this.provider.confirmPayment({
      payment,
      invoice,
      simulateOutcome: input.simulate_outcome,
    });

    const updated = await this.repo.finalizePaymentAndInvoice({
      paymentId: payment.id,
      invoiceId: invoice.id,
      status: outcome.status,
      receiptNumber: outcome.receipt_number,
      paidAt: outcome.paid_at,
      metadata: outcome.metadata,
    });

    return {
      ...updated,
      receipt:
        updated.payment.status === 'succeeded'
          ? this.provider.buildReceipt(updated.payment, updated.invoice)
          : null,
    };
  }

  async getReceipt(auth: AuthContext, paymentId: string) {
    const client = createSupabaseUserClient(auth.accessToken);
    const payment = await this.repo.findPaymentById(client, paymentId);
    const invoice = await this.repo.findInvoiceById(client, payment.invoice_id);
    return this.provider.buildReceipt(payment, invoice);
  }

  async recordManualPayment(auth: AuthContext, input: RecordPaymentInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const invoice = await this.repo.findInvoiceById(client, input.invoice_id);
    if (invoice.organization_id !== auth.organizationId) {
      throw new ForbiddenError('Invoice belongs to a different organization');
    }
    if (invoice.status === 'void') {
      throw new BadRequestError('Cannot record payment against a void invoice');
    }
    return this.repo.recordManualPayment({
      organization_id: auth.organizationId,
      invoice_id: invoice.id,
      tenant_user_id: invoice.tenant_user_id,
      amount: input.amount_paid,
      currency: invoice.currency,
      payment_method: input.payment_method,
      reference_no: input.reference_no ?? null,
      notes: input.notes ?? null,
      paid_at: input.paid_at ?? new Date().toISOString(),
    });
  }
}
