import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { USE_MOCK } from "../config";
import { getToken, login, loginPemilikPin, MOCK_OWNER_PIN, saveSession } from "../services/auth";
import { ambilPesanError } from "../services/helpers";
import { useToast } from "../components/toastContext";

const PIN_LENGTH = 6;
const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"];

export default function Login() {
  const [mode, setMode] = useState("pemilik"); // "pemilik" (PIN) | "kasir" (username & password)
  const [pin, setPin] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    if (getToken()) {
      navigate("/pos", { replace: true });
    }
  }, [navigate]);

  function tekanKeypad(key) {
    setError("");
    if (key === "clear") {
      setPin("");
      return;
    }
    if (key === "back") {
      setPin((prev) => prev.slice(0, -1));
      return;
    }
    if (pin.length < PIN_LENGTH) {
      setPin((prev) => prev + key);
    }
  }

  async function handleSubmitPin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const session = await loginPemilikPin(pin);
      saveSession(session);
      showToast("Selamat datang, Pemilik!", "success");
      navigate("/pos");
    } catch (err) {
      const msg = ambilPesanError(err);
      setError(msg);
      showToast(msg, "error");
      setPin("");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitKasir(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const session = await login(username.trim(), password);
      saveSession(session);
      showToast(`Selamat datang, ${session.role === "pemilik" ? "Pemilik" : "Kasir"}!`, "success");
      navigate("/pos");
    } catch (err) {
      const msg = ambilPesanError(err);
      setError(msg);
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-brand">
        <h1>Warung Segoro 401</h1>
        <p>Aplikasi Kasir Pintar &amp; Analitik UMKM</p>
      </div>

      <div className="login-card">
        <div className="login-tabs" role="tablist">
          <button
            type="button"
            className={`login-tab ${mode === "pemilik" ? "active" : ""}`}
            onClick={() => {
              setMode("pemilik");
              setError("");
            }}
          >
            Pemilik (PIN)
          </button>
          <button
            type="button"
            className={`login-tab ${mode === "kasir" ? "active" : ""}`}
            onClick={() => {
              setMode("kasir");
              setError("");
            }}
          >
            Kasir
          </button>
        </div>

        {mode === "pemilik" ? (
          <form onSubmit={handleSubmitPin}>
            <p className="catatan" style={{ textAlign: "center", margin: "0 0 12px" }}>
              Masukkan PIN Pemilik untuk membuka Kasir &amp; Analitik
            </p>

            <div className="pin-dots" aria-label={`PIN terisi ${pin.length} dari ${PIN_LENGTH} digit`}>
              {Array.from({ length: PIN_LENGTH }).map((_, i) => (
                <span key={i} className={`pin-dot ${i < pin.length ? "filled" : ""}`} />
              ))}
            </div>

            <div className="login-field">
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={PIN_LENGTH}
                placeholder="Ketik atau tekan PIN 6 digit"
                value={pin}
                onChange={(e) => {
                  const onlyDigits = e.target.value.replace(/\D/g, "").slice(0, PIN_LENGTH);
                  setPin(onlyDigits);
                  setError("");
                }}
                style={{ textAlign: "center", letterSpacing: "0.25em", fontWeight: 700 }}
              />
            </div>

            <div className="pin-keypad">
              {KEYPAD_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`pin-key ${key === "clear" || key === "back" ? "pin-key-action" : ""}`}
                  onClick={() => tekanKeypad(key)}
                  disabled={loading}
                >
                  {key === "clear" ? "Hapus" : key === "back" ? "⌫" : key}
                </button>
              ))}
            </div>

            {error && <p className="pesan-error">{error}</p>}

            <button
              type="submit"
              className="login-submit"
              disabled={loading || pin.length === 0}
            >
              {loading ? "Memeriksa PIN..." : "Masuk sebagai Pemilik"}
            </button>

            {USE_MOCK && (
              <div className="login-demo-hint">
                Mode simulasi aktif — PIN Pemilik: <strong>{MOCK_OWNER_PIN}</strong>
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={handleSubmitKasir}>
            <div className="login-field">
              <label htmlFor="login-username">Username</label>
              <input
                id="login-username"
                placeholder="Masukkan username kasir"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required={!USE_MOCK}
              />
            </div>

            {error && <p className="pesan-error">{error}</p>}

            <button type="submit" className="login-submit" disabled={loading}>
              {loading ? "Memproses..." : "Masuk sebagai Kasir"}
            </button>

            {USE_MOCK && (
              <div className="login-demo-hint">
                Mode simulasi aktif — gunakan username <strong>kasir</strong> (password bebas).
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
