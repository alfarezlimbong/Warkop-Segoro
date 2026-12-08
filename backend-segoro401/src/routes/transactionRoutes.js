
const express = require('express');
const router = express.Router();

const {
    createTransaction,
    getTransactions,
    resetTransactions,
    deleteTransaction
} = require('../controllers/transactionController');

const {
    authenticateToken,
    authorizeRole
} = require('../middleware/authMiddleware');

// Pemilik dan kasir boleh melihat riwayat transaksi
router.get(
    '/',
    authenticateToken,
    authorizeRole('pemilik', 'kasir'),
    getTransactions
);

// Pemilik dan kasir boleh membuat transaksi
router.post(
    '/',
    authenticateToken,
    authorizeRole('pemilik', 'kasir'),
    createTransaction
);

// Reset histori transaksi hanya untuk pemilik (dengan PIN)
router.post(
    '/reset',
    authenticateToken,
    authorizeRole('pemilik'),
    resetTransactions
);

// Hapus satu transaksi hanya untuk pemilik (dengan PIN)
router.delete(
    '/:id',
    authenticateToken,
    authorizeRole('pemilik'),
    deleteTransaction
);

module.exports = router;
