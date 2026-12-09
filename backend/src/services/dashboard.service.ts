import { prisma } from '../config/prisma';

export const dashboardService = {
  async getOverview(organizationId = 'org-001') {
    // 1. Projects
    const projects = await prisma.project.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      include: { memberships: true },
    });

    const activeProjects = projects.filter((p) => p.status === 'ACTIVE');
    const completedProjects = projects.filter((p) => p.status === 'COMPLETED');

    // 2. Users (all active team members)
    const users = await prisma.user.findMany({
      where: { organizationId },
      orderBy: { employeeId: 'asc' },
      select: {
        id: true,
        employeeId: true,
        name: true,
        email: true,
        role: true,
        status: true,
        jobTitle: true,
        avatarColor: true,
        avatarUrl: true,
        lastActiveAt: true,
      },
    });

    const activeUsers = users.filter((u) => u.status === 'ACTIVE');

    // 3. Work Items
    const workItems = await prisma.workItem.findMany({
      where: { isDeleted: false },
      orderBy: { createdAt: 'desc' },
    });

    const completedTasks = workItems.filter((w) => w.status === 'DONE');
    const inProgressTasks = workItems.filter(
      (w) => w.status === 'IN_PROGRESS' || w.status === 'IN_REVIEW',
    );
    const todoTasks = workItems.filter(
      (w) => w.status === 'TODO' || (w.status as string) === 'BACKLOG',
    );
    const pendingTasks = workItems.filter((w) => w.status !== 'DONE');

    const totalTasksCount = workItems.length;
    const completedPct = totalTasksCount > 0 ? Math.round((completedTasks.length / totalTasksCount) * 100) : 0;
    const inProgressPct = totalTasksCount > 0 ? Math.round((inProgressTasks.length / totalTasksCount) * 100) : 0;
    const todoPct = totalTasksCount > 0 ? Math.max(0, 100 - completedPct - inProgressPct) : 0;

    // 4. Activities (recent audit events)
    const activities = await prisma.activity.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    const activitiesWithUser = activities.map((act) => {
      const u = users.find((user) => user.id === act.userId);
      return {
        ...act,
        user: u ? { name: u.name, avatarColor: u.avatarColor, role: u.role } : null,
      };
    });

    // 5. Teams
    const teams = await prisma.team.findMany({
      where: { organizationId },
    });

    // 6. Weekly task activity distribution (Mon-Sun)
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const tasksActivity = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((dayName) => {
      const matching = workItems.filter((w) => {
        const itemDay = days[new Date(w.createdAt).getDay()];
        return itemDay === dayName;
      });
      return {
        day: dayName,
        completed: matching.filter((w) => w.status === 'DONE').length,
        inProgress: matching.filter((w) => w.status === 'IN_PROGRESS' || w.status === 'IN_REVIEW').length,
        created: matching.length,
        total: matching.length,
      };
    });

    // 7. Kanban grouped work items
    const kanban = {
      todo: todoTasks,
      inProgress: workItems.filter((w) => w.status === 'IN_PROGRESS'),
      inReview: workItems.filter((w) => w.status === 'IN_REVIEW'),
      done: completedTasks,
    };

    // 8. Program Increments & Sprints
    const pis = await prisma.programIncrement.findMany({
      orderBy: { number: 'asc' },
    });
    const sprints = await prisma.sprint.findMany({
      where: { isArchived: false },
      orderBy: { iterationNumber: 'asc' },
    });

    return {
      metrics: {
        activeProjects: activeProjects.length,
        completedProjects: completedProjects.length,
        tasksCompleted: completedTasks.length,
        pendingTasks: pendingTasks.length,
        teamMembers: activeUsers.length,
        totalTasks: totalTasksCount,
      },
      projects,
      tasksOverview: {
        total: totalTasksCount,
        completed: completedTasks.length,
        inProgress: inProgressTasks.length,
        todo: todoTasks.length,
        completedPct,
        inProgressPct,
        todoPct,
      },
      teamMembers: users,
      tasks: workItems,
      activities: activitiesWithUser,
      teams,
      tasksActivity,
      kanban,
      pis,
      sprints,
    };
  },
};
