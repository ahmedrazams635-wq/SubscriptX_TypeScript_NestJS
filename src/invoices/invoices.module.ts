import { Module } from '@nestjs/common';
import { InvoicesService } from './invoices.service';
import { InvoicesController } from './invoices.controller';
import { PAYMENT_PROVIDER } from './payment-provider/payment-provider.interface';
import { SimulatedPaymentProviderService } from './payment-provider/simulated-payment-provider.service';

@Module({
  controllers: [InvoicesController],
  providers: [
    InvoicesService,
    { provide: PAYMENT_PROVIDER, useClass: SimulatedPaymentProviderService },
  ],
  exports: [InvoicesService],
})
export class InvoicesModule {}
