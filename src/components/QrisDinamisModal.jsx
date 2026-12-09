import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  convertQRIS,
  decodeQRISFromImageFile,
  getStoredStaticQRIS,
  hasCustomStaticQRIS,
  parseQRIS,
  resetStoredStaticQRIS,
  saveStoredStaticQRIS,
} from "../utils/qrisDinamis";
import { formatRupiah } from "../utils/format";
import { useToast } from "./toastContext";

export default function QrisDinamisModal({
  amount,
  menyimpan,
  onBack,
  onConfirmPaid,
}) {
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const { showToast } = useToast();

  const [staticQris, setStaticQris] = useState(() => getStoredStaticQRIS());
  const [isCustom, setIsCustom] = useState(() => hasCustomStaticQRIS());
  const [aturBuka, setAturBuka] = useState(false);
  const [inputManual, setInputManual] = useState("");
  const [errorAtur, setErrorAtur] = useState("");
  const [disalin, setDisalin] = useState(false);

  const dynamicQris = useMemo(
    () => convertQRIS(staticQris, { amount }),
    [staticQris, amount]
  );

  const parsed = useMemo(() => parseQRIS(dynamicQris), [dynamicQris]);

  useEffect(() => {
    if (canvasRef.current && dynamicQris) {
      QRCode.toCanvas(canvasRef.current, dynamicQris, {
        width: 236,
        margin: 2,
        color: {
          dark: "#1f241c",
          light: "#FFFFFF",
        },
        errorCorrectionLevel: "M",
      });
    }
  }, [dynamicQris]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(dynamicQris);
      setDisalin(true);
      showToast("Payload QRIS Dinamis berhasil disalin.", "info");
      setTimeout(() => setDisalin(false), 2000);
    } catch {
      showToast("Gagal menyalin payload QRIS.", "error");
    }
  }

  function handleDownload() {
    if (!canvasRef.current) return;
    const slug = (parsed.merchantName || "segoro-401")
      .replace(/\s+/g, "-")
      .toLowerCase();
    const link = document.createElement("a");
    link.download = `qris-dinamis-${slug}-${amount}.png`;
    link.href = canvasRef.current.toDataURL("image/png");
    link.click();
  }

  async function handleUploadFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorAtur("");
    try {
      const decoded = await decodeQRISFromImageFile(file);
      const saved = saveStoredStaticQRIS(decoded);
      setStaticQris(saved);
      setIsCustom(true);
      setInputManual(saved);
      setAturBuka(false);
      showToast("QRIS Statis toko berhasil diperbarui dari gambar!", "success");
    } catch (err) {
      setErrorAtur(err.message || "Gagal membaca gambar QRIS.");
    } finally {
      e.target.value = "";
    }
  }

  function handleSimpanManual() {
    setErrorAtur("");
    try {
      const saved = saveStoredStaticQRIS(inputManual);
      setStaticQris(saved);
      setIsCustom(true);
      setAturBuka(false);
      showToast("QRIS Statis toko berhasil disimpan!", "success");
    } catch (err) {
      setErrorAtur(err.message || "String QRIS tidak valid.");
    }
  }

  function handleResetDefault() {
    const def = resetStoredStaticQRIS();
    setStaticQris(def);
    setIsCustom(false);
    setInputManual("");
    setErrorAtur("");
    setAturBuka(false);
    showToast("Dikembalikan ke QRIS default Warung Kopi Segoro 401.", "info");
  }

  return (
    <div className="modal-backdrop" onClick={() => !menyimpan && onBack()}>
      <div
        className="modal-card qris-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="qris-modal-header">
          <div className="qris-badge-row">
            <span className="qris-pill">QRIS DINAMIS</span>
            <span className="qris-crc-tag">CRC16: {parsed.crc}</span>
          </div>
          <h3 className="qris-merchant-title">{parsed.merchantName}</h3>
          <p className="qris-merchant-sub">
            {parsed.merchantCity} · Nominal terkunci otomatis
          </p>
        </div>

        <div className="qris-canvas-box">
          <div className="qris-canvas-frame">
            <canvas ref={canvasRef} />
          </div>
          <div className="qris-amount-display">
            <span>Nominal Pembayaran</span>
            <strong>{formatRupiah(amount)}</strong>
          </div>
        </div>

        <div className="qris-tool-row">
          <button
            type="button"
            className="btn-ghost qris-tool-btn"
            onClick={handleDownload}
          >
            Unduh QR
          </button>
          <button
            type="button"
            className="btn-ghost qris-tool-btn"
            onClick={handleCopy}
          >
            {disalin ? "Tersalin!" : "Salin Kode"}
          </button>
          <button
            type="button"
            className="btn-ghost qris-tool-btn"
            onClick={() => {
              setErrorAtur("");
              setInputManual(isCustom ? staticQris : "");
              setAturBuka((v) => !v);
            }}
          >
            {aturBuka ? "Tutup Pengaturan" : "Atur QRIS Statis"}
          </button>
        </div>

        {aturBuka && (
          <div className="qris-config-panel">
            <p className="catatan" style={{ margin: "0 0 8px" }}>
              Unggah gambar QRIS Statis warung atau tempel payload string EMVCo untuk dikonversi otomatis menjadi QRIS Dinamis.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadFile}
              style={{ display: "none" }}
            />
            <div className="qris-config-actions" style={{ marginBottom: 8 }}>
              <button
                type="button"
                className="btn-sand"
                style={{ width: "100%", minHeight: 38, fontSize: 13 }}
                onClick={() => fileInputRef.current?.click()}
              >
                Unggah Gambar QRIS Statis
              </button>
            </div>
            <textarea
              rows={2}
              placeholder="Atau tempel string QRIS Statis (000201010211...)"
              value={inputManual}
              onChange={(e) => setInputManual(e.target.value)}
              className="qris-textarea"
            />
            {errorAtur && (
              <p className="pesan-error" style={{ padding: "8px 10px", fontSize: 12.5, marginTop: 6 }}>
                {errorAtur}
              </p>
            )}
            <div className="qris-config-actions" style={{ marginTop: 8 }}>
              {isCustom && (
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ minHeight: 36, fontSize: 12.5, padding: "6px 12px" }}
                  onClick={handleResetDefault}
                >
                  Reset Default
                </button>
              )}
              <button
                type="button"
                style={{ minHeight: 36, fontSize: 12.5, padding: "6px 12px", marginLeft: "auto" }}
                onClick={handleSimpanManual}
                disabled={!inputManual.trim()}
              >
                Simpan QRIS
              </button>
            </div>
          </div>
        )}

        <div className="struk-actions" style={{ marginTop: 12 }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={onBack}
            disabled={menyimpan}
          >
            Kembali
          </button>
          <button
            type="button"
            onClick={onConfirmPaid}
            disabled={menyimpan}
          >
            {menyimpan ? "Menyimpan..." : "Selesaikan Pembayaran"}
          </button>
        </div>
      </div>
    </div>
  );
}
