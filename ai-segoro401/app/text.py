"""Teks baku (disclaimer) dan format angka Indonesia."""

from __future__ import annotations

DISCLAIMER_SIMULASI = (
    "Angka prediksi dan rekomendasi restok ini dihitung dari data simulasi "
    "(bukan transaksi riil Warung Kopi Segoro 401). Hanya digunakan untuk demonstrasi MVP "
    "dan tidak boleh dijadikan dasar belanja stok riil sebelum divalidasi pemilik UMKM."
)
DISCLAIMER_RIIL = (
    "Estimasi ini berbasis model statistik dari riwayat penjualan terbaru dan bukan jaminan. "
    "Validasi dengan kondisi lapangan (cuaca, acara, ketersediaan bahan) sebelum berbelanja stok."
)


def disclaimer_for(data_label: str) -> str:
    return DISCLAIMER_SIMULASI if data_label == "simulasi" else DISCLAIMER_RIIL


def fmt_int(x: float) -> str:
    """12345 -> '12.345' (pemisah ribuan titik, format Indonesia)."""
    return f"{int(round(x)):,}".replace(",", ".")


def fmt_num(x: float, decimals: int = 1) -> str:
    """43.8 -> '43,8'; bilangan bulat -> '44'; ribuan dengan titik."""
    if float(x).is_integer():
        return fmt_int(x)
    s = f"{x:,.{decimals}f}"
    return s.replace(",", "_").replace(".", ",").replace("_", ".")


def fmt_rupiah(x: float) -> str:
    return "Rp" + fmt_int(x)
