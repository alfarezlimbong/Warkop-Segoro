
const db = require('../config/db');

const getRecommendations = async (req, res) => {
    try {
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

        res.status(200).json({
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
        });

    } catch (error) {
        console.error('Smart Stock Advisor error:', error);

        res.status(500).json({
            success: false,
            message: 'Gagal membuat rekomendasi stok.'
        });
    }
};

module.exports = {
    getRecommendations
};
