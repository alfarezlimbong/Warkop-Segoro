
const db = require('../config/db');

const buildBaselinePayload = async () => {
    {
        // Mengambil penjualan setiap produk selama 30 hari terakhir
        const [products] = await db.query(`
            SELECT
                p.id,
                p.nama,
                p.harga,
                p.stok,
                p.stok_aman,
                p.satuan,
                c.nama AS kategori,
                COALESCE(s.terjual_30_hari, 0) AS terjual_30_hari
            FROM products p
            LEFT JOIN categories c
                ON c.id = p.category_id
            LEFT JOIN (
                SELECT
                    td.product_id,
                    SUM(td.qty) AS terjual_30_hari
                FROM transaction_details td
                JOIN transactions t
                    ON t.id = td.transaction_id
                WHERE t.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
                GROUP BY td.product_id
            ) s ON s.product_id = p.id
            ORDER BY p.nama ASC
        `);

        const horizonDays = 3;

        const recommendations = products.map(product => {
            const stok = Number(product.stok);
            const stokAman = Number(product.stok_aman);
            const harga = Number(product.harga);
            const terjual = Number(product.terjual_30_hari);

            // Rata-rata penjualan per hari selama 30 hari
            const rataRataHarian = terjual / 30;

            // Prediksi kebutuhan untuk 3 hari ke depan
            const predictedQty = rataRataHarian * horizonDays;

            // Stok target = prediksi kebutuhan + stok aman
            const recommendedRestock = Math.max(
                0,
                Math.ceil(predictedQty) + stokAman - stok
            );

            let riskStatus = 'AMAN';

            if (stok <= stokAman) {
                riskStatus = 'KRITIS';
            } else if (recommendedRestock > 0) {
                riskStatus = 'WASPADA';
            }

            return {
                menu_id: String(product.id),
                menu_name: product.nama,
                category: product.kategori || 'Lainnya',
                unit: product.satuan,
                unit_price: harga,
                current_stock: stok,
                safety_stock: stokAman,
                predicted_3d_qty: Number(predictedQty.toFixed(2)),
                recommended_restock: recommendedRestock,
                risk_status: riskStatus,
                calculation_basis:
                    `max(0, ceil(${predictedQty.toFixed(2)}) + ${stokAman} - ${stok}) = ${recommendedRestock}`,
                data_label: 'aktual'
            };
        });

        const menuKritis = recommendations.filter(
            item => item.risk_status === 'KRITIS'
        ).length;

        const menuWaspada = recommendations.filter(
            item => item.risk_status === 'WASPADA'
        ).length;

        const menuAman = recommendations.filter(
            item => item.risk_status === 'AMAN'
        ).length;

        const totalRestock = recommendations.reduce(
            (total, item) => total + item.recommended_restock,
            0
        );

        let narasi;

        if (menuKritis > 0 || menuWaspada > 0) {
            narasi =
                `Analisis stok menemukan ${menuKritis} menu kritis dan ` +
                `${menuWaspada} menu waspada. Terdapat ${totalRestock} unit ` +
                `rekomendasi restock untuk kebutuhan ${horizonDays} hari ke depan. ` +
                `Prioritaskan produk dengan status KRITIS.`;
        } else {
            narasi =
                'Seluruh stok produk saat ini berada dalam kondisi aman. ' +
                'Belum ada kebutuhan restock berdasarkan pola penjualan terakhir.';
        }

        return {
            status: 'success',
            is_simulasi: false,
            data_label: 'aktual',
            horizon_days: horizonDays,
            model_info: {
                name: 'Baseline Moving Average 30 Hari',
                note: 'Prediksi dihitung dari rata-rata penjualan 30 hari terakhir.'
            },
            summary: {
                total_menu: recommendations.length,
                menu_kritis: menuKritis,
                menu_waspada: menuWaspada,
                menu_aman: menuAman,
                total_unit_restock: totalRestock
            },
            narasi,
            narasi_sumber: 'analisis_transaksi_aktual',
            recommendations
        };
    }
};


// ---------------------------------------------------------------------------
// Integrasi layanan AI (ai-segoro401): prediksi 3 hari + Smart Stock Advisor
// + penjelasan GenAI. Bila layanan AI mati/lambat, dipakai baseline di atas
// sehingga kasir & laporan tidak ikut gagal.
// ---------------------------------------------------------------------------
const AI_URL = (process.env.AI_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const AI_API_KEY = process.env.AI_API_KEY || '';
const HISTORY_DAYS = 14;

const aiFetch = async (path, options = {}, timeoutMs = 60000) => {
    const response = await fetch(`${AI_URL}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(AI_API_KEY ? { 'X-API-Key': AI_API_KEY } : {}),
            ...(options.headers || {})
        },
        signal: AbortSignal.timeout(timeoutMs)
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
        const msg = body?.error?.message || `HTTP ${response.status}`;
        throw new Error(`Layanan AI: ${msg}`);
    }
    return body;
};

const pad = (n) => String(n).padStart(2, '0');
const toYmd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const buildAiPayload = async () => {
    // Hari terakhir yang lengkap = kemarin
    const asOf = new Date();
    asOf.setHours(0, 0, 0, 0);
    asOf.setDate(asOf.getDate() - 1);

    const days = [];
    for (let i = HISTORY_DAYS - 1; i >= 0; i--) {
        const d = new Date(asOf);
        d.setDate(d.getDate() - i);
        days.push(toYmd(d));
    }

    const [products] = await db.query('SELECT id, nama, stok, stok_aman FROM products ORDER BY id');
    const [sales] = await db.query(`
        SELECT td.product_id, DATE_FORMAT(t.created_at, '%Y-%m-%d') AS tgl, SUM(td.qty) AS qty
        FROM transaction_details td
        JOIN transactions t ON t.id = td.transaction_id
        WHERE t.created_at >= ? AND t.created_at < DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY td.product_id, tgl
    `, [days[0], days[days.length - 1]]);

    const qtyMap = new Map();
    for (const row of sales) {
        qtyMap.set(`${row.product_id}|${row.tgl}`, Number(row.qty));
    }

    // Petakan produk DB -> menu_id AI berdasarkan nama menu
    const catalog = await aiFetch('/api/v1/catalog', {}, 15000);
    const idByName = new Map(
        (catalog.menus || catalog.items || catalog.catalog || []).map(
            (m) => [String(m.menu_name || m.nama).trim().toLowerCase(), m.menu_id]
        )
    );

    const items = [];
    for (const p of products) {
        const menuId = idByName.get(String(p.nama).trim().toLowerCase());
        if (!menuId) continue;
        items.push({
            menu_id: menuId,
            recent_daily_qty: days.map((d) => qtyMap.get(`${p.id}|${d}`) || 0),
            current_stock: Number(p.stok),
            safety_stock: Number(p.stok_aman)
        });
    }

    if (items.length === 0) {
        throw new Error('Tidak ada produk yang cocok dengan katalog AI.');
    }

    return { as_of_date: days[days.length - 1], items };
};

const getRecommendations = async (req, res) => {
    // 1) Jalur utama: model AI
    try {
        const payload = await buildAiPayload();
        const rec = await aiFetch('/api/v1/recommend', {
            method: 'POST',
            body: JSON.stringify(payload)
        });

        let narasi = '';
        let narasiSumber = 'template';
        try {
            const insight = await aiFetch('/api/v1/insight', {
                method: 'POST',
                body: JSON.stringify({ recommendation: rec })
            }, 20000);
            if (insight?.insight_text && insight?.validation?.passed !== false) {
                narasi = insight.insight_text;
                narasiSumber = insight.mode === 'genai' ? 'ai' : 'template';
            }
        } catch (insightError) {
            console.warn('Insight AI tidak tersedia:', insightError.message);
        }

        return res.status(200).json({
            ...rec,
            is_simulasi: rec.data_label === 'simulasi',
            narasi,
            narasi_sumber: narasiSumber
        });
    } catch (aiError) {
        console.warn('Layanan AI gagal, memakai baseline:', aiError.message);
    }

    // 2) Cadangan: baseline rata-rata 30 hari
    try {
        const payload = await buildBaselinePayload();
        return res.status(200).json({
            ...payload,
            warnings: ['Layanan AI tidak tersedia, memakai perhitungan rata-rata 30 hari.']
        });
    } catch (error) {
        console.error('Smart Stock Advisor error:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal membuat rekomendasi stok.'
        });
    }
};

module.exports = {
    getRecommendations
};
