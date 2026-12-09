import { formatRupiah, formatTanggal } from "../utils/format";

function escapeHtml(teks) {
  return String(teks ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Mencetak hanya area struk melalui iframe terisolasi agar hasil cetak
 * berupa struk kasir ringkas, bukan satu halaman aplikasi utuh.
 */
function cetakStruk(trx) {
  if (!trx) return;

  const itemsHtml = (trx.items || [])
    .map(
      (item) => `
        <div class="row">
          <span class="item-name">${escapeHtml(item.qty)}x ${escapeHtml(item.nama)}</span>
          <span class="item-sub">${escapeHtml(formatRupiah(Number(item.qty) * Number(item.harga)))}</span>
        </div>
      `
    )
    .join("");

  const metode = trx.payment_method || "Tunai";
  const total = formatRupiah(trx.total ?? 0);
  const bayar = formatRupiah(trx.bayar ?? trx.total ?? 0);
  const kembalian = formatRupiah(trx.kembalian ?? 0);

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Struk ${escapeHtml(trx.id)}</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 4mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 6px 4px;
      font-family: "Courier New", Courier, monospace;
      font-size: 12px;
      line-height: 1.45;
      color: #000000;
      background: #ffffff;
      width: 100%;
      max-width: 300px;
    }
    .header {
      text-align: center;
      border-bottom: 1px dashed #333333;
      padding-bottom: 8px;
      margin-bottom: 8px;
    }
    .title {
      font-size: 14px;
      font-weight: 700;
      margin: 0 0 3px;
    }
    .meta {
      font-size: 11px;
      margin: 0;
    }
    .section {
      border-bottom: 1px dashed #333333;
      padding-bottom: 8px;
      margin-bottom: 8px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
      margin: 3px 0;
    }
    .item-name {
      flex: 1;
      word-break: break-word;
    }
    .item-sub {
      white-space: nowrap;
      font-weight: 600;
    }
    .bold {
      font-weight: 700;
    }
  </style>
</head>
<body>
  <div class="header">
    <p class="title">Warung Kopi Segoro 401</p>
    <p class="meta">${escapeHtml(trx.id)} &middot; ${escapeHtml(formatTanggal(trx.tanggal))}</p>
  </div>
  <div class="section">
    ${itemsHtml}
  </div>
  <div>
    <div class="row">
      <span>Metode</span>
      <span class="bold">${escapeHtml(metode)}</span>
    </div>
    <div class="row">
      <span>Total</span>
      <span class="bold">${escapeHtml(total)}</span>
    </div>
    <div class="row">
      <span>Bayar</span>
      <span>${escapeHtml(bayar)}</span>
    </div>
    <div class="row">
      <span>Kembalian</span>
      <span class="bold">${escapeHtml(kembalian)}</span>
    </div>
  </div>
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 800);
  };

  setTimeout(() => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } finally {
      cleanup();
    }
  }, 150);
}

export default function StrukModal({
  trx,
  onClose,
  closeLabel = "Tutup",
  closeFirst = true,
}) {
  if (!trx) return null;

  return (
    <div className="modal-backdrop struk-modal-backdrop" onClick={onClose}>
      <div
        className="modal-card struk-print-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="struk-header">
          <h3>Warung Kopi Segoro 401</h3>
          <p className="catatan" style={{ margin: 0 }}>
            {trx.id} · {formatTanggal(trx.tanggal)}
          </p>
        </div>

        <ul className="struk-items">
          {(trx.items || []).map((item, idx) => (
            <li key={`${trx.id}-${idx}`} className="struk-row">
              <span>
                {item.qty}× {item.nama}
              </span>
              <span>{formatRupiah(Number(item.qty) * Number(item.harga))}</span>
            </li>
          ))}
        </ul>

        <div className="struk-totals">
          <div className="struk-row">
            <span>Metode</span>
            <strong>{trx.payment_method || "Tunai"}</strong>
          </div>
          <div className="struk-row">
            <span>Total</span>
            <strong>{formatRupiah(trx.total ?? 0)}</strong>
          </div>
          <div className="struk-row">
            <span>Bayar</span>
            <span>{formatRupiah(trx.bayar ?? trx.total ?? 0)}</span>
          </div>
          <div className="struk-row">
            <span>Kembalian</span>
            <strong>{formatRupiah(trx.kembalian ?? 0)}</strong>
          </div>
        </div>

        <div className="struk-actions">
          {closeFirst ? (
            <>
              <button type="button" className="btn-ghost" onClick={onClose}>
                {closeLabel}
              </button>
              <button type="button" onClick={() => cetakStruk(trx)}>
                Cetak Struk
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => cetakStruk(trx)}
              >
                Cetak Struk
              </button>
              <button type="button" onClick={onClose}>
                {closeLabel}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
