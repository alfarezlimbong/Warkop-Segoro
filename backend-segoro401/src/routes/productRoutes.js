const express = require('express');
const router = express.Router();

const {
    getProducts,
    createProduct,
    updateProduct,
    deleteProduct
} = require('../controllers/productController');

const {
    authenticateToken,
    authorizeRole
} = require('../middleware/authMiddleware');

// Produk bisa dilihat pemilik dan kasir
router.get('/', authenticateToken, getProducts);

// Tambah, edit, dan hapus menu hanya untuk pemilik
router.post('/', authenticateToken, authorizeRole('pemilik'), createProduct);
router.put('/:id', authenticateToken, authorizeRole('pemilik'), updateProduct);
router.delete('/:id', authenticateToken, authorizeRole('pemilik'), deleteProduct);

module.exports = router;
