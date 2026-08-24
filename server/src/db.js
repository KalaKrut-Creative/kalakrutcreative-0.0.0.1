const { PrismaClient } = require('@prisma/client');

const globalForPrisma = global;

console.log("Initializing Prisma Client...");

const prisma = globalForPrisma.prisma || new PrismaClient({
  log: ['query', 'info', 'warn', 'error'],
});

if (process.env.NODE_ENV !== 'production') {
  if (!globalForPrisma.prisma) {
    console.log("Storing new Prisma Client instance on global object for development.");
    globalForPrisma.prisma = prisma;
  }
}

const getPrisma = () => {
  return prisma;
};

module.exports = { getPrisma };
