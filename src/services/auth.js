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

function getMockProfileStorageKey(role) {
  return `mock_profile_${role || "pemilik"}`;
}

export async function getProfile() {
  const role = getRole() || "pemilik";
  if (USE_MOCK) {
    await delay(150);
    const saved = localStorage.getItem(getMockProfileStorageKey(role));
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // fallback ke default jika JSON tidak valid
      }
    }
    return {
      id: role === "pemilik" ? 1 : 2,
      nama: role === "pemilik" ? "Pemilik Segoro 401" : "Kasir Segoro 401",
      username: role,
      role,
    };
  }
  const response = await api.get("/auth/me");
  return response.data?.data || response.data;
}

export async function updateProfile({ nama }) {
  const cleanNama = String(nama || "").trim();
  if (!cleanNama) {
    throw new Error("Nama profil tidak boleh kosong");
  }
  const role = getRole() || "pemilik";
  if (USE_MOCK) {
    await delay(250);
    const updated = {
      id: role === "pemilik" ? 1 : 2,
      nama: cleanNama,
      username: role,
      role,
    };
    localStorage.setItem(getMockProfileStorageKey(role), JSON.stringify(updated));
    return updated;
  }
  const response = await api.put("/auth/me", { nama: cleanNama });
  return response.data?.data || response.data;
}
