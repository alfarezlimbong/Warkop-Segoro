const db = require('../config/db');

// Menambahkan stok produk
const addStock = async (req, res) => {
    const { produk_id, jumlah } = req.body;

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
            VALUES (?, NULL, 'masuk', ?, ?)`,
            [produk_id, jumlah, 'Penambahan stok']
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

// Mengambil semua produk
const getProducts = async (req, res) => {
    try {
        const [products] = await db.query(`
            SELECT
                p.id,
                p.nama,
                c.nama AS kategori,
                p.harga,
                p.stok,
                p.stok_aman,
                p.satuan
            FROM products p
            JOIN categories c ON p.category_id = c.id
            ORDER BY p.id ASC
        `);

        const formattedProducts = products.map(product => ({
            ...product,
            harga: Number(product.harga),
            stok: Number(product.stok),
            stok_aman: Number(product.stok_aman)
        }));

        res.status(200).json({
            success: true,
            data: formattedProducts
        });

    } catch (error) {
        console.error('Gagal mengambil produk:', error.message);

        res.status(500).json({
            success: false,
            message: 'Gagal mengambil data produk'
        });
    }
};

module.exports = {
    getProducts
};
