// Menunda sebentar, untuk meniru waktu tunggu server asli
export const delay = (ms = 500) =>
  new Promise((resolve) => setTimeout(resolve, ms));

export function ambilPesanError(err) {
  return err.response?.data?.message || err.message || "Terjadi kesalahan";
}