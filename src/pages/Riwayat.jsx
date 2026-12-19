import { useEffect, useMemo, useState } from "react";
import Layout from "../components/layout";
import Skeleton from "../components/Skeleton";
import StrukModal from "../components/StrukModal";
import { useToast } from "../components/toastContext";
import { USE_MOCK } from "../config";
import { getRole, MOCK_OWNER_PIN } from "../services/auth";
import { ambilPesanError } from "../services/helpers";
import {
  deleteTransaksi,
  getTransaksi,
} from "../services/transaksi";
import { formatRupiah, formatTanggal } from "../utils/format";

const BATAS_PER_HALAMAN = 10;

function formatRingkasanItem(items = []) {
  if (items.length === 0) return "Tanpa rincian menu";
  return items.map((item) => `${item.nama} ×${item.qty}`).join(", ");
}

export default function Riwayat() {
  const isPemilik = getRole() === "pemilik";
  const [transaksi, setTransaksi] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterMetode, setFilterMetode] = useState("Semua");
  const [halaman, setHalaman] = useState(1);
  const [strukAktif, setStrukAktif] = useState(null);

  // Modal Hapus Satu Transaksi dengan PIN Pemilik
  const [targetHapus, setTargetHapus] = useState(null);
  const [pinHapus, setPinHapus] = useState("");
  const [menghapus, setMenghapus] = useState(false);
  const [errorHapus, setErrorHapus] = useState("");

  const { showToast } = useToast();

  useEffect(() => {
    getTransaksi()
      .then((data) => setTransaksi(data))
      .catch((err) => setError(ambilPesanError(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    function onTransaksiReset() {
      setTransaksi([]);
      setHalaman(1);
    }
    window.addEventListener("segoro:transaksi-reset", onTransaksiReset);
    return () => {
      window.removeEventListener("segoro:transaksi-reset", onTransaksiReset);
    };
  }, []);

  const terbaruDulu = useMemo(() => {
    return [...transaksi]
      .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal))
      .filter((trx) => {
        if (filterMetode === "Semua") return true;
        return (trx.payment_method || "Tunai") === filterMetode;
      });
  }, [transaksi, filterMetode]);

  const totalHalaman = Math.max(1, Math.ceil(terbaruDulu.length / BATAS_PER_HALAMAN));
  const halamanAktif = Math.min(halaman, totalHalaman);

  const dataHalaman = useMemo(() => {
    const start = (halamanAktif - 1) * BATAS_PER_HALAMAN;
    return terbaruDulu.slice(start, start + BATAS_PER_HALAMAN);
  }, [terbaruDulu, halamanAktif]);

  function bukaModalHapusSatu(trx) {
    setTargetHapus(trx);
    setPinHapus("");
    setErrorHapus("");
  }

  async function handleHapusSatu(e) {
    e.preventDefault();
    if (!targetHapus) return;
    setErrorHapus("");
    setMenghapus(true);
    try {
      await deleteTransaksi(targetHapus.id, pinHapus);
      setTransaksi((prev) => prev.filter((item) => item.id !== targetHapus.id));
      showToast(`Transaksi ${targetHapus.id} berhasil dihapus.`, "success");
      setTargetHapus(null);
      setPinHapus("");
    } catch (err) {
      const msg = ambilPesanError(err);
      setErrorHapus(msg);
      showToast(msg, "error");
    } finally {
      setMenghapus(false);
    }
  }

  if (loading) {
    return (
      <Layout title="Orderan & Riwayat">
        <Skeleton baris={5} />
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout title="Orderan & Riwayat">
        <p className="pesan-error">{error}</p>
      </Layout>
    );
  }

  const indeksAwal = terbaruDulu.length === 0 ? 0 : (halamanAktif - 1) * BATAS_PER_HALAMAN + 1;
  const indeksAkhir = Math.min(halamanAktif * BATAS_PER_HALAMAN, terbaruDulu.length);

  return (
    <Layout
      title="Orderan & Riwayat"
      subtitle="Daftar transaksi masuk (maksimal 10 orderan per halaman) dan cetak struk"
    >
      <div className="riwayat-toolbar">
        <div className="chip-bar" style={{ marginBottom: 0 }}>
          {["Semua", "Tunai", "QRIS Dinamis"].map((m) => (
            <button
              key={m}
              type="button"
              className={`chip ${filterMetode === m ? "active" : ""}`}
              onClick={() => {
                setFilterMetode(m);
                setHalaman(1);
              }}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {terbaruDulu.length === 0 ? (
        <div className="kartu">
          <p className="catatan" style={{ margin: 0 }}>
            Belum ada transaksi untuk filter ini.
          </p>
        </div>
      ) : (
        <>
          {/* DAFTAR ORDERAN PUTIH BERSIH & KONTRAS TINGGI (PENGGANTI BLOK COKELAT) */}
          <div className="clean-order-card">
            {dataHalaman.map((trx) => {
              const metode = trx.payment_method || "Tunai";
              const isQris = metode.toLowerCase().includes("qris");
              return (
                <div key={trx.id} className="clean-order-row">
                  <div className="clean-order-main">
                    <div className="clean-order-meta">
                      <span className="clean-order-code">#{trx.id}</span>
                      <span
                        className={`clean-pay-badge ${
                          isQris ? "is-qris" : "is-cash"
                        }`}
                      >
                        {metode}
                      </span>
                      <span className="clean-order-time">
                        {formatTanggal(trx.tanggal)}
                      </span>
                    </div>
                    <p className="clean-order-items">
                      {formatRingkasanItem(trx.items)}
                    </p>
                  </div>

                  <div className="clean-order-side">
                    <div className="clean-order-total">
                      {formatRupiah(trx.total)}
                    </div>
                    <div className="clean-order-actions">
                      <button
                        type="button"
                        className="btn-link-action"
                        onClick={() => setStrukAktif(trx)}
                      >
                        Lihat Struk
                      </button>
                      {isPemilik && (
                        <button
                          type="button"
                          className="btn-link-danger"
                          onClick={() => bukaModalHapusSatu(trx)}
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* PAGINASI 10 DATA PER HALAMAN */}
          <div className="pagination-bar">
            <span className="pagination-info">
              Menampilkan <strong>{indeksAwal}–{indeksAkhir}</strong> dari{" "}
              <strong>{terbaruDulu.length}</strong> orderan
            </span>

            {totalHalaman > 1 && (
              <div className="pagination-controls">
                <button
                  type="button"
                  className="btn-ghost pagination-btn"
                  disabled={halamanAktif <= 1}
                  onClick={() => setHalaman((p) => Math.max(1, p - 1))}
                >
                  ← Sebelumnya
                </button>
                <span className="pagination-page-indicator">
                  Hal. {halamanAktif} / {totalHalaman}
                </span>
                <button
                  type="button"
                  className="btn-ghost pagination-btn"
                  disabled={halamanAktif >= totalHalaman}
                  onClick={() => setHalaman((p) => Math.min(totalHalaman, p + 1))}
                >
                  Berikutnya →
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* MODAL KONFIRMASI HAPUS SATU TRANSAKSI DENGAN PIN */}
      {isPemilik && targetHapus && (
        <div
          className="modal-backdrop"
          onClick={() => !menghapus && setTargetHapus(null)}
        >
          <form
            className="modal-card"
            onSubmit={handleHapusSatu}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginBottom: 6 }}>Hapus Transaksi</h3>
            <p className="catatan" style={{ marginTop: 0 }}>
              Anda akan menghapus transaksi <strong>{targetHapus.id}</strong> (
              {formatRupiah(targetHapus.total)} ·{" "}
              {formatTanggal(targetHapus.tanggal)}). Masukkan{" "}
              <strong>PIN Pemilik</strong> untuk melanjutkan.
            </p>

            <div className="login-field">
              <label htmlFor="pin-hapus-satu">PIN Pemilik</label>
              <input
                id="pin-hapus-satu"
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="Masukkan PIN 6 digit"
                value={pinHapus}
                onChange={(e) => {
                  setPinHapus(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setErrorHapus("");
                }}
                autoFocus
                required
                style={{
                  textAlign: "center",
                  letterSpacing: "0.25em",
                  fontWeight: 700,
                }}
              />
            </div>

            {errorHapus && <p className="pesan-error">{errorHapus}</p>}

            {USE_MOCK && (
              <div
                className="login-demo-hint"
                style={{ marginTop: 0, marginBottom: 14 }}
              >
                Mode simulasi — PIN Pemilik: <strong>{MOCK_OWNER_PIN}</strong>
              </div>
            )}

            <div className="struk-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setTargetHapus(null)}
                disabled={menghapus}
              >
                Batal
              </button>
              <button
                type="submit"
                className="btn-danger"
                disabled={menghapus || pinHapus.length === 0}
              >
                {menghapus ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL PREVIEW & CETAK STRUK */}
      <StrukModal
        trx={strukAktif}
        onClose={() => setStrukAktif(null)}
        closeLabel="Tutup"
        closeFirst={true}
      />
    </Layout>
  );
}
