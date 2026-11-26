import api from "./api";
import { USE_MOCK } from "../config";
import { delay } from "./helpers";
import { mockTransaksi, mockOmzet } from "../data/mockData";

export async function getTransaksi() {
  if (USE_MOCK) {
    await delay();
    return mockTransaksi;
  }
  const response = await api.get("/transaksi");
  return response.data;
}

export async function getOmzet(periode = "harian") {
  if (USE_MOCK) {
    await delay();
    return mockOmzet;
  }
  const response = await api.get("/laporan/omzet", { params: { periode } });
  return response.data;
}