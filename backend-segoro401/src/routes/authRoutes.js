
const express = require('express');
const router = express.Router();

const {
    login,
    loginByPin,
    getMe
} = require('../controllers/authController');

const {
    authenticateToken
} = require('../middleware/authMiddleware');

// POST /api/auth/login
router.post('/login', login);

// POST /api/auth/login-pin
router.post('/login-pin', loginByPin);

// GET /api/auth/me
router.get('/me', authenticateToken, getMe);

module.exports = router;
