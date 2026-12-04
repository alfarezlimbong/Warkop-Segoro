
require('dotenv').config();

const bcrypt = require('bcryptjs');
const db = require('./config/db');

const createUsers = async () => {
    try {
        const accounts = [
            {
                nama: 'Pemilik Segoro 401',
                username: 'pemilik',
                password: process.env.INITIAL_OWNER_PASSWORD,
                role: 'pemilik'
            },
            {
                nama: 'Kasir Segoro 401',
                username: 'kasir',
                password: process.env.INITIAL_CASHIER_PASSWORD,
                role: 'kasir'
            }
        ];

        for (const account of accounts) {
            if (!account.password) {
                throw new Error(
                    `Password untuk akun ${account.username} belum diatur di .env`
                );
            }

            const [existing] = await db.query(
                'SELECT id FROM users WHERE username = ?',
                [account.username]
            );

            if (existing.length > 0) {
                console.log(`Akun ${account.username} sudah tersedia.`);
                continue;
            }

            const hashedPassword = await bcrypt.hash(
                account.password,
                10
            );

            await db.query(
                `INSERT INTO users (nama, username, password, role)
                 VALUES (?, ?, ?, ?)`,
                [
                    account.nama,
                    account.username,
                    hashedPassword,
                    account.role
                ]
            );

            console.log(`Akun ${account.username} berhasil dibuat.`);
        }

        console.log('\nProses pembuatan akun selesai!');

    } catch (error) {
        console.error('\n========== DETAIL ERROR ==========');
        console.error('Error lengkap:', error);
        console.error('Pesan:', error.message);
        console.error('Kode:', error.code);
        console.error('Stack:', error.stack);
        console.error('==================================\n');

        process.exitCode = 1;

    } finally {
        await db.end();
    }
};

createUsers();
