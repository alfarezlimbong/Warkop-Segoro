import api from "./api";
import { USE_MOCK } from "../config";
import { delay } from "./helpers";

// PIN default khusus mode simulasi (logika asli nantinya ditangani backend)
export const MOCK_OWNER_PIN = "123456";

export async function login(username, password) {
  if (USE_MOCK) {
    await delay(300);
    // Hanya untuk development: password tidak diperiksa.
    if (username === "kasir") return { token: "token-palsu-kasir", role: "kasir" };
    if (username === "pemilik") return { token: "token-palsu-pemilik", role: "pemilik" };
    throw new Error("Username atau password salah");
  }
  const response = await api.post("/auth/login", { username, password });
  return response.data; // diharapkan: { token, role }
}

export async function loginPemilikPin(pin) {
  const cleanPin = String(pin || "").trim();
  if (!cleanPin) {
    throw new Error("Masukkan PIN pemilik terlebih dahulu");
  }
  if (USE_MOCK) {
    await delay(300);
    if (cleanPin === MOCK_OWNER_PIN) {
      return { token: "token-palsu-pemilik", role: "pemilik" };
    }
    throw new Error("PIN pemilik salah");
  }
  const response = await api.post("/auth/login-pin", { pin: cleanPin });
  return response.data; // diharapkan: { token, role: "pemilik" }
}

export function saveSession({ token, role }) {
  localStorage.setItem("token", token);
  localStorage.setItem("role", role);
}

export function getToken() {
  return localStorage.getItem("token");
}

export function getRole() {
  return localStorage.getItem("role");
}

export function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("role");
}
