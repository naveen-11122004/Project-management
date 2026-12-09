import type { AuthenticatedUser } from '../types/express';
import { activityRepository } from '../repositories/activity.repository';

interface ActivityInput {
  action: string;
  entityType: string;
  entityId: string;
  entityTitle: string;
  metadata?: Record<string, string>;
}

/**
 * Records an audit entry for an admin action (mirrors `addActivity` in the
 * frontend store). Best effort: an audit failure never fails the operation
 * itself, it is logged instead.
 */
export function recordActivity(actor: AuthenticatedUser, input: ActivityInput): void {
  activityRepository
    .create({
      organizationId: actor.organizationId,
      userId: actor.id,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      entityTitle: input.entityTitle,
      ...(input.metadata ? { metadata: input.metadata } : {}),
    })
    .catch((error) => {
      console.error('[activity] failed to record audit entry', error);
    });
}
