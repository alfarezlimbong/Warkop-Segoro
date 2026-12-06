// Mengisi 14 hari terakhir dengan riwayat penjualan SIMULASI (dari data DS)
// agar Smart Stock Advisor punya data untuk demo. Aman dijalankan ulang:
// hanya transaksi berkode "DEMO-..." yang dihapus dan dibuat ulang.
// Jalankan: node database/seed_demo_history.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const db = require('../src/config/db');

const CSV = path.join(__dirname, '../../ai-segoro401/data/simulasi_agregasi_harian_ae_warkop_segoro401.csv');

(async () => {
    const [header, ...lines] = fs.readFileSync(CSV, 'utf8').trim().split(/\r?\n/);
    const cols = header.split(',');
    const iDate = cols.indexOf('date'), iName = cols.indexOf('menu_name'), iQty = cols.indexOf('daily_qty');
    const rows = lines.map((l) => l.split(',')).filter((r) => r[iDate] >= '2023-06-17' && r[iDate] <= '2023-06-30');
    const dates = [...new Set(rows.map((r) => r[iDate]))].sort();

    const [products] = await db.query('SELECT id, nama, harga FROM products');
    const byName = new Map(products.map((p) => [p.nama.toLowerCase(), p]));

    await db.query("DELETE FROM transactions WHERE kode_transaksi LIKE 'DEMO-%'");

    const today = new Date(); today.setHours(0, 0, 0, 0);
    let count = 0;
    for (let i = 0; i < dates.length; i++) {
        const day = new Date(today); day.setDate(day.getDate() - (dates.length - i)); // ... kemarin
        const ymd = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
        const items = rows.filter((r) => r[iDate] === dates[i]).map((r) => ({ p: byName.get(r[iName].toLowerCase()), qty: Number(r[iQty]) })).filter((x) => x.p && x.qty > 0);
        const total = items.reduce((s, x) => s + x.qty * Number(x.p.harga), 0);
        const [res] = await db.query(
            'INSERT INTO transactions (kode_transaksi, total, bayar, kembalian, payment_method, created_at) VALUES (?,?,?,?,?,?)',
            [`DEMO-${ymd}`, total, total, 0, 'Tunai', `${ymd} 12:00:00`]
        );
        for (const x of items) {
            await db.query('INSERT INTO transaction_details (transaction_id, product_id, qty, harga_satuan, subtotal) VALUES (?,?,?,?,?)',
                [res.insertId, x.p.id, x.qty, x.p.harga, x.qty * Number(x.p.harga)]);
        }
        count++;
    }
    console.log(`Selesai: ${count} hari riwayat demo (simulasi) dimasukkan.`);
    process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
