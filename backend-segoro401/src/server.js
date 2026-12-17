
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const db = require('./config/db');

const advisorRoutes = require('./routes/advisorRoutes');
const reportRoutes = require('./routes/reportRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const { getLiveMenusForDS } = require('./controllers/productController');
const stockRoutes = require('./routes/stockRoutes');

const app = express();

// Middleware harus dipasang SEBELUM seluruh routes
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Origin tidak diizinkan oleh CORS'));
    }
}));

app.use(express.json());

// Routes autentikasi
app.use('/api/auth', authRoutes);

// Routes produk dan stok
app.use('/api/produk', productRoutes);
app.use('/api/menus', productRoutes);
app.get('/api/v1/menus', getLiveMenusForDS);
app.use('/api/stok', stockRoutes);

// Routes transaksi
app.use('/api/transaksi', transactionRoutes);

// Routes laporan & Smart Stock Advisor
app.use('/api/laporan', reportRoutes);
app.use('/api/advisor', advisorRoutes);

// Endpoint untuk mengecek server
app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Backend Segoro 401 berhasil berjalan!',
        status: 'OK'
    });
});

// Endpoint untuk mengecek koneksi database
app.get('/api/db-health', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT 1 AS hasil');

        res.status(200).json({
            success: true,
            message: 'Koneksi MySQL berhasil!',
            database: process.env.DB_NAME,
            result: rows[0].hasil
        });

    } catch (error) {
        console.error('Database error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Koneksi MySQL gagal!'
        });
    }
});

// Menjalankan server (lokal) & export untuk Vercel
const PORT = process.env.PORT || 3000;

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Backend berjalan pada http://localhost:${PORT}`);
    });
}

module.exports = app;
