
const express = require('express');
const router = express.Router();

const {
    getProducts
} = require('../controllers/productController');

const {
    authenticateToken
} = require('../middleware/authMiddleware');

// Produk bisa dilihat pemilik dan kasir
router.get('/', authenticateToken, getProducts);

module.exports = router;
