export function formatRupiah(angka) {
  return "Rp" + Number(angka).toLocaleString("id-ID");
}

export function formatTanggal(iso) {
  return new Date(iso).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function formatTanggalPendek(iso) {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}