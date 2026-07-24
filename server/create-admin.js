
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function createAdmin() {
  console.log('Starting to create admin user...');
  const adminEmail = 'bhoominpandya@gmail.com';
  const adminPassword = 'Creatkala!2';

  try {
    // Check if bcrypt is available
    if (!bcrypt) {
        throw new Error("bcrypt.js is not installed. Please run 'npm install bcryptjs'.");
    }
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    const adminUser = await prisma.user.upsert({
      where: { email: adminEmail },
      update: {
        role: 'ADMIN',
        status: 'ACTIVE',
        password: hashedPassword,
      },
      create: {
        email: adminEmail,
        name: 'Bhoomin Pandya',
        password: hashedPassword,
        role: 'ADMIN',
        status: 'ACTIVE',
        avatar: 'https://i.pravatar.cc/50?u=admin-bhoomin',
      },
    });

    console.log('Admin user created/updated successfully:');
    console.log(adminUser);

  } catch (error) {
    console.error('Error creating admin user:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

createAdmin();
