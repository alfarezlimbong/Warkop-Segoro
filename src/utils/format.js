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
  if (typeof iso === "string" && /^\d{4}-\d{2}$/.test(iso)) {
    const [year, month] = iso.split("-");
    return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString("id-ID", {
      month: "short",
      year: "numeric",
    });
  }
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}