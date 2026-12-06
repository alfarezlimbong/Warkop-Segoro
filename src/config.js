// Saklar: true = pakai data tiruan, false = pakai backend asli
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

// Alamat backend. Ganti sesuai kesepakatan dengan Dhamar.
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";