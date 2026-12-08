
const db = require('../config/db');
const crypto = require('crypto');

// Membuat transaksi penjualan
const createTransaction = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const { items, payment_method } = req.body;
        const metode = payment_method || 'Tunai';

        // Validasi dasar
        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Keranjang transaksi masih kosong.'
            });
        }

        if (!['Tunai', 'QRIS Dinamis'].includes(metode)) {
            return res.status(400).json({
                success: false,
                message: 'Metode pembayaran tidak valid.'
            });
        }

        // Validasi dan gabungkan produk yang sama
        const itemMap = new Map();

        for (const item of items) {
            const produkId = Number(item.menu_id);
            const qty = Number(item.qty);

            if (!Number.isInteger(produkId) || produkId <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'ID produk tidak valid. Gunakan ID produk dari API backend.'
                });
            }

            if (!Number.isInteger(qty) || qty <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Jumlah produk harus berupa bilangan bulat positif.'
                });
            }

            itemMap.set(
                produkId,
                (itemMap.get(produkId) || 0) + qty
            );
        }

        const daftarItem = Array.from(itemMap, ([id, qty]) => ({
            id,
            qty
        }));

        await connection.beginTransaction();

        // Mengunci baris produk agar stok tidak berubah
        // saat transaksi sedang diproses
        const placeholders = daftarItem.map(() => '?').join(',');

        const [produkDatabase] = await connection.query(
            `SELECT id, nama, harga, stok
             FROM products
             WHERE id IN (${placeholders})
             ORDER BY id
             FOR UPDATE`,
            daftarItem.map(item => item.id)
        );

        if (produkDatabase.length !== daftarItem.length) {
            throw new Error('Salah satu produk tidak ditemukan.');
        }

        const produkMap = new Map(
            produkDatabase.map(produk => [Number(produk.id), produk])
        );

        let total = 0;
        const detailTransaksi = [];

        // Validasi stok dan hitung total berdasarkan database
        for (const item of daftarItem) {
            const produk = produkMap.get(item.id);
            const harga = Number(produk.harga);

            if (Number(produk.stok) < item.qty) {
                throw new Error(
                    `Stok ${produk.nama} tidak mencukupi. Stok tersedia: ${produk.stok}.`
                );
            }

            const subtotal = harga * item.qty;
            total += subtotal;

            detailTransaksi.push({
                produk_id: item.id,
                nama: produk.nama,
                qty: item.qty,
                harga,
                subtotal
            });
        }

        // QRIS manual dianggap dibayar sesuai total
        const bayar = metode === 'QRIS Dinamis'
            ? total
            : Number(req.body.bayar);

        if (!Number.isSafeInteger(bayar) || bayar < total) {
            throw new Error('Nominal pembayaran tidak valid atau kurang dari total.');
        }

        const kembalian = bayar - total;

        // Membuat kode transaksi unik
        const kodeTransaksi =
            `TRX-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

        // Menyimpan transaksi utama
        const [hasilTransaksi] = await connection.query(
            `INSERT INTO transactions
             (kode_transaksi, user_id, total, bayar, kembalian, payment_method)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                kodeTransaksi,
                req.user.id,
                total,
                bayar,
                kembalian,
                metode
            ]
        );

        const transactionId = hasilTransaksi.insertId;

        // Menyimpan detail, mengurangi stok, dan mencatat stok keluar
        for (const item of detailTransaksi) {
            await connection.query(
                `INSERT INTO transaction_details
                 (transaction_id, product_id, qty, harga_satuan, subtotal)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                    transactionId,
                    item.produk_id,
                    item.qty,
                    item.harga,
                    item.subtotal
                ]
            );

            await connection.query(
                `UPDATE products
                 SET stok = stok - ?
                 WHERE id = ?`,
                [item.qty, item.produk_id]
            );

            await connection.query(
                `INSERT INTO stock_movements
                 (product_id, user_id, transaction_id, tipe, jumlah, keterangan)
                 VALUES (?, ?, ?, 'keluar', ?, ?)`,
                [
                    item.produk_id,
                    req.user.id,
                    transactionId,
                    item.qty,
                    `Penjualan ${kodeTransaksi}`
                ]
            );
        }

        await connection.commit();

        const [transaksiBaru] = await connection.query(
            `SELECT created_at
             FROM transactions
             WHERE id = ?`,
            [transactionId]
        );

        // Format response disesuaikan dengan frontend Mas Kiel
        res.status(201).json({
            id: kodeTransaksi,
            tanggal: new Date(transaksiBaru[0].created_at).toISOString(),
            payment_method: metode,
            items: detailTransaksi.map(item => ({
                menu_id: String(item.produk_id),
                nama: item.nama,
                qty: item.qty,
                harga: item.harga
            })),
            total,
            bayar,
            kembalian
        });

    } catch (error) {
        await connection.rollback();

        console.error('Create transaction error:', error);

        res.status(400).json({
            success: false,
            message: error.message || 'Transaksi gagal diproses.'
        });

    } finally {
        connection.release();
    }
};


// Mengambil riwayat transaksi
const getTransactions = async (req, res) => {
    try {
        const [transactions] = await db.query(
            `SELECT id, kode_transaksi, total, bayar,
                    kembalian, payment_method, created_at
             FROM transactions
             ORDER BY created_at DESC
             LIMIT 100`
        );

        const [details] = await db.query(
            `SELECT td.transaction_id, p.id AS product_id,
                    p.nama, td.qty, td.harga_satuan
             FROM transaction_details td
             JOIN products p ON p.id = td.product_id
             ORDER BY td.id ASC`
        );

        const data = transactions.map(trx => {
            const items = details
                .filter(item => Number(item.transaction_id) === Number(trx.id))
                .map(item => ({
                    menu_id: String(item.product_id),
                    nama: item.nama,
                    qty: Number(item.qty),
                    harga: Number(item.harga_satuan)
                }));

            return {
                id: trx.kode_transaksi,
                tanggal: new Date(trx.created_at).toISOString(),
                payment_method: trx.payment_method,
                items,
                total: Number(trx.total),
                bayar: Number(trx.bayar),
                kembalian: Number(trx.kembalian)
            };
        });

        res.status(200).json({
            success: true,
            data
        });

    } catch (error) {
        console.error('Get transactions error:', error);

        res.status(500).json({
            success: false,
            message: 'Gagal mengambil riwayat transaksi.'
        });
    }
};

// Menghapus seluruh histori transaksi dengan verifikasi PIN pemilik
const resetTransactions = async (req, res) => {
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

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        await connection.query('UPDATE stock_movements SET transaction_id = NULL WHERE transaction_id IS NOT NULL');
        await connection.query('DELETE FROM transaction_details');
        await connection.query('DELETE FROM transactions');
        await connection.commit();

        res.status(200).json({
            status: 'success',
            message: 'Histori transaksi berhasil direset'
        });
    } catch (error) {
        await connection.rollback();
        console.error('Reset transactions error:', error);
        res.status(500).json({
            success: false,
            message: 'Gagal mereset histori transaksi.'
        });
    } finally {
        connection.release();
    }
};

// Menghapus satu transaksi berdasarkan kode_transaksi atau id dengan verifikasi PIN pemilik
const deleteTransaction = async (req, res) => {
    const cleanPin = String(req.body?.pin || '').trim();
    const expectedPin = String(process.env.OWNER_PIN || '123456').trim();
    const targetId = String(req.params.id || '').trim();

    if (!targetId) {
        return res.status(400).json({
            success: false,
            message: 'ID transaksi tidak valid.'
        });
    }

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

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [found] = await connection.query(
            'SELECT id, kode_transaksi FROM transactions WHERE kode_transaksi = ? OR id = ? LIMIT 1 FOR UPDATE',
            [targetId, /^\d+$/.test(targetId) ? Number(targetId) : -1]
        );

        if (found.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Transaksi tidak ditemukan.'
            });
        }

        const trx = found[0];
        await connection.query('UPDATE stock_movements SET transaction_id = NULL WHERE transaction_id = ?', [trx.id]);
        await connection.query('DELETE FROM transaction_details WHERE transaction_id = ?', [trx.id]);
        await connection.query('DELETE FROM transactions WHERE id = ?', [trx.id]);
        await connection.commit();

        res.status(200).json({
            status: 'success',
            message: `Transaksi ${trx.kode_transaksi} berhasil dihapus.`,
            deleted_id: trx.kode_transaksi
        });
    } catch (error) {
        await connection.rollback();
        console.error('Delete transaction error:', error);
        res.status(500).json({
            success: false,
            message: 'Gagal menghapus transaksi.'
        });
    } finally {
        connection.release();
    }
};

module.exports = {
    createTransaction,
    getTransactions,
    resetTransactions,
    deleteTransaction
};
