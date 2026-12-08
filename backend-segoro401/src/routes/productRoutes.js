
const express = require('express');
const router = express.Router();

const {
    getProducts,
    createProduct
} = require('../controllers/productController');

const {
    authenticateToken,
    authorizeRole
} = require('../middleware/authMiddleware');

// Produk bisa dilihat pemilik dan kasir
router.get('/', authenticateToken, getProducts);

// Tambah menu baru hanya untuk pemilik
router.post('/', authenticateToken, authorizeRole('pemilik'), createProduct);

module.exports = router;
