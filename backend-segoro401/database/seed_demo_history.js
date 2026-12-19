// Mengisi 14 hari terakhir dengan riwayat transaksi SIMULASI asli dari data DS
// (backend-segoro401/data/simulasi_transaksi_warkop_segoro401.csv)
// agar laporan omzet, distribusi jam sibuk, metode pembayaran, dan Smart Stock Advisor
// memakai data transaksi DS yang sesungguhnya.
// Aman dijalankan ulang: hanya transaksi berkode "DEMO-..." yang dihapus dan dibuat ulang.
// Jalankan: node database/seed_demo_history.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const db = require('../src/config/db');

const CSV = path.join(__dirname, '../data/simulasi_transaksi_warkop_segoro401.csv');
const BATCH_SIZE = 500;
const START_DATE = '2023-06-17';
const END_DATE = '2023-06-30';

function toYmd(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

(async () => {
    const [header, ...lines] = fs.readFileSync(CSV, 'utf8').trim().split(/\r?\n/);
    const cols = header.split(',');
    const iId = cols.indexOf('transaction_id');
    const iDt = cols.indexOf('datetime');
    const iDate = cols.indexOf('order_date');
    const iName = cols.indexOf('menu_name');
    const iQty = cols.indexOf('quantity');
    const iUnitPrice = cols.indexOf('unit_price');
    const iTotalPrice = cols.indexOf('total_price');
    const iPayment = cols.indexOf('payment_method');

    const [products] = await db.query('SELECT id, nama, harga FROM products');
    const byName = new Map(products.map((p) => [p.nama.toLowerCase(), p]));

    const filtered = [];
    const dateSet = new Set();
    for (const line of lines) {
        if (!line.trim()) continue;
        const r = line.split(',');
        const orderDate = r[iDate];
        if (orderDate < START_DATE || orderDate > END_DATE) continue;
        const product = byName.get(String(r[iName] || '').trim().toLowerCase());
        const qty = Number(r[iQty]);
        if (!product || !Number.isFinite(qty) || qty <= 0) continue;
        dateSet.add(orderDate);
        filtered.push({
            kode: `DEMO-DS-${r[iId]}`,
            orderDate,
            timePart: String(r[iDt] || '').slice(11, 19) || '12:00:00',
            productId: product.id,
            qty,
            unitPrice: Number(r[iUnitPrice]) || Number(product.harga),
            totalPrice: Number(r[iTotalPrice]) || qty * Number(product.harga),
            paymentMethod: String(r[iPayment] || 'Tunai').trim() || 'Tunai',
        });
    }

    const dates = [...dateSet].sort();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dateMap = new Map();
    for (let i = 0; i < dates.length; i++) {
        const day = new Date(today);
        day.setDate(day.getDate() - (dates.length - i)); // berakhir kemarin
        dateMap.set(dates[i], toYmd(day));
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        await connection.query(
            "DELETE td FROM transaction_details td JOIN transactions t ON t.id = td.transaction_id WHERE t.kode_transaksi LIKE 'DEMO-%'"
        );
        await connection.query("DELETE FROM transactions WHERE kode_transaksi LIKE 'DEMO-%'");

        for (let i = 0; i < filtered.length; i += BATCH_SIZE) {
            const batch = filtered.slice(i, i + BATCH_SIZE).map((row) => [
                row.kode,
                row.totalPrice,
                row.totalPrice,
                0,
                row.paymentMethod,
                `${dateMap.get(row.orderDate)} ${row.timePart}`,
            ]);
            await connection.query(
                'INSERT INTO transactions (kode_transaksi, total, bayar, kembalian, payment_method, created_at) VALUES ?',
                [batch]
            );
        }

        const [trxRows] = await connection.query(
            "SELECT id, kode_transaksi FROM transactions WHERE kode_transaksi LIKE 'DEMO-DS-%'"
        );
        const idByKode = new Map(trxRows.map((t) => [t.kode_transaksi, t.id]));

        const details = [];
        for (const row of filtered) {
            const trxId = idByKode.get(row.kode);
            if (!trxId) continue;
            details.push([trxId, row.productId, row.qty, row.unitPrice, row.totalPrice]);
        }

        for (let i = 0; i < details.length; i += BATCH_SIZE) {
            const batch = details.slice(i, i + BATCH_SIZE);
            await connection.query(
                'INSERT INTO transaction_details (transaction_id, product_id, qty, harga_satuan, subtotal) VALUES ?',
                [batch]
            );
        }

        await connection.commit();
        console.log(`Selesai: ${dates.length} hari (${filtered.length} transaksi, ${details.length} detail) dari data DS dimasukkan.`);
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
    process.exit(0);
})().catch((e) => {
    console.error(e);
    process.exit(1);
});
