
const db = require('../config/db');

// Menambahkan stok produk
const addStock = async (req, res) => {
    const rawId = req.body.produk_id ?? req.body.menu_id;
    const produk_id = Number(String(rawId ?? '').trim().replace(/^MNU-0*/i, ''));
    const { jumlah } = req.body;

    // Validasi input
    if (
        !Number.isInteger(Number(produk_id)) ||
        Number(produk_id) <= 0 ||
        !Number.isInteger(Number(jumlah)) ||
        Number(jumlah) <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: 'produk_id dan jumlah harus berupa bilangan bulat positif'
        });
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        // Pastikan produk tersedia
        const [products] = await connection.query(
            'SELECT id FROM products WHERE id = ? FOR UPDATE',
            [produk_id]
        );

        if (products.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: 'Produk tidak ditemukan'
            });
        }

        // Tambahkan stok produk
        await connection.query(
            'UPDATE products SET stok = stok + ? WHERE id = ?',
            [jumlah, produk_id]
        );

        // Catat perubahan stok
        await connection.query(
         `INSERT INTO stock_movements
         (product_id, user_id, tipe, jumlah, keterangan)
         VALUES (?, ?, 'masuk', ?, ?)`,
        [produk_id, req.user.id, jumlah, 'Penambahan stok']
            );

        // Ambil stok terbaru
        const [updatedProducts] = await connection.query(
            'SELECT id, nama, stok FROM products WHERE id = ?',
            [produk_id]
        );

        await connection.commit();

        res.status(200).json({
            success: true,
            message: 'Stok produk berhasil ditambahkan',
            data: updatedProducts[0]
        });

    } catch (error) {
        await connection.rollback();

        console.error('Gagal menambahkan stok:', error.message);

        res.status(500).json({
            success: false,
            message: 'Gagal menambahkan stok produk'
        });

    } finally {
        connection.release();
    }
};

module.exports = {
    addStock
};
