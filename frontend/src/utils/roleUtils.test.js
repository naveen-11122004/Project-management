import { describe, expect, it } from 'vitest';

import {
  canManageCustomFields,
  canAssignTasks,
  canCreatePI,
  getEffectiveProjectRole
} from './roleUtils';

describe('canManageCustomFields', () => {
  it('allows Admins and Project Managers to manage field definitions', () => {
    expect(canManageCustomFields('ADMIN')).toBe(true);
    expect(canManageCustomFields('PROJECT_MANAGER')).toBe(true);
  });

  it('blocks Members and anonymous users', () => {
    expect(canManageCustomFields('MEMBER')).toBe(false);
    expect(canManageCustomFields(undefined)).toBe(false);
  });

  it('covers every declared role exactly', () => {
    const roles = ['ADMIN', 'PROJECT_MANAGER', 'MEMBER'];
    const allowed = roles.filter((r) => canManageCustomFields(r));
    expect(allowed).toEqual(['ADMIN', 'PROJECT_MANAGER']);
  });
});

describe('canAssignTasks', () => {
  it('allows Members, Project Managers, and Admins to assign tasks', () => {
    expect(canAssignTasks('MEMBER')).toBe(true);
    expect(canAssignTasks('PROJECT_MANAGER')).toBe(true);
    expect(canAssignTasks('ADMIN')).toBe(true);
  });
});

describe('canCreatePI', () => {
  it('restricts PI creation to Admin only; Project Manager cannot create PI', () => {
    expect(canCreatePI('ADMIN')).toBe(true);
    expect(canCreatePI('PROJECT_MANAGER')).toBe(false);
    expect(canCreatePI('MEMBER')).toBe(false);
  });
});

describe('getEffectiveProjectRole', () => {
  it('evaluates Project Manager for user assigned as projectManagerId', () => {
    const project = { id: 'proj-005', projectManagerId: 'u-sethu', memberships: [] };
    const user = { id: 'u-sethu', role: 'MEMBER' };
    expect(getEffectiveProjectRole(project, user)).toBe('PROJECT_MANAGER');
  });

  it('evaluates Member for user in another project where they are only a member', () => {
    const project = { id: 'proj-002', projectManagerId: 'u-other', memberships: [{ userId: 'u-sethu', role: 'MEMBER' }] };
    const user = { id: 'u-sethu', role: 'MEMBER' };
    expect(getEffectiveProjectRole(project, user)).toBe('MEMBER');
  });

  it('evaluates Project Manager for user holding PROJECT_MANAGER role in project memberships', () => {
    const project = { id: 'proj-003', projectManagerId: 'u-other', memberships: [{ userId: 'u-sethu', role: 'PROJECT_MANAGER' }] };
    const user = { id: 'u-sethu', role: 'MEMBER' };
    expect(getEffectiveProjectRole(project, user)).toBe('PROJECT_MANAGER');
  });
});