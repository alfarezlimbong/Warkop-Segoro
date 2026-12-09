// Saklar: true = pakai data tiruan, false = pakai backend asli
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

// Alamat backend. Abaikan placeholder lama agar tidak menimpa .env.production di Vercel.
const RAW_API_URL = import.meta.env.VITE_API_URL;
export const API_URL =
  RAW_API_URL && !RAW_API_URL.includes("domain-backend-anda.com")
    ? RAW_API_URL
    : import.meta.env.PROD
      ? "https://promoting-watching-avoid-standards.trycloudflare.com/api"
      : "http://localhost:3000/api";
