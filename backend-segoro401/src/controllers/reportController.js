const fs = require('fs');
const path = require('path');
const db = require('../config/db');

let dsRefCache = undefined;

const getDsReference = () => {
    if (dsRefCache !== undefined) return dsRefCache;
    try {
        const jsonPath = path.join(
            __dirname,
            '../../data/ringkasan_insight_visualisasi_warkop_segoro401.json'
        );
        dsRefCache = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    } catch (err) {
        console.warn('Referensi analitik DS tidak ditemukan:', err.message);
        dsRefCache = null;
    }
    return dsRefCache;
};

// Profil distribusi jam sibuk simulasi DS (06.00-20.59, puncak jam 10.00; dari simulasi_transaksi_warkop_segoro401.csv)
const JAM_SIBUK_REFERENSI_DS = [
    { jam: '06:00', jumlah_transaksi: 2536, total_omzet: 25590000 },
    { jam: '07:00', jumlah_transaksi: 5237, total_omzet: 52846000 },
    { jam: '08:00', jumlah_transaksi: 5205, total_omzet: 51887000 },
    { jam: '09:00', jumlah_transaksi: 5357, total_omzet: 53349000 },
    { jam: '10:00', jumlah_transaksi: 5616, total_omzet: 56054000 },
    { jam: '11:00', jumlah_transaksi: 2531, total_omzet: 24827000 },
    { jam: '12:00', jumlah_transaksi: 2614, total_omzet: 25483000 },
    { jam: '13:00', jumlah_transaksi: 2403, total_omzet: 22405000 },
    { jam: '14:00', jumlah_transaksi: 2686, total_omzet: 26786000 },
    { jam: '15:00', jumlah_transaksi: 2827, total_omzet: 27803000 },
    { jam: '16:00', jumlah_transaksi: 2557, total_omzet: 24158000 },
    { jam: '17:00', jumlah_transaksi: 2344, total_omzet: 22439000 },
    { jam: '18:00', jumlah_transaksi: 1320, total_omzet: 12558000 },
    { jam: '19:00', jumlah_transaksi: 103, total_omzet: 957000 },
    { jam: '20:00', jumlah_transaksi: 75, total_omzet: 657000 }
];

const cekAdaTransaksiSimulasi = async () => {
    try {
        const [rows] = await db.query(
            "SELECT COUNT(*) AS cnt FROM transactions WHERE kode_transaksi LIKE 'DEMO-%'"
        );
        return Number(rows[0]?.cnt || 0) > 0;
    } catch {
        return false;
    }
};

const tambahHariYmd = (ymd, deltaHari) => {
    const [y, m, d] = String(ymd).split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + deltaHari));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
};

// Mengambil laporan omzet berdasarkan periode dan opsional filter menu_id
const getOmzetReport = async (req, res) => {
    try {
        const periode = req.query.periode || 'harian';
        const rawMenuId = req.query.menu_id;

        let menuId = null;
        if (rawMenuId !== undefined && rawMenuId !== '') {
            const parsed = Number(rawMenuId);
            if (!Number.isInteger(parsed) || parsed <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Parameter menu_id harus berupa bilangan bulat positif.'
                });
            }
            menuId = parsed;
        }

        let query;
        const params = [];

        if (menuId) {
            if (periode === 'harian') {
                query = `
                    SELECT
                        DATE_FORMAT(t.created_at, '%Y-%m-%d') AS tanggal,
                        SUM(td.subtotal) AS omzet
                    FROM transaction_details td
                    JOIN transactions t ON t.id = td.transaction_id
                    WHERE td.product_id = ?
                      AND t.created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
                    GROUP BY tanggal
                    ORDER BY tanggal ASC
                `;
                params.push(menuId);
            } else if (periode === 'mingguan') {
                query = `
                    SELECT
                        DATE_FORMAT(
                            DATE_SUB(
                                DATE(t.created_at),
                                INTERVAL WEEKDAY(t.created_at) DAY
                            ),
                            '%Y-%m-%d'
                        ) AS tanggal,
                        SUM(td.subtotal) AS omzet
                    FROM transaction_details td
                    JOIN transactions t ON t.id = td.transaction_id
                    WHERE td.product_id = ?
                      AND t.created_at >= DATE_SUB(CURDATE(), INTERVAL 7 WEEK)
                    GROUP BY tanggal
                    ORDER BY tanggal ASC
                `;
                params.push(menuId);
            } else if (periode === 'bulanan') {
                query = `
                    SELECT
                        DATE_FORMAT(t.created_at, '%Y-%m') AS tanggal,
                        SUM(td.subtotal) AS omzet
                    FROM transaction_details td
                    JOIN transactions t ON t.id = td.transaction_id
                    WHERE td.product_id = ?
                      AND t.created_at >= DATE_SUB(
                          DATE_FORMAT(CURDATE(), '%Y-%m-01'),
                          INTERVAL 5 MONTH
                      )
                    GROUP BY tanggal
                    ORDER BY tanggal ASC
                `;
                params.push(menuId);
            } else {
                return res.status(400).json({
                    success: false,
                    message: 'Periode harus harian, mingguan, atau bulanan.'
                });
            }
        } else if (periode === 'harian') {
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

        const [hasil] = await db.query(query, params);
        const isSimulasi = await cekAdaTransaksiSimulasi();

        const data = hasil.map(item => ({
            tanggal: item.tanggal,
            omzet: Number(item.omzet),
            tipe: 'historis'
        }));

        // Tambahkan estimasi prediksi 3 hari ke depan untuk periode harian
        if (periode === 'harian' && data.length > 0) {
            const totalHistoris = data.reduce((acc, item) => acc + item.omzet, 0);
            const rataHarian = Math.round(totalHistoris / data.length / 1000) * 1000 || Math.round(totalHistoris / data.length);
            const lastTanggal = data[data.length - 1].tanggal;
            for (let step = 1; step <= 3; step++) {
                data.push({
                    tanggal: tambahHariYmd(lastTanggal, step),
                    omzet: rataHarian,
                    tipe: 'prediksi'
                });
            }
        }

        res.status(200).json({
            is_simulasi: isSimulasi,
            periode,
            menu_id: menuId,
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

// Mengambil ringkasan analitik bisnis (kategori, jam sibuk, weekday vs weekend, stabilitas CV)
const getAnalitikReport = async (req, res) => {
    try {
        const dsRef = getDsReference();
        const isSimulasi = await cekAdaTransaksiSimulasi();

        // 1. Kontribusi omzet per kategori
        const [katRows] = await db.query(`
            SELECT
                c.nama AS category,
                COALESCE(SUM(td.subtotal), 0) AS total_omzet,
                COALESCE(SUM(td.qty), 0) AS total_qty
            FROM categories c
            LEFT JOIN products p ON p.category_id = c.id
            LEFT JOIN transaction_details td ON td.product_id = p.id
            GROUP BY c.id, c.nama
            ORDER BY total_omzet DESC
        `);

        const totalSemuaKategori = katRows.reduce((s, r) => s + Number(r.total_omzet), 0);
        let kategoriTeratas;
        let kategoriSumber = 'database';

        if (totalSemuaKategori > 0) {
            kategoriTeratas = katRows.map((r) => {
                const omzet = Number(r.total_omzet);
                return {
                    category: r.category,
                    total_omzet: omzet,
                    persen_omzet: Number(((omzet / totalSemuaKategori) * 100).toFixed(1)),
                    total_qty: Number(r.total_qty)
                };
            });
        } else {
            kategoriTeratas = dsRef?.kategori_teratas || [];
            kategoriSumber = 'referensi_ds';
        }

        // 2. Distribusi jam sibuk (jika DB kosong / hanya 1 jam dari seeder DEMO, fallback ke referensi DS)
        const [jamRows] = await db.query(`
            SELECT
                HOUR(created_at) AS jam_angka,
                COUNT(*) AS jumlah_transaksi,
                COALESCE(SUM(total), 0) AS total_omzet
            FROM transactions
            GROUP BY jam_angka
            ORDER BY jam_angka ASC
        `);

        let jamSibukDistribusi;
        let jamSibukSumber = 'database';

        if (jamRows.length > 1) {
            jamSibukDistribusi = jamRows.map((r) => ({
                jam: `${String(r.jam_angka).padStart(2, '0')}:00`,
                jumlah_transaksi: Number(r.jumlah_transaksi),
                total_omzet: Number(r.total_omzet)
            }));
        } else {
            jamSibukDistribusi = JAM_SIBUK_REFERENSI_DS;
            jamSibukSumber = 'referensi_ds';
        }

        const jamPuncakItem = jamSibukDistribusi.reduce(
            (best, curr) => (curr.jumlah_transaksi > best.jumlah_transaksi ? curr : best),
            jamSibukDistribusi[0] || { jam: dsRef?.pola_waktu?.jam_sibuk_simulasi || '10:00', jumlah_transaksi: 0 }
        );

        // 3. Perbandingan Weekday vs Weekend
        const [dayTypeRows] = await db.query(`
            SELECT
                CASE WHEN DAYOFWEEK(tgl) IN (1, 7) THEN 'weekend' ELSE 'weekday' END AS tipe_hari,
                AVG(omzet_harian) AS rata_omzet
            FROM (
                SELECT DATE(created_at) AS tgl, SUM(total) AS omzet_harian
                FROM transactions
                GROUP BY DATE(created_at)
            ) harian
            GROUP BY tipe_hari
        `);

        const dayMap = new Map(dayTypeRows.map((r) => [r.tipe_hari, Number(r.rata_omzet)]));
        const weekdayAvg = dayMap.get('weekday');
        const weekendAvg = dayMap.get('weekend');

        let rasioWeekendVsWeekday = dsRef?.pola_waktu?.rasio_weekend_vs_weekday ?? 0.98;
        let weekendSumber = 'referensi_ds';
        if (weekdayAvg > 0 && weekendAvg > 0) {
            rasioWeekendVsWeekday = Number((weekendAvg / weekdayAvg).toFixed(2));
            weekendSumber = 'database';
        }

        res.status(200).json({
            status: 'success',
            is_simulasi: isSimulasi || kategoriSumber === 'referensi_ds' || jamSibukSumber === 'referensi_ds',
            kategori_sumber: kategoriSumber,
            jam_sibuk_sumber: jamSibukSumber,
            weekend_sumber: weekendSumber,
            kategori_teratas: kategoriTeratas,
            jam_sibuk_distribusi: jamSibukDistribusi,
            pola_waktu: {
                rasio_weekend_vs_weekday: rasioWeekendVsWeekday,
                jam_sibuk_simulasi: jamPuncakItem.jam,
                catatan_keterbatasan_jam:
                    dsRef?.pola_waktu?.catatan_keterbatasan_jam ||
                    'Data simulasi cabang terpilih merekam pukul 06:00-20:59, belum mencerminkan jam ramai malam hari riil Warkop Segoro 401.'
            },
            stabilitas_permintaan: dsRef?.stabilitas_permintaan || null,
            kpi_referensi_ds: dsRef?.kpi_utama || null,
            top_5_menu_omzet: dsRef?.top_5_menu_omzet || []
        });
    } catch (error) {
        console.error('Get analitik report error:', error);
        res.status(500).json({
            success: false,
            message: 'Gagal mengambil ringkasan analitik bisnis.'
        });
    }
};

module.exports = {
    getOmzetReport,
    getAnalitikReport
};
