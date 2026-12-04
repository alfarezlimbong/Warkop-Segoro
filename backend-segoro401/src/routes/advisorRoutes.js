
const express = require('express');
const router = express.Router();

const {
    getRecommendations
} = require('../controllers/advisorController');

const {
    authenticateToken,
    authorizeRole
} = require('../middleware/authMiddleware');

// Smart Stock Advisor hanya dapat diakses pemilik
router.post(
    '/rekomendasi',
    authenticateToken,
    authorizeRole('pemilik'),
    getRecommendations
);

module.exports = router;
