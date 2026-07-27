const { PrismaClient, MarketplaceItemStatus } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const vinylId = 'clg1x3k2c0002wucg3j3q7b3b';
  const newQuantity = 25;

  try {
    const updatedItem = await prisma.marketplaceItem.update({
      where: {
        id: vinylId,
      },
      data: {
        quantity: newQuantity,
        status: MarketplaceItemStatus.APPROVED,
      },
    });
    console.log('Successfully replenished "Signed \'Chromatic Dreams\' Vinyl".');
    console.log(`New quantity: ${updatedItem.quantity}`);
    console.log(`Status: ${updatedItem.status}`);
  } catch (error) {
    console.error('Failed to replenish item:', error);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
