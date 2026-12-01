import axios from "axios";
import { API_URL } from "../config";
import { logout } from "./auth";

const api = axios.create({
  baseURL: API_URL,
});

// Dijalankan otomatis SEBELUM setiap request dikirim
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Jika token expired / tidak valid (401), bersihkan sesi dan arahkan ke login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      logout();
      if (window.location.pathname !== "/login") {
        window.location.replace("/login");
      }
    }
    return Promise.reject(error);
  }
);

export default api;