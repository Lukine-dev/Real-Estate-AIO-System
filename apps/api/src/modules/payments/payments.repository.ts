import type {
  CreateInvoiceInput,
  InvoiceDto,
  InvoiceListQuery,
  PaymentDto,
  PaymentListQuery,
  PaymentMethod,
  UpdateInvoiceInput,
} from '@real-estate/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { BadRequestError, NotFoundError } from '../../common/errors.js';
import { supabaseAdmin } from '../../config/supabase.js';

export class PaymentsRepository {
  async listInvoices(
    client: SupabaseClient,
    organizationId: string,
    query: InvoiceListQuery,
    tenantUserId?: string,
  ): Promise<{ items: InvoiceDto[]; total: number }> {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);
    const offset = (page - 1) * limit;

    let req = client
      .from('invoices')
      .select('*', { count: 'exact' })
      .eq('organization_id', organizationId)
      .order('due_date', { ascending: true })
      .range(offset, offset + limit - 1);

    if (tenantUserId) req = req.eq('tenant_user_id', tenantUserId);
    if (query.status) req = req.eq('status', query.status);
    if (query.lease_id) req = req.eq('lease_id', query.lease_id);
    if (query.search) {
      req = req.or(`invoice_number.ilike.%${query.search}%,description.ilike.%${query.search}%`);
    }

    const { data, error, count } = await req;
    if (error) throw new BadRequestError(error.message);
    return { items: (data ?? []) as InvoiceDto[], total: count ?? 0 };
  }

  async findInvoiceById(client: SupabaseClient, invoiceId: string): Promise<InvoiceDto> {
    const { data, error } = await client
      .from('invoices')
      .select('*')
      .eq('id', invoiceId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Invoice not found');
    return data as InvoiceDto;
  }

  async createInvoice(
    client: SupabaseClient,
    organizationId: string,
    input: CreateInvoiceInput & { invoice_number: string; currency: string },
  ): Promise<InvoiceDto> {
    const { data, error } = await client
      .from('invoices')
      .insert({
        ...input,
        organization_id: organizationId,
      })
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    return data as InvoiceDto;
  }

  async updateInvoice(
    client: SupabaseClient,
    organizationId: string,
    invoiceId: string,
    input: UpdateInvoiceInput,
  ): Promise<InvoiceDto> {
    const { data, error } = await client
      .from('invoices')
      .update(input)
      .eq('id', invoiceId)
      .eq('organization_id', organizationId)
      .select('*')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Invoice not found');
    return data as InvoiceDto;
  }

  async deleteInvoice(
    client: SupabaseClient,
    organizationId: string,
    invoiceId: string,
  ): Promise<void> {
    const { error, count } = await client
      .from('invoices')
      .delete({ count: 'exact' })
      .eq('id', invoiceId)
      .eq('organization_id', organizationId);

    if (error) throw new BadRequestError(error.message);
    if (!count) throw new NotFoundError('Invoice not found');
  }

  async getOrganizationBillingMeta(
    organizationId: string,
  ): Promise<{ currency: string; invoice_prefix: string }> {
    const { data } = await supabaseAdmin
      .from('organizations')
      .select('currency, settings')
      .eq('id', organizationId)
      .maybeSingle();

    const settings = (data?.settings as { billing?: { invoice_prefix?: string } } | null) ?? {};
    return {
      currency: data?.currency ?? 'USD',
      invoice_prefix: settings.billing?.invoice_prefix ?? 'INV',
    };
  }

  async listPayments(
    client: SupabaseClient,
    organizationId: string,
    query: PaymentListQuery,
    tenantUserId?: string,
  ): Promise<{ items: PaymentDto[]; total: number }> {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);
    const offset = (page - 1) * limit;

    let req = client
      .from('payments')
      .select('*', { count: 'exact' })
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (tenantUserId) req = req.eq('tenant_user_id', tenantUserId);
    if (query.status) req = req.eq('status', query.status);
    if (query.invoice_id) req = req.eq('invoice_id', query.invoice_id);
    if (query.search) {
      req = req.or(`provider_reference.ilike.%${query.search}%,receipt_number.ilike.%${query.search}%`);
    }

    const { data, error, count } = await req;
    if (error) throw new BadRequestError(error.message);
    return { items: (data ?? []) as PaymentDto[], total: count ?? 0 };
  }

  async findPaymentById(client: SupabaseClient, paymentId: string): Promise<PaymentDto> {
    const { data, error } = await client
      .from('payments')
      .select('*')
      .eq('id', paymentId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Payment not found');
    return data as PaymentDto;
  }

  async createPendingPayment(payload: {
    organization_id: string;
    invoice_id: string;
    tenant_user_id: string | null;
    provider: string;
    provider_reference: string;
    amount: number;
    currency: string;
    payment_method: PaymentMethod;
    metadata: Record<string, unknown>;
  }): Promise<PaymentDto> {
    const { data, error } = await supabaseAdmin
      .from('payments')
      .insert({
        ...payload,
        status: 'pending',
      })
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    return data as PaymentDto;
  }

  async finalizePaymentAndInvoice(params: {
    paymentId: string;
    invoiceId: string;
    status: 'succeeded' | 'failed';
    receiptNumber: string | null;
    paidAt: string | null;
    metadata: Record<string, unknown>;
  }): Promise<{ payment: PaymentDto; invoice: InvoiceDto }> {
    const { data: payment, error: paymentError } = await supabaseAdmin
      .from('payments')
      .update({
        status: params.status,
        receipt_number: params.receiptNumber,
        paid_at: params.paidAt,
        metadata: params.metadata,
      })
      .eq('id', params.paymentId)
      .select('*')
      .single();

    if (paymentError) throw new BadRequestError(paymentError.message);

    let invoice: InvoiceDto;
    if (params.status === 'succeeded') {
      const { data: updatedInvoice, error: invoiceError } = await supabaseAdmin
        .from('invoices')
        .update({
          status: 'paid',
          paid_at: params.paidAt,
        })
        .eq('id', params.invoiceId)
        .select('*')
        .single();

      if (invoiceError) throw new BadRequestError(invoiceError.message);
      invoice = updatedInvoice as InvoiceDto;
    } else {
      const { data: currentInvoice, error: fetchError } = await supabaseAdmin
        .from('invoices')
        .select('*')
        .eq('id', params.invoiceId)
        .single();
      if (fetchError) throw new BadRequestError(fetchError.message);
      invoice = currentInvoice as InvoiceDto;
    }

    return { payment: payment as PaymentDto, invoice };
  }

  async recordManualPayment(payload: {
    organization_id: string;
    invoice_id: string;
    tenant_user_id: string | null;
    amount: number;
    currency: string;
    payment_method: PaymentMethod;
    reference_no?: string | null;
    notes?: string | null;
    paid_at: string;
  }): Promise<{ payment: PaymentDto; invoice: InvoiceDto }> {
    const providerReference = `manual_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const receiptNumber = `RCPT-${new Date().getFullYear()}-${providerReference.slice(-6).toUpperCase()}`;

    const { data: payment, error: paymentErr } = await supabaseAdmin
      .from('payments')
      .insert({
        organization_id: payload.organization_id,
        invoice_id: payload.invoice_id,
        tenant_user_id: payload.tenant_user_id,
        provider: 'manual',
        provider_reference: providerReference,
        amount: payload.amount,
        currency: payload.currency,
        payment_method: payload.payment_method,
        reference_no: payload.reference_no ?? null,
        notes: payload.notes ?? null,
        status: 'succeeded',
        receipt_number: receiptNumber,
        paid_at: payload.paid_at,
      })
      .select('*')
      .single();

    if (paymentErr) throw new BadRequestError(paymentErr.message);

    const { data: invoice, error: invErr } = await supabaseAdmin
      .from('invoices')
      .update({ status: 'paid', paid_at: payload.paid_at })
      .eq('id', payload.invoice_id)
      .select('*')
      .single();

    if (invErr) throw new BadRequestError(invErr.message);
    return { payment: payment as PaymentDto, invoice: invoice as InvoiceDto };
  }
}
