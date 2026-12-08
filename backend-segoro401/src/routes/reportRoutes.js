
const express = require('express');
const router = express.Router();

const { getOmzetReport, getAnalitikReport } = require('../controllers/reportController');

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

// Ringkasan analitik bisnis DS hanya dapat diakses pemilik
router.get(
    '/analitik',
    authenticateToken,
    authorizeRole('pemilik'),
    getAnalitikReport
);

module.exports = router;
