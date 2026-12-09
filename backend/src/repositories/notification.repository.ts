import type { Notification, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

export const notificationRepository = {
  create(data: Prisma.NotificationCreateInput): Promise<Notification> {
    return prisma.notification.create({ data });
  },

  createMany(data: Prisma.NotificationCreateManyInput[]): Promise<Prisma.BatchPayload> {
    return prisma.notification.createMany({ data });
  },

  findByUserId(userId: string, limit = 50): Promise<Notification[]> {
    return prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  },

  findForUserOrAdmin(userId: string, isAdmin = false, limit = 50): Promise<Notification[]> {
    if (isAdmin) {
      return prisma.notification.findMany({
        where: {
          OR: [
            { userId },
            { userId: 'admin' },
            { type: 'MEMBER_LOGIN' },
            { type: 'USER_REGISTRATION' },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });
    }

    return prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  },

  countUnread(userId: string, isAdmin = false): Promise<number> {
    if (isAdmin) {
      return prisma.notification.count({
        where: {
          read: false,
          OR: [
            { userId },
            { userId: 'admin' },
            { type: 'MEMBER_LOGIN' },
            { type: 'USER_REGISTRATION' },
          ],
        },
      });
    }

    return prisma.notification.count({
      where: {
        userId,
        read: false,
      },
    });
  },

  markAsRead(id: string, userId: string, isAdmin = false): Promise<Prisma.BatchPayload> {
    if (isAdmin) {
      return prisma.notification.updateMany({
        where: {
          id,
          OR: [
            { userId },
            { userId: 'admin' },
            { type: 'MEMBER_LOGIN' },
            { type: 'USER_REGISTRATION' },
          ],
        },
        data: { read: true },
      });
    }

    return prisma.notification.updateMany({
      where: { id, userId },
      data: { read: true },
    });
  },

  markAllAsRead(userId: string, isAdmin = false): Promise<Prisma.BatchPayload> {
    if (isAdmin) {
      return prisma.notification.updateMany({
        where: {
          OR: [
            { userId },
            { userId: 'admin' },
            { type: 'MEMBER_LOGIN' },
            { type: 'USER_REGISTRATION' },
          ],
        },
        data: { read: true },
      });
    }

    return prisma.notification.updateMany({
      where: { userId },
      data: { read: true },
    });
  },
};
