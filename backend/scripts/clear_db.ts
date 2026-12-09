import { prisma } from '../src/config/prisma';

async function main() {
  console.log('Clearing database data while preserving Admin login data...');

  // 1. Delete all work items
  const workItems = await prisma.workItem.deleteMany({});
  console.log(`Deleted ${workItems.count} work items.`);

  // 2. Delete all project memberships
  const projectMemberships = await prisma.projectMembership.deleteMany({});
  console.log(`Deleted ${projectMemberships.count} project memberships.`);

  // 3. Delete all projects
  const projects = await prisma.project.deleteMany({});
  console.log(`Deleted ${projects.count} projects.`);

  // 4. Delete all team memberships
  const teamMemberships = await prisma.teamMembership.deleteMany({});
  console.log(`Deleted ${teamMemberships.count} team memberships.`);

  // 5. Delete all teams
  const teams = await prisma.team.deleteMany({});
  console.log(`Deleted ${teams.count} teams.`);

  // 6. Delete all activities
  const activities = await prisma.activity.deleteMany({});
  console.log(`Deleted ${activities.count} activities.`);

  // 7. Delete all users except ADMIN
  const users = await prisma.user.deleteMany({
    where: {
      NOT: {
        role: 'ADMIN',
      },
    },
  });
  console.log(`Deleted ${users.count} non-admin users.`);

  // Verify remaining users
  const remainingUsers = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      role: true,
      employeeId: true,
      name: true,
      passwordHash: true,
      authProvider: true,
    },
  });

  console.log('Remaining user(s) in DB:');
  console.log(remainingUsers.map(u => ({ ...u, passwordHash: u.passwordHash ? '[HASH SET]' : '[NO HASH]' })));
}

main()
  .catch((e) => {
    console.error('Error clearing DB:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
