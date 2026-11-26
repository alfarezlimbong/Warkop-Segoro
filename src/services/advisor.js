export async function getRekomendasi() {
  if (USE_MOCK) {
    await delay(1500);
    // Untuk menguji tampilan error: di Console browser ketik
    // localStorage.setItem("advisor_gagal", "1")
    if (localStorage.getItem("advisor_gagal") === "1") {
      throw new Error("Layanan AI sedang tidak tersedia");
    }
    return mockAdvisor;
  }
  const response = await api.post("/advisor/rekomendasi");
  return response.data;
}