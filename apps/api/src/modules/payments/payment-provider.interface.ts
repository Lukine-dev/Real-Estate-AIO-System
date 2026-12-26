import type {
  InvoiceDto,
  PaymentDto,
  PaymentMethod,
  PaymentReceiptDto,
} from '@real-estate/shared';

export interface CheckoutSessionResult {
  payment: PaymentDto;
  checkout_url: string;
  provider_reference: string;
}

export interface ConfirmPaymentParams {
  payment: PaymentDto;
  invoice: InvoiceDto;
  simulateOutcome: 'succeed' | 'fail';
}

export interface ConfirmPaymentResult {
  status: 'succeeded' | 'failed';
  receipt_number: string | null;
  paid_at: string | null;
  metadata: Record<string, unknown>;
}

/**
 * PaymentProvider abstraction so the prototype simulator can later be swapped
 * for Stripe, Xendit, Midtrans, or Adyen without rewriting domain services.
 */
export interface PaymentProvider {
  readonly name: string;

  createCheckoutSession(params: {
    invoice: InvoiceDto;
    paymentMethod: PaymentMethod;
    actorUserId: string;
  }): Promise<{
    provider_reference: string;
    checkout_url: string;
    metadata: Record<string, unknown>;
  }>;

  confirmPayment(params: ConfirmPaymentParams): Promise<ConfirmPaymentResult>;

  buildReceipt(payment: PaymentDto, invoice: InvoiceDto): PaymentReceiptDto;
}
