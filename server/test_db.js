
const { PrismaClient } = require('./src/generated/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Attempting to connect to the database...');
  try {
    await prisma.$connect();
    console.log('Database connection successful!');
    
    console.log('Fetching users...');
    const allUsers = await prisma.user.findMany();
    console.log('Successfully fetched users:', allUsers);
    
  } catch (error) {
    console.error('Error connecting to the database or fetching users:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
    console.log('Database connection closed.');
  }
}

main();
