const { PrismaClient } = require('./generated/client');

// PrismaClient is attached to the `global` object in development to prevent
// exhausting the database connection limit.
//
// learn more:
// https://pris.ly/d/help/next-js-best-practices

const globalForPrisma = global;

const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    datasources: {
      db: {
        url: process.env.DATABASE_URL,
      },
    },
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

const getPrisma = () => {
  return prisma;
};

module.exports = { getPrisma };
