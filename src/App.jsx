import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./routes/ProtectedRoute";

import Login from "./pages/Login";
import POS from "./pages/POS";
import Riwayat from "./pages/Riwayat";
import Stok from "./pages/Stok";
import Dashboard from "./pages/Dashboard";
import Omzet from "./pages/Omzet";
import StockAdvisor from "./pages/StockAdvisor";

const SEMUA = ["kasir", "pemilik"];
const PEMILIK = ["pemilik"];

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route path="/pos" element={<ProtectedRoute roles={SEMUA}><POS /></ProtectedRoute>} />
        <Route path="/riwayat" element={<ProtectedRoute roles={PEMILIK}><Riwayat /></ProtectedRoute>} />
        <Route path="/stok" element={<ProtectedRoute roles={PEMILIK}><Stok /></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute roles={PEMILIK}><Dashboard /></ProtectedRoute>} />
        <Route path="/omzet" element={<ProtectedRoute roles={PEMILIK}><Omzet /></ProtectedRoute>} />
        <Route path="/stock-advisor" element={<ProtectedRoute roles={PEMILIK}><StockAdvisor /></ProtectedRoute>} />

        {/* Alamat kosong atau tidak dikenal -> ke login */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}