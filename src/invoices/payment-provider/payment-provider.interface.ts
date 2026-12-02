export interface ChargeRequest {
  invoiceId: string;
  amountCents: number;
  currency: string;
}

export interface ChargeResult {
  success: boolean;
  paymentRef: string;
  failureReason?: string;
}

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface PaymentProvider {
  charge(request: ChargeRequest): Promise<ChargeResult>;
}
