
const express = require('express');
const router = express.Router();

const {
    createTransaction,
    getTransactions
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

module.exports = router;
