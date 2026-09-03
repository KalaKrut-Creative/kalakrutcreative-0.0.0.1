const { PrismaClient } = require('@prisma/client');

const globalForPrisma = global;

console.log("Initializing Prisma Client...");

// DEFINITIVE FIX: Changed log level to stop query spam in the terminal.
const prisma = globalForPrisma.prisma || new PrismaClient({
  log: ['warn', 'error'],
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
