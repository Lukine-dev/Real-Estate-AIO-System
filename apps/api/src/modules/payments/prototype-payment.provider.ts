import { randomUUID } from 'node:crypto';
import type {
  InvoiceDto,
  PaymentDto,
  PaymentMethod,
  PaymentReceiptDto,
} from '@real-estate/shared';
import { BadRequestError } from '../../common/errors.js';
import type {
  ConfirmPaymentParams,
  ConfirmPaymentResult,
  PaymentProvider,
} from './payment-provider.interface.js';

export class PrototypePaymentProvider implements PaymentProvider {
  public readonly name = 'prototype';

  async createCheckoutSession(params: {
    invoice: InvoiceDto;
    paymentMethod: PaymentMethod;
    actorUserId: string;
  }) {
    const providerReference = `proto_${randomUUID().replace(/-/g, '').slice(0, 18)}`;
    return {
      provider_reference: providerReference,
      checkout_url: `/portal/payments?checkout=${providerReference}`,
      metadata: {
        simulated: true,
        initiated_by: params.actorUserId,
        payment_method: params.paymentMethod,
        invoice_number: params.invoice.invoice_number,
      },
    };
  }

  async confirmPayment(params: ConfirmPaymentParams): Promise<ConfirmPaymentResult> {
    if (params.payment.status === 'succeeded') {
      throw new BadRequestError('Payment has already been confirmed');
    }

    if (params.simulateOutcome === 'fail') {
      return {
        status: 'failed',
        receipt_number: null,
        paid_at: null,
        metadata: {
          ...params.payment.metadata,
          failure_reason: 'Simulated payment decline via PrototypePaymentProvider',
          attempted_at: new Date().toISOString(),
        },
      };
    }

    const now = new Date().toISOString();
    const receiptNumber = `RCPT-${new Date().getFullYear()}-${params.payment.provider_reference
      .slice(-6)
      .toUpperCase()}`;

    return {
      status: 'succeeded',
      receipt_number: receiptNumber,
      paid_at: now,
      metadata: {
        ...params.payment.metadata,
        confirmed_at: now,
        gateway: 'PrototypePaymentProvider',
      },
    };
  }

  buildReceipt(payment: PaymentDto, invoice: InvoiceDto): PaymentReceiptDto {
    if (payment.status !== 'succeeded' || !payment.receipt_number || !payment.paid_at) {
      throw new BadRequestError('Receipt is only available for succeeded payments');
    }

    return {
      receipt_number: payment.receipt_number,
      payment_id: payment.id,
      invoice_id: invoice.id,
      invoice_number: invoice.invoice_number,
      provider: payment.provider,
      provider_reference: payment.provider_reference,
      amount: Number(payment.amount),
      currency: payment.currency,
      payment_method: payment.payment_method,
      status: payment.status,
      paid_at: payment.paid_at,
    };
  }
}
