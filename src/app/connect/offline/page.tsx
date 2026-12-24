import type { Metadata } from "next";

export const metadata: Metadata = { title: "No signal" };
export const dynamic = "force-static";

// Kept on the phone and shown when there is no signal, so it can't rely on any other file.
export default function Offline() {
  return (
    <main style={{ minHeight: "100svh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, textAlign: "center", background: "#081540", color: "#fff", fontFamily: "system-ui, sans-serif" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/connect-app/icon-192.png" alt="" width={88} height={88} style={{ borderRadius: 24 }} />
      <h1 style={{ fontSize: 26, fontWeight: 600, margin: "24px 0 8px" }}>You’re offline</h1>
      <p style={{ fontSize: 16, lineHeight: 1.5, opacity: 0.8, maxWidth: 300, margin: 0 }}>Check your signal or Wi-Fi, then try again. Your visits carry on as planned.</p>
      {/* A full reload on purpose: the page has no working app behind it while offline. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/connect" style={{ marginTop: 28, background: "#b5e618", color: "#081540", borderRadius: 999, padding: "15px 30px", fontWeight: 600, textDecoration: "none", fontSize: 16 }}>
        Try again
      </a>
    </main>
  );
}
