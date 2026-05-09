const { PrismaClient } = require('./generated/client');

const globalForPrisma = global;

console.log("Initializing Prisma Client...");

if (globalForPrisma.prisma) {
  console.log("Reusing existing Prisma Client instance.");
} else {
  console.log("Creating new Prisma Client instance.");
}

const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: ['query', 'info', 'warn', 'error'],
    datasources: {
      db: {
        url: process.env.DATABASE_URL,
      },
    },
  });

if (process.env.NODE_ENV !== 'production') {
    if (!globalForPrisma.prisma) {
        console.log("Storing new Prisma Client instance on global object.");
    }
    globalForPrisma.prisma = prisma;
}


const getPrisma = () => {
  return prisma;
};

module.exports = { getPrisma };
