import { Module } from '@nestjs/common';
import { FinanceService } from './finance.service';
import { FinanceController } from './finance.controller';
import { DiscountService } from './discount.service';
import { DiscountController } from './discount.controller';
import { ReceiptService } from './receipt.service';
import { ReceiptController } from './receipt.controller';
import { RefundService } from './refund.service';
import { RefundController } from './refund.controller';
import { ReversalService } from './reversal.service';
import { ReversalController } from './reversal.controller';
import { ReconciliationService } from './reconciliation.service';
import { ReconciliationController } from './reconciliation.controller';
import { PaymentIdempotencyService } from './payment-idempotency.service';
import { PaymentIdempotencyController } from './payment-idempotency.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    FinanceController,
    DiscountController,
    ReceiptController,
    RefundController,
    ReversalController,
    ReconciliationController,
    PaymentIdempotencyController,
  ],
  providers: [
    FinanceService,
    DiscountService,
    ReceiptService,
    RefundService,
    ReversalService,
    ReconciliationService,
    PaymentIdempotencyService,
  ],
  exports: [
    FinanceService,
    DiscountService,
    ReceiptService,
    RefundService,
    ReversalService,
    ReconciliationService,
    PaymentIdempotencyService,
  ],
})
export class FinanceModule {}