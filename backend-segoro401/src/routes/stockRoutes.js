
const express = require('express');
const router = express.Router();

const {
    addStock
} = require('../controllers/stockController');

const {
    authenticateToken,
    authorizeRole
} = require('../middleware/authMiddleware');

// Penambahan stok hanya untuk pemilik
router.post(
    '/masuk',
    authenticateToken,
    authorizeRole('pemilik'),
    addStock
);

module.exports = router;
