import {
  NotificationChannel,
  NotificationType,
  Prisma,
} from '@prisma/client';

export interface InAppNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Prisma.InputJsonValue;
}

export async function createInAppNotifications(
  tx: Prisma.TransactionClient,
  notifications: InAppNotificationInput[],
): Promise<void> {
  if (notifications.length === 0) return;

  const userIds = [...new Set(notifications.map(({ userId }) => userId))];
  const users = await tx.user.findMany({
    where: { id: { in: userIds }, status: 'ACTIVE' },
    select: {
      id: true,
      notificationPreference: { select: { inApp: true } },
    },
  });
  const enabledUserIds = new Set(
    users.filter((user) => user.notificationPreference?.inApp !== false).map(({ id }) => id),
  );
  const deliveries = notifications
    .filter(({ userId }) => enabledUserIds.has(userId))
    .map(({ data, ...notification }) => ({
      ...notification,
      data: data ?? Prisma.JsonNull,
      channels: [NotificationChannel.IN_APP],
      sentAt: new Date(),
    }));

  if (deliveries.length > 0) {
    await tx.notification.createMany({ data: deliveries });
  }
}
