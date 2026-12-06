
const db = require('../config/db');

// Mengambil laporan omzet berdasarkan periode
const getOmzetReport = async (req, res) => {
    try {
        const periode = req.query.periode || 'harian';

        let query;
        if (periode === 'harian') {
            query = `
                SELECT
                    DATE_FORMAT(created_at, '%Y-%m-%d') AS tanggal,
                    SUM(total) AS omzet
                FROM transactions
                WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
                GROUP BY tanggal
                ORDER BY tanggal ASC
            `;
        } else if (periode === 'mingguan') {
            query = `
                SELECT
                    DATE_FORMAT(
                        DATE_SUB(
                            DATE(created_at),
                            INTERVAL WEEKDAY(created_at) DAY
                        ),
                        '%Y-%m-%d'
                    ) AS tanggal,
                    SUM(total) AS omzet
                FROM transactions
                WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 WEEK)
                GROUP BY tanggal
                ORDER BY tanggal ASC
            `;
        } else if (periode === 'bulanan') {
            query = `
                SELECT
                    DATE_FORMAT(created_at, '%Y-%m') AS tanggal,
                    SUM(total) AS omzet
                FROM transactions
                WHERE created_at >= DATE_SUB(
                    DATE_FORMAT(CURDATE(), '%Y-%m-01'),
                    INTERVAL 5 MONTH
                )
                GROUP BY tanggal
                ORDER BY tanggal ASC
            `;
        } else {
            return res.status(400).json({
                success: false,
                message: 'Periode harus harian, mingguan, atau bulanan.'
            });
        }

        const [hasil] = await db.query(query);

        const data = hasil.map(item => ({
            tanggal: item.tanggal,
            omzet: Number(item.omzet),
            tipe: 'historis'
        }));

        res.status(200).json({
            is_simulasi: false,
            data
        });

    } catch (error) {
        console.error('Get omzet report error:', error);

        res.status(500).json({
            success: false,
            message: 'Gagal mengambil laporan omzet.'
        });
    }
};

module.exports = {
    getOmzetReport
};
