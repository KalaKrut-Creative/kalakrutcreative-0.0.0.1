const { Router } = require('express');
const { getPrisma } = require('../db');
const { ethers } = require('ethers');
const { requireAuth } = require('../middleware.js');

const router = Router();
const prisma = getPrisma();

router.get('/transactions', async (req, res) => {
    const { walletAddress } = req.query;

    if (!walletAddress) {
        return res.status(400).json({ error: 'Wallet address is required.' });
    }

    try {
        // Fetch transactions from the blockchain
        // This is a placeholder for the actual implementation
        const transactions = await fetchTransactions(walletAddress);

        res.json({ transactions });
    } catch (error) {
        console.error('Error fetching wallet transactions:', error);
        res.status(500).json({ error: 'Internal server error.' });
    }
});

router.post('/verify-crypto-payment', requireAuth, async (req, res) => {
    const { orderId, transactionHash, chainId } = req.body;
    if (!orderId || !transactionHash || !chainId) {
        return res.status(400).json({ error: 'orderId, transactionHash, and chainId are required.' });
    }

    const numericChainId = Number(chainId);
    const rpcUrl = {
        80002: process.env.AMOY_RPC_URL,
        137: process.env.POLYGON_RPC_URL,
        11155111: process.env.SEPOLIA_RPC_URL,
        31337: process.env.HARDHAT_RPC_URL,
    }[numericChainId];
    if (!rpcUrl) {
        return res.status(503).json({ error: 'Crypto settlement is not configured for this chain.' });
    }

    try {
        const order = await prisma.marketplaceOrder.findUnique({
            where: { id: orderId },
            include: { item: { include: { seller: true } }, transaction: true, buyer: true },
        });
        if (!order) return res.status(404).json({ error: 'Marketplace order not found.' });
        if (order.buyerId !== req.user.id) return res.status(403).json({ error: 'This is not your marketplace order.' });
        if (order.status !== 'PAYMENT_PENDING') return res.status(409).json({ error: 'The marketplace order is already settled or closed.' });

        const existingReference = await prisma.fiatTransaction.findFirst({
            where: { referenceId: transactionHash },
        });
        if (existingReference) return res.status(409).json({ error: 'This blockchain transaction has already been used.' });

        const provider = new ethers.providers.JsonRpcProvider(rpcUrl);
        const [receipt, transaction] = await Promise.all([
            provider.getTransactionReceipt(transactionHash),
            provider.getTransaction(transactionHash),
        ]);
        if (!receipt || receipt.status !== 1 || !transaction) {
            return res.status(422).json({ error: 'The blockchain transaction is missing or not confirmed successfully.' });
        }

        const confirmations = await receipt.confirmations;
        if (typeof confirmations === 'number' && confirmations < 1) {
            return res.status(422).json({ error: 'The blockchain transaction is not confirmed.' });
        }

        const senderAddress = req.user.walletAddress;
        if (!senderAddress || transaction.from.toLowerCase() !== senderAddress.toLowerCase()) {
            return res.status(403).json({ error: 'The transaction sender does not match the authenticated wallet.' });
        }

        const recipientAddress = order.item.seller.walletAddress;
        if (!recipientAddress || !ethers.utils.isAddress(recipientAddress) || !transaction.to || transaction.to.toLowerCase() !== recipientAddress.toLowerCase()) {
            return res.status(422).json({ error: 'The transaction recipient does not match the marketplace seller.' });
        }

        const nativePriceUsd = Number(process.env[`CHAIN_NATIVE_PRICE_USD_${numericChainId}`]);
        if (!nativePriceUsd || nativePriceUsd <= 0) {
            return res.status(503).json({ error: 'Verified crypto quote configuration is missing.' });
        }
        const expectedUsd = Number(order.priceAtPurchase) * Number(order.quantity);
        const expectedNative = ethers.utils.parseEther((expectedUsd / nativePriceUsd).toFixed(18));
        if (transaction.value.lt(expectedNative)) {
            return res.status(422).json({ error: 'The transaction amount does not cover the marketplace order.' });
        }

        const updatedOrder = await prisma.$transaction(async (tx) => {
            await tx.fiatTransaction.update({
                where: { id: order.transactionId },
                data: {
                    status: 'COMPLETED',
                    referenceId: transactionHash,
                    notes: `Verified blockchain payment on chain ${numericChainId}`,
                },
            });
            return tx.marketplaceOrder.update({
                where: { id: order.id },
                data: { status: 'COMPLETED' },
                include: { item: true, transaction: true },
            });
        });

        res.json({ success: true, order: updatedOrder });
    } catch (error) {
        console.error('Crypto payment verification failed:', error);
        res.status(500).json({ error: 'Failed to verify the blockchain transaction.' });
    }
});

async function fetchTransactions(walletAddress) {
    // This is a placeholder for the actual implementation
    // You will need to replace this with a call to a blockchain API
    return [];
}

module.exports = router;