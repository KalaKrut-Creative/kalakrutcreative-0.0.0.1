const { PrismaClient } = require('./generated/client');

let prisma;

const getPrisma = () => {
  if (!prisma) {
    prisma = new PrismaClient({
      datasources: {
        db: {
          url: process.env.DATABASE_URL,
        },
      },
    });
  }
  return prisma;
};

module.exports = { getPrisma };
