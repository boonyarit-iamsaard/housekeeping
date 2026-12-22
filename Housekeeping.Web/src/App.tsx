import { useEffect, useState } from "react";
import "./App.css";

interface ApiStatus {
  status: string;
  databaseConnected: boolean;
  timestamp: string;
}

function App() {
  const [status, setStatus] = useState<ApiStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.json() as Promise<ApiStatus>;
      })
      .then(setStatus)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Failed to reach API");
      });
  }, []);

  return (
    <main
      style={{
        maxWidth: 640,
        margin: "4rem auto",
        padding: "0 1.5rem",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <h1>Housekeeping</h1>
      <p>Aspire starter with React, .NET API, and PostgreSQL.</p>

      <section
        style={{
          marginTop: "2rem",
          padding: "1rem 1.25rem",
          border: "1px solid #ddd",
          borderRadius: 8,
        }}
      >
        <h2>System Status</h2>
        {error && <p style={{ color: "#b91c1c" }}>API error: {error}</p>}
        {!error && !status && <p>Checking API and database…</p>}
        {status && (
          <ul>
            <li>
              API: <strong>{status.status}</strong>
            </li>
            <li>
              PostgreSQL: <strong>{status.databaseConnected ? "connected" : "disconnected"}</strong>
            </li>
            <li>
              Timestamp: <code>{status.timestamp}</code>
            </li>
          </ul>
        )}
      </section>
    </main>
  );
}

export default App;
