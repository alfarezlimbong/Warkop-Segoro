// Penanda eksplisit bahwa data berasal dari dataset simulasi (bukan transaksi riil)
export default function SimulasiBadge({ catatan }) {
  return (
    <div className="simulasi-banner">
      <span className="badge badge-kuning">SIMULASI</span>
      <span className="simulasi-text">
        {catatan || "Data simulasi (bukan transaksi riil Warung Kopi Segoro 401)."}
      </span>
    </div>
  );
}
