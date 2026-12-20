import type { Instrumentation } from "next";

// Emails the team when the live website hits a server error, at most once per 30 minutes
// for the same problem. Set the address in Website content › Settings › Emails (needs Resend).
const seen = new Map<string, number>();

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  try {
    const message = err instanceof Error ? err.message : String(err);
    const digest = typeof err === "object" && err !== null && "digest" in err ? String((err as { digest: unknown }).digest) : "";
    // Expected control flow (redirects, not found) isn't an error.
    if (/NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR/.test(digest + message)) return;
    const key = `${context.routePath}:${message.slice(0, 120)}`;
    const now = Date.now();
    if ((seen.get(key) ?? 0) > now - 30 * 60_000) return;
    seen.set(key, now);
    const { recordHit } = await import("./lib/db");
    const hits = await recordHit(`error:${key.slice(0, 200)}`, 30 * 60_000).catch(() => null);
    if (hits !== null && hits > 1) return;
    const { sendErrorAlert } = await import("./lib/email");
    await sendErrorAlert(message || "Unknown error", [
      ["Page", request.path],
      ["Method", request.method],
      ["Route", `${context.routePath} (${context.routeType})`],
      ["Reference", digest || "none"],
      ["Time", new Date().toLocaleString("en-GB", { timeZone: "Europe/London" })],
    ]);
  } catch (e) {
    console.error("[instrumentation] alert failed", e);
  }
};
