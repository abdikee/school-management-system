import { BadRequestException } from '@nestjs/common';
import { NotificationChannel, NotificationType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CommunicationService } from './communication.service';

describe('CommunicationService notification preferences', () => {
  const createPrismaMock = () => ({
    user: { findUnique: jest.fn().mockResolvedValue({ id: 'user-1' }) },
    notificationPreference: {
      findUnique: jest.fn().mockResolvedValue(null),
      upsert: jest.fn(),
    },
    notification: { create: jest.fn().mockResolvedValue({ id: 'notification-1' }) },
  });

  it('returns enabled in-app notifications and disabled external channels by default', async () => {
    const prisma = createPrismaMock();
    const service = new CommunicationService(prisma as unknown as PrismaService);

    await expect(service.getNotificationPreferences('user-1')).resolves.toEqual({
      inApp: true,
      email: false,
      sms: false,
    });
  });

  it('persists preferences for the authenticated account', async () => {
    const prisma = createPrismaMock();
    prisma.notificationPreference.upsert.mockResolvedValue({
      inApp: false,
      email: true,
      sms: false,
    });
    const service = new CommunicationService(prisma as unknown as PrismaService);
    const preferences = { inApp: false, email: true, sms: false };

    await expect(
      service.updateNotificationPreferences('user-1', preferences),
    ).resolves.toEqual(preferences);
    expect(prisma.notificationPreference.upsert).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      create: { userId: 'user-1', ...preferences },
      update: preferences,
      select: { inApp: true, email: true, sms: true },
    });
  });

  it('does not create in-app notifications after the recipient opts out', async () => {
    const prisma = createPrismaMock();
    prisma.notificationPreference.findUnique.mockResolvedValue({ inApp: false });
    const service = new CommunicationService(prisma as unknown as PrismaService);

    await expect(
      service.createNotification({
        userId: 'user-1',
        type: NotificationType.SYSTEM,
        title: 'Update',
        body: 'A school update',
      }),
    ).resolves.toBeNull();
    expect(prisma.notification.create).not.toHaveBeenCalled();
  });

  it('rejects external delivery requests while no provider is configured', async () => {
    const prisma = createPrismaMock();
    const service = new CommunicationService(prisma as unknown as PrismaService);

    await expect(
      service.createNotification({
        userId: 'user-1',
        type: NotificationType.SYSTEM,
        title: 'Update',
        body: 'A school update',
        channels: [NotificationChannel.EMAIL],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.notification.create).not.toHaveBeenCalled();
  });
});
