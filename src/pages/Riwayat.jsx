import { useEffect, useState } from "react";
import Layout from "../components/layout";
import Skeleton from "../components/Skeleton";
import { useToast } from "../components/toastContext";
import { USE_MOCK } from "../config";
import { MOCK_OWNER_PIN } from "../services/auth";
import { deleteTransaksi, getTransaksi, resetTransaksi } from "../services/transaksi";
import { ambilPesanError } from "../services/helpers";
import { formatRupiah, formatTanggal } from "../utils/format";

export default function Riwayat() {
  const [transaksi, setTransaksi] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterMetode, setFilterMetode] = useState("Semua");
  const [strukAktif, setStrukAktif] = useState(null);

  // Modal Reset Histori dengan PIN Pemilik
  const [resetModalBuka, setResetModalBuka] = useState(false);
  const [pinReset, setPinReset] = useState("");
  const [mereset, setMereset] = useState(false);
  const [errorReset, setErrorReset] = useState("");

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

  async function handleResetHistori(e) {
    e.preventDefault();
    setErrorReset("");
    setMereset(true);
    try {
      await resetTransaksi(pinReset);
      setTransaksi([]);
      setResetModalBuka(false);
      setPinReset("");
      showToast("Seluruh histori transaksi berhasil direset.", "success");
    } catch (err) {
      const msg = ambilPesanError(err);
      setErrorReset(msg);
      showToast(msg, "error");
    } finally {
      setMereset(false);
    }
  }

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

  const terbaruDulu = [...transaksi]
    .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal))
    .filter((trx) => {
      if (filterMetode === "Semua") return true;
      return (trx.payment_method || "Tunai") === filterMetode;
    });

  return (
    <Layout
      title="Orderan & Riwayat"
      subtitle="Daftar transaksi tersimpan, cetak ulang struk, dan reset histori"
    >
      <div className="riwayat-toolbar">
        <div className="chip-bar" style={{ marginBottom: 0 }}>
          {["Semua", "Tunai", "QRIS Dinamis"].map((m) => (
            <button
              key={m}
              type="button"
              className={`chip ${filterMetode === m ? "active" : ""}`}
              onClick={() => setFilterMetode(m)}
            >
              {m}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn-danger-outline"
          onClick={() => {
            setPinReset("");
            setErrorReset("");
            setResetModalBuka(true);
          }}
          disabled={transaksi.length === 0}
        >
          Reset Histori (PIN)
        </button>
      </div>

      {terbaruDulu.length === 0 ? (
        <div className="kartu">
          <p className="catatan" style={{ margin: 0 }}>Belum ada transaksi untuk filter ini.</p>
        </div>
      ) : (
        <div className="order-stack">
          {terbaruDulu.map((trx) => (
            <div key={trx.id} className="order-row">
              <ul className="order-row-items">
                {trx.items.map((item, idx) => (
                  <li key={`${trx.id}-${item.menu_id || idx}`}>
                    {item.nama} × {item.qty}
                  </li>
                ))}
              </ul>
              <div className="order-row-meta">
                <div className="order-row-code">
                  {trx.id} · {trx.payment_method || "Tunai"}
                </div>
                <div className="order-row-time">{formatTanggal(trx.tanggal)}</div>
                <div className="order-row-total">{formatRupiah(trx.total)}</div>
                <div className="order-row-actions">
                  <button
                    type="button"
                    className="btn-struk-mini"
                    onClick={() => setStrukAktif(trx)}
                  >
                    Lihat Struk
                  </button>
                  <button
                    type="button"
                    className="btn-danger-mini"
                    onClick={() => bukaModalHapusSatu(trx)}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL KONFIRMASI RESET HISTORI DENGAN PIN */}
      {resetModalBuka && (
        <div className="modal-backdrop" onClick={() => !mereset && setResetModalBuka(false)}>
          <form
            className="modal-card"
            onSubmit={handleResetHistori}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginBottom: 6 }}>Reset Histori Transaksi</h3>
            <p className="catatan" style={{ marginTop: 0 }}>
              Tindakan ini akan menghapus seluruh daftar riwayat transaksi. Masukkan{" "}
              <strong>PIN Pemilik</strong> untuk melanjutkan.
            </p>

            <div className="login-field">
              <label htmlFor="pin-reset-histori">PIN Pemilik</label>
              <input
                id="pin-reset-histori"
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="Masukkan PIN 6 digit"
                value={pinReset}
                onChange={(e) => {
                  setPinReset(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setErrorReset("");
                }}
                autoFocus
                required
                style={{ textAlign: "center", letterSpacing: "0.25em", fontWeight: 700 }}
              />
            </div>

            {errorReset && <p className="pesan-error">{errorReset}</p>}

            {USE_MOCK && (
              <div className="login-demo-hint" style={{ marginTop: 0, marginBottom: 14 }}>
                Mode simulasi — PIN Pemilik: <strong>{MOCK_OWNER_PIN}</strong>
              </div>
            )}

            <div className="struk-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setResetModalBuka(false)}
                disabled={mereset}
              >
                Batal
              </button>
              <button
                type="submit"
                className="btn-danger"
                disabled={mereset || pinReset.length === 0}
              >
                {mereset ? "Mereset..." : "Ya, Reset Histori"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS SATU TRANSAKSI DENGAN PIN */}
      {targetHapus && (
        <div className="modal-backdrop" onClick={() => !menghapus && setTargetHapus(null)}>
          <form
            className="modal-card"
            onSubmit={handleHapusSatu}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginBottom: 6 }}>Hapus Transaksi</h3>
            <p className="catatan" style={{ marginTop: 0 }}>
              Anda akan menghapus transaksi <strong>{targetHapus.id}</strong> (
              {formatRupiah(targetHapus.total)} · {formatTanggal(targetHapus.tanggal)}). Masukkan{" "}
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
                style={{ textAlign: "center", letterSpacing: "0.25em", fontWeight: 700 }}
              />
            </div>

            {errorHapus && <p className="pesan-error">{errorHapus}</p>}

            {USE_MOCK && (
              <div className="login-demo-hint" style={{ marginTop: 0, marginBottom: 14 }}>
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

      {/* MODAL PREVIEW STRUK */}
      {strukAktif && (
        <div className="modal-backdrop" onClick={() => setStrukAktif(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="struk-header">
              <h3>Warung Kopi Segoro 401</h3>
              <p className="catatan" style={{ margin: 0 }}>
                {strukAktif.id} · {formatTanggal(strukAktif.tanggal)}
              </p>
            </div>

            <ul className="struk-items">
              {strukAktif.items.map((item, idx) => (
                <li key={`${strukAktif.id}-${idx}`} className="struk-row">
                  <span>
                    {item.qty}× {item.nama}
                  </span>
                  <span>{formatRupiah(item.qty * item.harga)}</span>
                </li>
              ))}
            </ul>

            <div className="struk-totals">
              <div className="struk-row">
                <span>Metode</span>
                <strong>{strukAktif.payment_method || "Tunai"}</strong>
              </div>
              <div className="struk-row">
                <span>Total</span>
                <strong>{formatRupiah(strukAktif.total)}</strong>
              </div>
              <div className="struk-row">
                <span>Bayar</span>
                <span>{formatRupiah(strukAktif.bayar)}</span>
              </div>
              <div className="struk-row">
                <span>Kembalian</span>
                <span>{formatRupiah(strukAktif.kembalian)}</span>
              </div>
            </div>

            <div className="struk-actions">
              <button type="button" className="btn-ghost" onClick={() => setStrukAktif(null)}>
                Tutup
              </button>
              <button type="button" onClick={() => window.print()}>
                Cetak Struk
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
