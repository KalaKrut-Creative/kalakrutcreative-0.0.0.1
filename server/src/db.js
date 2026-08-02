const { PrismaClient } = require('@prisma/client');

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
        url: process.env.DATABASE_URL || "postgresql://prisma:prisma@db:5432/kalakrut?schema=public",
      },
    },
  });

if (process.env.NODE_ENV !== 'production') {
    if (!globalForPrisma.prisma) {
        console.log("Storing new Prisma Client instance on global object.");
        // Establish a connection and handle potential errors
        try {
            prisma.$connect();
            console.log("Prisma Client connected successfully.");
        } catch (error) {
            console.error("Failed to connect to the database:", error);
        }
    }
    globalForPrisma.prisma = prisma;
}


const getPrisma = () => {
  return prisma;
};

module.exports = { getPrisma };