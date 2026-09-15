const { PrismaClient, UserRole, UserStatus } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  console.log('Starting to create DAO users...');

  const password = 'Creatkala!2';
  const hashedPassword = await bcrypt.hash(password, 10);

  // DAO Member
  const daoMember = await prisma.user.upsert({
    where: { email: 'kalakrutconceptminers+daomember@gmail.com' },
    update: {
      role: UserRole.DAO_MEMBER,
      status: UserStatus.ACTIVE,
    },
    create: {
      email: 'kalakrutconceptminers+daomember@gmail.com',
      name: 'DAO Member',
      password: hashedPassword,
      role: UserRole.DAO_MEMBER,
      status: UserStatus.ACTIVE,
      emailVerified: new Date(),
    },
  });
  console.log(`DAO Member user upserted: ${daoMember.email}`);

  // DAO Governor
  const daoGovernor = await prisma.user.upsert({
    where: { email: 'kalakrutconceptminers+daogovernor@gmail.com' },
    update: {
      role: UserRole.DAO_GOVERNOR,
      status: UserStatus.ACTIVE,
    },
    create: {
      email: 'kalakrutconceptminers+daogovernor@gmail.com',
      name: 'DAO Governor',
      password: hashedPassword,
      role: UserRole.DAO_GOVERNOR,
      status: UserStatus.ACTIVE,
      emailVerified: new Date(),
    },
  });
  console.log(`DAO Governor user upserted: ${daoGovernor.email}`);

  console.log('DAO user creation script finished.');
}

main()
  .catch((e) => {
    console.error('An error occurred during DAO user creation:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
