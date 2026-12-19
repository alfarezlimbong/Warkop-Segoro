const fs = require('fs');
const path = require('path');
const db = require('../config/db');

let dsMenuIdMapCache = null;

// Memuat pemetaan nama menu -> menu_id (MNU-001..MNU-030) dari master menu DS
const getDsMenuIdMap = () => {
    if (dsMenuIdMapCache) return dsMenuIdMapCache;
    const map = new Map();
    try {
        const csvPath = path.join(
            __dirname,
            '../../data/simulasi_master_menu_warkop_segoro401.csv'
        );
        const content = fs.readFileSync(csvPath, 'utf8').trim();
        const [headerLine, ...lines] = content.split(/\r?\n/);
        const cols = headerLine.split(',');
        const idxId = cols.indexOf('menu_id');
        const idxName = cols.indexOf('menu_name');
        if (idxId !== -1 && idxName !== -1) {
            for (const line of lines) {
                if (!line.trim()) continue;
                const parts = line.split(',');
                const menuId = String(parts[idxId] || '').trim();
                const menuName = String(parts[idxName] || '').trim().toLowerCase();
                if (menuId && menuName) {
                    map.set(menuName, menuId);
                }
            }
        }
    } catch (err) {
        console.warn('Pemetaan master menu DS tidak ditemukan, memakai fallback MNU-xxx:', err.message);
    }
    dsMenuIdMapCache = map;
    return map;
};

const parseProductId = (rawId) => {
    const cleaned = String(rawId ?? '').trim().replace(/^MNU-0*/i, '');
    const num = Number(cleaned);
    return Number.isInteger(num) && num > 0 ? num : null;
};

const resolveCategoryId = async (connection, categoryIdInput, kategoriNama) => {
    if (Number.isInteger(Number(categoryIdInput)) && Number(categoryIdInput) > 0) {
        const [cats] = await connection.query(
            'SELECT id FROM categories WHERE id = ? LIMIT 1',
            [Number(categoryIdInput)]
        );
        if (cats.length > 0) return cats[0].id;
    }

    const targetCatName = kategoriNama || 'Lainnya';
    const [cats] = await connection.query(
        'SELECT id FROM categories WHERE LOWER(nama) = LOWER(?) LIMIT 1',
        [targetCatName]
    );
    if (cats.length > 0) return cats[0].id;

    const [catInsert] = await connection.query(
        'INSERT INTO categories (nama) VALUES (?)',
        [targetCatName]
    );
    return catInsert.insertId;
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

// Menambahkan menu/produk baru oleh pemilik
const createProduct = async (req, res) => {
    const nama = String(req.body?.nama ?? req.body?.menu_name ?? '').trim();
    const kategoriNama = String(req.body?.kategori ?? req.body?.category ?? '').trim();
    const categoryIdInput = req.body?.category_id;
    const harga = Number(req.body?.harga ?? req.body?.unit_price);
    const stok = Number(req.body?.stok ?? req.body?.current_stock ?? 0);
    const stokAman = Number(req.body?.stok_aman ?? req.body?.safety_stock ?? 5);
    const satuan = String(req.body?.satuan ?? req.body?.unit ?? 'gelas').trim();

    if (!nama) {
        return res.status(400).json({
            success: false,
            message: 'Nama menu wajib diisi.'
        });
    }
    if (!Number.isFinite(harga) || harga < 500) {
        return res.status(400).json({
            success: false,
            message: 'Harga menu minimal Rp 500.'
        });
    }
    if (!Number.isInteger(stok) || stok < 0) {
        return res.status(400).json({
            success: false,
            message: 'Stok awal harus berupa bilangan bulat >= 0.'
        });
    }
    if (!Number.isInteger(stokAman) || stokAman < 0) {
        return res.status(400).json({
            success: false,
            message: 'Batas stok aman harus berupa bilangan bulat >= 0.'
        });
    }
    if (!satuan) {
        return res.status(400).json({
            success: false,
            message: 'Satuan menu wajib diisi.'
        });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [existing] = await connection.query(
            'SELECT id FROM products WHERE LOWER(nama) = LOWER(?) LIMIT 1',
            [nama]
        );
        if (existing.length > 0) {
            await connection.rollback();
            return res.status(409).json({
                success: false,
                message: `Menu "${nama}" sudah terdaftar.`
            });
        }

        const resolvedCategoryId = await resolveCategoryId(
            connection,
            categoryIdInput,
            kategoriNama
        );

        const [insertRes] = await connection.query(
            `INSERT INTO products (category_id, nama, harga, stok, stok_aman, satuan)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [resolvedCategoryId, nama, harga, stok, stokAman, satuan]
        );

        if (stok > 0) {
            await connection.query(
                `INSERT INTO stock_movements (product_id, user_id, tipe, jumlah, keterangan)
                 VALUES (?, ?, 'masuk', ?, ?)`,
                [insertRes.insertId, req.user?.id ?? null, stok, 'Stok awal menu baru']
            );
        }

        const [rows] = await connection.query(`
            SELECT p.id, p.nama, c.nama AS kategori, p.harga, p.stok, p.stok_aman, p.satuan
            FROM products p
            JOIN categories c ON p.category_id = c.id
            WHERE p.id = ?
        `, [insertRes.insertId]);

        await connection.commit();

        const p = rows[0];
        res.status(201).json({
            success: true,
            message: 'Menu baru berhasil ditambahkan.',
            data: {
                ...p,
                harga: Number(p.harga),
                stok: Number(p.stok),
                stok_aman: Number(p.stok_aman)
            }
        });
    } catch (error) {
        await connection.rollback();
        console.error('Gagal menambah produk:', error.message);
        res.status(500).json({
            success: false,
            message: 'Gagal menambahkan menu baru.'
        });
    } finally {
        connection.release();
    }
};

// Memperbarui data menu/produk oleh pemilik
const updateProduct = async (req, res) => {
    const productId = parseProductId(req.params.id);
    if (!productId) {
        return res.status(400).json({
            success: false,
            message: 'ID menu tidak valid.'
        });
    }

    const nama = String(req.body?.nama ?? req.body?.menu_name ?? '').trim();
    const kategoriNama = String(req.body?.kategori ?? req.body?.category ?? '').trim();
    const categoryIdInput = req.body?.category_id;
    const harga = Number(req.body?.harga ?? req.body?.unit_price);
    const stokRaw = req.body?.stok ?? req.body?.current_stock;
    const stokAman = Number(req.body?.stok_aman ?? req.body?.safety_stock ?? 5);
    const satuan = String(req.body?.satuan ?? req.body?.unit ?? 'gelas').trim();

    if (!nama) {
        return res.status(400).json({
            success: false,
            message: 'Nama menu wajib diisi.'
        });
    }
    if (!Number.isFinite(harga) || harga < 500) {
        return res.status(400).json({
            success: false,
            message: 'Harga menu minimal Rp 500.'
        });
    }
    if (stokRaw !== undefined && (!Number.isInteger(Number(stokRaw)) || Number(stokRaw) < 0)) {
        return res.status(400).json({
            success: false,
            message: 'Stok harus berupa bilangan bulat >= 0.'
        });
    }
    if (!Number.isInteger(stokAman) || stokAman < 0) {
        return res.status(400).json({
            success: false,
            message: 'Batas stok aman harus berupa bilangan bulat >= 0.'
        });
    }
    if (!satuan) {
        return res.status(400).json({
            success: false,
            message: 'Satuan menu wajib diisi.'
        });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [found] = await connection.query(
            'SELECT id, nama, stok FROM products WHERE id = ? FOR UPDATE',
            [productId]
        );
        if (found.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Menu tidak ditemukan.'
            });
        }

        const [duplicate] = await connection.query(
            'SELECT id FROM products WHERE LOWER(nama) = LOWER(?) AND id <> ? LIMIT 1',
            [nama, productId]
        );
        if (duplicate.length > 0) {
            await connection.rollback();
            return res.status(409).json({
                success: false,
                message: `Menu "${nama}" sudah terdaftar.`
            });
        }

        const resolvedCategoryId = await resolveCategoryId(
            connection,
            categoryIdInput,
            kategoriNama
        );

        const oldStok = Number(found[0].stok);
        const nextStok = stokRaw !== undefined ? Number(stokRaw) : oldStok;

        await connection.query(
            `UPDATE products
             SET category_id = ?, nama = ?, harga = ?, stok = ?, stok_aman = ?, satuan = ?
             WHERE id = ?`,
            [resolvedCategoryId, nama, harga, nextStok, stokAman, satuan, productId]
        );

        const selisihStok = nextStok - oldStok;
        if (selisihStok !== 0) {
            await connection.query(
                `INSERT INTO stock_movements (product_id, user_id, tipe, jumlah, keterangan)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                    productId,
                    req.user?.id ?? null,
                    selisihStok > 0 ? 'masuk' : 'keluar',
                    Math.abs(selisihStok),
                    'Penyesuaian stok melalui edit menu'
                ]
            );
        }

        const [rows] = await connection.query(`
            SELECT p.id, p.nama, c.nama AS kategori, p.harga, p.stok, p.stok_aman, p.satuan
            FROM products p
            JOIN categories c ON p.category_id = c.id
            WHERE p.id = ?
        `, [productId]);

        await connection.commit();

        const p = rows[0];
        res.status(200).json({
            success: true,
            message: 'Menu berhasil diperbarui.',
            data: {
                ...p,
                harga: Number(p.harga),
                stok: Number(p.stok),
                stok_aman: Number(p.stok_aman)
            }
        });
    } catch (error) {
        await connection.rollback();
        console.error('Gagal memperbarui produk:', error.message);
        res.status(500).json({
            success: false,
            message: 'Gagal memperbarui data menu.'
        });
    } finally {
        connection.release();
    }
};

// Menghapus menu/produk oleh pemilik
const deleteProduct = async (req, res) => {
    const productId = parseProductId(req.params.id);
    if (!productId) {
        return res.status(400).json({
            success: false,
            message: 'ID menu tidak valid.'
        });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [found] = await connection.query(
            'SELECT id, nama FROM products WHERE id = ? FOR UPDATE',
            [productId]
        );
        if (found.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Menu tidak ditemukan.'
            });
        }

        const menuNama = found[0].nama;

        // Bersihkan referensi foreign key sebelum menghapus produk utama
        await connection.query('DELETE FROM stock_movements WHERE product_id = ?', [productId]);
        await connection.query('DELETE FROM transaction_details WHERE product_id = ?', [productId]);
        await connection.query('DELETE FROM products WHERE id = ?', [productId]);

        await connection.commit();

        res.status(200).json({
            success: true,
            message: `Menu "${menuNama}" berhasil dihapus.`,
            deleted_id: String(productId)
        });
    } catch (error) {
        await connection.rollback();
        console.error('Gagal menghapus produk:', error.message);
        res.status(500).json({
            success: false,
            message: 'Gagal menghapus menu.'
        });
    } finally {
        connection.release();
    }
};

// Endpoint publik read-only sesuai kontrak DS (fs_live_stock_endpoint)
const getLiveMenusForDS = async (req, res) => {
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

        const dsMap = getDsMenuIdMap();
        const data = products.map((product) => {
            const key = String(product.nama || '').trim().toLowerCase();
            const fallbackId = `MNU-${String(product.id).padStart(3, '0')}`;
            return {
                menu_id: dsMap.get(key) || fallbackId,
                menu_name: product.nama,
                category: product.kategori,
                unit: product.satuan,
                unit_price: Number(product.harga),
                current_stock: Number(product.stok),
                safety_stock: Number(product.stok_aman),
                data_label: 'simulasi'
            };
        });

        res.status(200).json({
            status: 'success',
            data_label: 'simulasi',
            data
        });
    } catch (error) {
        console.error('Gagal mengambil live menus untuk DS:', error.message);
        res.status(500).json({
            status: 'error',
            message: 'Gagal mengambil data stok live menu.'
        });
    }
};

module.exports = {
    getProducts,
    createProduct,
    updateProduct,
    deleteProduct,
    getLiveMenusForDS
};
