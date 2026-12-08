
const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Login pengguna
const login = async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: 'Username dan password wajib diisi.'
            });
        }

        // Cari pengguna berdasarkan username
        const [users] = await db.query(
            'SELECT id, nama, username, password, role FROM users WHERE username = ?',
            [username]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Username atau password salah.'
            });
        }

        const user = users[0];

        // Cocokkan password dengan hash di database
        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: 'Username atau password salah.'
            });
        }

        // Buat token JWT
        const token = jwt.sign(
            {
                id: user.id,
                username: user.username,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || '1d'
            }
        );

        res.status(200).json({
            success: true,
            token,
            role: user.role
        });

    } catch (error) {
        console.error('Login error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Terjadi kesalahan pada server.'
        });
    }
};

// Login pemilik menggunakan PIN 6 digit
const loginByPin = async (req, res) => {
    try {
        const cleanPin = String(req.body?.pin || '').trim();
        const expectedPin = String(process.env.OWNER_PIN || '123456').trim();

        if (!cleanPin) {
            return res.status(400).json({
                success: false,
                message: 'Masukkan PIN pemilik terlebih dahulu.'
            });
        }

        if (cleanPin !== expectedPin) {
            return res.status(401).json({
                success: false,
                message: 'PIN pemilik salah.'
            });
        }

        const [owners] = await db.query(
            'SELECT id, nama, username, role FROM users WHERE role = ? ORDER BY id ASC LIMIT 1',
            ['pemilik']
        );

        if (owners.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Akun pemilik belum tersedia di database.'
            });
        }

        const owner = owners[0];
        const token = jwt.sign(
            {
                id: owner.id,
                username: owner.username,
                role: owner.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || '1d'
            }
        );

        res.status(200).json({
            success: true,
            token,
            role: owner.role
        });
    } catch (error) {
        console.error('Login PIN error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Terjadi kesalahan pada server.'
        });
    }
};

// Mendapatkan identitas pengguna yang sedang login
const getMe = async (req, res) => {
    try {
        const [users] = await db.query(
            'SELECT id, nama, username, role FROM users WHERE id = ?',
            [req.user.id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Pengguna tidak ditemukan.'
            });
        }

        res.status(200).json({
            success: true,
            data: users[0]
        });

    } catch (error) {
        console.error('Get user error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Gagal mengambil data pengguna.'
        });
    }
};

// Memperbarui profil pengguna yang sedang login (nama tampilan)
const updateMe = async (req, res) => {
    try {
        const cleanNama = String(req.body?.nama || '').trim();
        if (!cleanNama) {
            return res.status(400).json({
                success: false,
                message: 'Nama tidak boleh kosong.'
            });
        }
        if (cleanNama.length > 100) {
            return res.status(400).json({
                success: false,
                message: 'Nama maksimal 100 karakter.'
            });
        }

        await db.query('UPDATE users SET nama = ? WHERE id = ?', [cleanNama, req.user.id]);

        const [users] = await db.query(
            'SELECT id, nama, username, role FROM users WHERE id = ?',
            [req.user.id]
        );

        res.status(200).json({
            success: true,
            message: 'Profil berhasil diperbarui.',
            data: users[0]
        });
    } catch (error) {
        console.error('Update user error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Gagal memperbarui profil pengguna.'
        });
    }
};

module.exports = {
    login,
    loginByPin,
    getMe,
    updateMe
};
