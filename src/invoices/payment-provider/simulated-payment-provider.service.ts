import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { ChargeRequest, ChargeResult, PaymentProvider } from './payment-provider.interface';

/**
 * Stands in for a real processor (Stripe, Adyen, ...). No real payment
 * credentials are required or accepted; outcomes are deterministic enough
 * for tests via the injected failureRate.
 */
@Injectable()
export class SimulatedPaymentProviderService implements PaymentProvider {
  private readonly failureRate: number;

  constructor(configService: ConfigService) {
    this.failureRate = configService.get<number>('paymentProvider.failureRate') ?? 0.05;
  }

  async charge(request: ChargeRequest): Promise<ChargeResult> {
    await new Promise((resolve) => setTimeout(resolve, 10));

    if (request.amountCents <= 0) {
      return { success: false, paymentRef: '', failureReason: 'Invalid amount' };
    }

    const willFail = Math.random() < this.failureRate;
    if (willFail) {
      return { success: false, paymentRef: '', failureReason: 'Simulated processor decline' };
    }

    return { success: true, paymentRef: `sim_${randomUUID()}` };
  }
}
