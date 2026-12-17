const mysql = require('mysql2/promise');
require('dotenv').config();

// Membuat koneksi pool ke MySQL (TiDB Cloud)
const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT || 4000,

    ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },

    waitForConnections: true,
    connectionLimit: 3,
    queueLimit: 0
});

module.exports = db;