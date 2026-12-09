import { notificationRepository } from '../repositories/notification.repository';
import { userRepository } from '../repositories/user.repository';
import { activityRepository } from '../repositories/activity.repository';
import type { AuthenticatedUser } from '../types/express';

export interface CreateAdminNotificationParams {
  title: string;
  message: string;
  type?: string;
  link?: string;
  metadata?: Record<string, any>;
}

export const notificationService = {
  /**
   * Broadcasts a notification to all active Administrators (and admin@demo.com).
   * Persisted directly to PostgreSQL database.
   */
  async notifyAdmins(params: CreateAdminNotificationParams): Promise<void> {
    try {
      const admins = await userRepository.findAdmins();
      const adminIds = new Set<string>(admins.map((a) => a.id));

      // Also ensure admin@demo.com is included if exists
      const demoAdmin = await userRepository.findByEmail('admin@demo.com');
      if (demoAdmin) {
        adminIds.add(demoAdmin.id);
      }

      // If no admin records found yet, fallback to pseudo-id 'admin'
      if (adminIds.size === 0) {
        adminIds.add('admin');
      }

      const notifs = Array.from(adminIds).map((userId) => ({
        organizationId: 'org-001',
        userId,
        title: params.title,
        message: params.message,
        type: params.type || 'MEMBER_LOGIN',
        read: false,
        link: params.link || '/admin/users',
        metadata: params.metadata ? JSON.parse(JSON.stringify(params.metadata)) : undefined,
      }));

      for (const item of notifs) {
        await notificationRepository.create(item);
      }
    } catch (error) {
      console.error('[NotificationService] Failed to persist admin notification:', error);
    }
  },

  /**
   * Records a member login event to both activities and notifications tables in PostgreSQL.
   */
  async recordMemberLogin(data: {
    userId?: string;
    email: string;
    name: string;
    authProvider?: string;
    employeeId?: string;
  }) {
    try {
      // 1. Persist audit activity into PostgreSQL
      await activityRepository.create({
        organizationId: 'org-001',
        userId: data.userId || 'member',
        action: `logged in via ${data.authProvider || 'Microsoft Entra ID'}`,
        entityType: 'USER_LOGIN',
        entityId: data.userId || 'member',
        entityTitle: `Member Login: ${data.name}`,
        metadata: {
          email: data.email,
          name: data.name,
          employeeId: data.employeeId || '',
          authProvider: data.authProvider || 'MICROSOFT',
          timestamp: new Date().toISOString(),
        },
      });

      // 2. Persist admin notification into PostgreSQL
      await this.notifyAdmins({
        title: 'Member Logged In',
        message: `${data.name} (${data.email}) logged in via ${data.authProvider || 'Microsoft Entra ID'}.`,
        type: 'MEMBER_LOGIN',
        link: '/admin/users',
        metadata: {
          userId: data.userId,
          email: data.email,
          name: data.name,
          employeeId: data.employeeId,
          authProvider: data.authProvider || 'MICROSOFT',
          timestamp: new Date().toISOString(),
        },
      });

      return { success: true };
    } catch (error) {
      console.error('[NotificationService] Failed to record member login:', error);
      return { success: false, error: String(error) };
    }
  },

  async getUserNotifications(user: AuthenticatedUser, limit = 50) {
    const isAdmin = user.role === 'ADMIN';
    const [notifications, unreadCount] = await Promise.all([
      notificationRepository.findForUserOrAdmin(user.id, isAdmin, limit),
      notificationRepository.countUnread(user.id, isAdmin),
    ]);

    return {
      notifications,
      unreadCount,
    };
  },

  async markAsRead(id: string, user: AuthenticatedUser) {
    const isAdmin = user.role === 'ADMIN';
    await notificationRepository.markAsRead(id, user.id, isAdmin);
    return { success: true };
  },

  async markAllAsRead(user: AuthenticatedUser) {
    const isAdmin = user.role === 'ADMIN';
    await notificationRepository.markAllAsRead(user.id, isAdmin);
    return { success: true };
  },
};
