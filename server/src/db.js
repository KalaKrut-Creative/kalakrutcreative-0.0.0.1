const { PrismaClient } = require('@prisma/client');

// PrismaClient is attached to the `global` object in development to prevent
// exhausting your database connection limit.
//
// Learn more: https://pris.ly/d/help/next-js-best-practices

const globalForPrisma = global;

// DEFINITIVE FIX: This is the canonical way to instantiate Prisma Client.
// It ensures that in development, hot-reloading doesn't create new instances.
// The client is now correctly sourced from '@prisma/client' and managed globally.
const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: ['warn', 'error'],
  });

if (process.env.NODE_ENV !== 'production') {
    if (!globalForPrisma.prisma) {
        console.log("✅ [DB] Storing new Prisma Client instance on global object for development.");
        globalForPrisma.prisma = prisma;
    }
}

// The getPrisma function now reliably returns the single, correct instance.
const getPrisma = () => {
  return prisma;
};

module.exports = { getPrisma };
