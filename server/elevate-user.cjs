
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function elevateUser() {
  const email = 'bhoominpandya@gmail.com';
  const password = 'Creatkala!2';

  const userExists = await prisma.user.findUnique({ where: { email }});
  const hashedPassword = await bcrypt.hash(password, 10);

  if (userExists) {
    console.log('User with email bhoominpandya@gmail.com already exists. Updating to ADMIN...');
    const updatedUser = await prisma.user.update({
        where: { email },
        data: {
            role: 'ADMIN',
            password: hashedPassword,
            status: 'ACTIVE'
        }
    });
    console.log('Existing user has been updated to ADMIN role.');
    return updatedUser;
  } else {
    console.log('Creating new user bhoominpandya@gmail.com and making them ADMIN...');
    const newUser = await prisma.user.create({
      data: {
        email: email,
        name: 'Bhoomin Pandya',
        password: hashedPassword,
        role: 'ADMIN',
        status: 'ACTIVE',
        avatar: 'https://picsum.photos/seed/admin/200',
        location: 'The Internet',
      },
    });
    console.log('New admin user created.');
    return newUser;
  }
}

elevateUser()
  .then((user) => {
    console.log('Script finished successfully.');
    console.log('Admin user details:', user);
  })
  .catch((e) => {
    console.error('An error occurred:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    console.log('Database connection closed.');
  });
