"use client";

// Last-resort page if the whole site layout fails to load. Kept plain on purpose.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en-GB">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#081540", color: "#fff", fontFamily: "Arial, Helvetica, sans-serif", textAlign: "center", padding: 24 }}>
        <div>
          <p style={{ fontSize: 22, fontWeight: 700 }}>
            Angel<span style={{ color: "#b5e618" }}>Check</span>
          </p>
          <h1 style={{ fontSize: 34, margin: "16px 0 8px" }}>Something went wrong.</h1>
          <p style={{ opacity: 0.75 }}>Please try again. If it keeps happening, email hello@angelcheck.co.uk.</p>
          <button onClick={() => retry()} style={{ marginTop: 20, height: 48, padding: "0 28px", borderRadius: 999, border: 0, background: "#b5e618", color: "#081540", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
