import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

/* ─── Global Error Reporter ──────────────────────────────────────────────── */

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, '') + '/api';

function reportError(data: {
  message: string;
  source?: string;
  stack?: string;
  level?: string;
  context?: Record<string, unknown>;
}) {
  try {
    fetch(`${API_BASE}/errors/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'frontend', level: 'error', ...data }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

window.onerror = (msg, url, line, col, err) => {
  reportError({
    message: String(msg),
    stack: err?.stack,
    context: { url, line, col },
  });
  return false;
};

window.onunhandledrejection = (e: PromiseRejectionEvent) => {
  const reason = e.reason;
  reportError({
    message: reason?.message ?? String(reason),
    stack: reason?.stack,
    level: 'warning',
    source: 'frontend:promise',
  });
};

/* ─── Render ─────────────────────────────────────────────────────────────── */

createRoot(document.getElementById("root")!).render(<App />);
