
const express = require('express');
const router = express.Router();

const { getOmzetReport } = require('../controllers/reportController');

const {
    authenticateToken,
    authorizeRole
} = require('../middleware/authMiddleware');

// Laporan omzet hanya dapat diakses pemilik
router.get(
    '/omzet',
    authenticateToken,
    authorizeRole('pemilik'),
    getOmzetReport
);

module.exports = router;
