import { ConflictException, NotFoundException } from '@nestjs/common';
import { PaymentMethod } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { FinanceService } from './finance.service';

describe('FinanceService', () => {
  const createPrismaMock = () => ({
    payment: {
      count: jest.fn(),
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
    invoice: {
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
  });

  it('rejects payment deletion without changing payment or invoice records', async () => {
    const prisma = createPrismaMock();
    prisma.payment.findUnique.mockResolvedValue({ id: 'payment-1' });
    const service = new FinanceService(prisma as unknown as PrismaService);

    await expect(service.rejectPaymentDeletion('payment-1')).rejects.toBeInstanceOf(ConflictException);

    expect(prisma.payment.delete).not.toHaveBeenCalled();
    expect(prisma.invoice.delete).not.toHaveBeenCalled();
  });

  it('returns not found when the payment selected for deletion does not exist', async () => {
    const prisma = createPrismaMock();
    prisma.payment.findUnique.mockResolvedValue(null);
    const service = new FinanceService(prisma as unknown as PrismaService);

    await expect(service.rejectPaymentDeletion('missing-payment')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.payment.delete).not.toHaveBeenCalled();
  });

  it('prevents invoice deletion whenever payment rows exist', async () => {
    const prisma = createPrismaMock();
    prisma.invoice.findUnique.mockResolvedValue({ id: 'invoice-1', status: 'PENDING' });
    prisma.payment.count.mockResolvedValue(1);
    const service = new FinanceService(prisma as unknown as PrismaService);

    await expect(service.deleteInvoice('invoice-1')).rejects.toBeInstanceOf(ConflictException);

    expect(prisma.payment.count).toHaveBeenCalledWith({ where: { invoiceId: 'invoice-1' } });
    expect(prisma.invoice.delete).not.toHaveBeenCalled();
  });

  it('records a payment, updates the invoice and issues a receipt atomically', async () => {
    const tx = {
      invoice: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          studentId: 'student-1',
          parentId: null,
          totalAmount: 100,
          status: 'PENDING',
          student: { userId: 'student-user-1', parentRelations: [] },
        }),
        update: jest.fn(),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 'cashier-1' }),
        findMany: jest.fn().mockResolvedValue([
          { id: 'student-user-1', notificationPreference: null },
        ]),
      },
      paymentIdempotencyKey: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'key-1' }),
        update: jest.fn(),
      },
      payment: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([{ amount: 25 }]),
        create: jest.fn().mockResolvedValue({ id: 'payment-1', amount: 30, method: 'CASH' }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          id: 'payment-1',
          receipt: { receiptNumber: 'RCT-20261203-payment-1' },
        }),
      },
      receipt: { create: jest.fn() },
      notification: { createMany: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const prisma = {
      ...createPrismaMock(),
      $transaction: jest.fn((callback: (transaction: typeof tx) => unknown) => callback(tx)),
    };
    const service = new FinanceService(prisma as unknown as PrismaService);

    await service.recordPayment({
      invoiceId: 'invoice-1',
      amount: 30,
      method: PaymentMethod.CASH,
      recordedById: 'cashier-1',
      reference: ' CASH-001 ',
      idempotencyKey: 'request-1',
    });

    expect(tx.invoice.update).toHaveBeenCalledWith({
      where: { id: 'invoice-1' },
      data: { status: 'PARTIAL', paidAt: null },
    });
    expect(tx.receipt.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          paymentId: 'payment-1',
          receiptNumber: expect.stringMatching(/^RCT-\d{8}-payment-1$/),
          amount: 30,
        }),
      }),
    );
    expect(tx.paymentIdempotencyKey.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'COMPLETED', paymentId: 'payment-1' },
      }),
    );
    expect(tx.notification.createMany).toHaveBeenCalled();
  });

  it('rejects duplicate payment references before creating a payment', async () => {
    const tx = {
      invoice: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          studentId: 'student-1',
          totalAmount: 100,
          status: 'PENDING',
          student: { userId: 'student-user-1', parentRelations: [] },
        }),
      },
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'cashier-1' }) },
      paymentIdempotencyKey: { findUnique: jest.fn().mockResolvedValue(null) },
      payment: {
        findUnique: jest.fn().mockResolvedValue({ id: 'existing-payment' }),
        create: jest.fn(),
      },
    };
    const prisma = {
      $transaction: jest.fn((callback: (transaction: typeof tx) => unknown) => callback(tx)),
    };
    const service = new FinanceService(prisma as unknown as PrismaService);

    await expect(
      service.recordPayment({
        invoiceId: 'invoice-1',
        amount: 30,
        method: PaymentMethod.CASH,
        recordedById: 'cashier-1',
        reference: 'REF-001',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it('returns the original payment when an idempotency key is replayed', async () => {
    const originalPayment = { id: 'payment-1', receipt: { receiptNumber: 'RCT-001' } };
    const tx = {
      invoice: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          studentId: 'student-1',
          totalAmount: 100,
          status: 'PENDING',
          student: { userId: 'student-user-1', parentRelations: [] },
        }),
      },
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'cashier-1' }) },
      paymentIdempotencyKey: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'key-1',
          invoiceId: 'invoice-1',
          studentId: 'student-1',
          amount: 30,
          method: 'CASH',
          reference: null,
          status: 'COMPLETED',
          paymentId: 'payment-1',
          expiresAt: new Date(Date.now() - 1000),
        }),
      },
      payment: {
        findUniqueOrThrow: jest.fn().mockResolvedValue(originalPayment),
        create: jest.fn(),
      },
    };
    const prisma = {
      $transaction: jest.fn((callback: (transaction: typeof tx) => unknown) => callback(tx)),
    };
    const service = new FinanceService(prisma as unknown as PrismaService);

    await expect(
      service.recordPayment({
        invoiceId: 'invoice-1',
        amount: 30,
        method: PaymentMethod.CASH,
        recordedById: 'cashier-1',
        idempotencyKey: 'request-1',
      }),
    ).resolves.toBe(originalPayment);
    expect(tx.payment.create).not.toHaveBeenCalled();
  });
});
