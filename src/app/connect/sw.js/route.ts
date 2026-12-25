// The app's background helper: shows pop-ups, opens the right screen when one is tapped, and shows a
// friendly page when there is no signal. It never stores anyone's visits or messages on the phone.
export const dynamic = "force-static";

const script = `
const CACHE = "ac-connect-2";
const OFFLINE = "/connect/offline";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/connect-app/icon-192.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("ac-connect-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match(OFFLINE)));
  } else if (url.pathname.startsWith("/connect-app/")) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
  }
});
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch {}
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || "AngelCheck", {
      body: d.body || "", icon: "/connect-app/icon-192.png", badge: "/connect-app/badge-96.png",
      tag: d.tag, renotify: !!d.tag, data: { url: d.url || "/connect" }, vibrate: [80, 40, 80],
    }),
    self.navigator.setAppBadge ? self.navigator.setAppBadge().catch(() => {}) : null,
  ]));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/connect", location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (list) => {
    const app = list.find((c) => new URL(c.url).pathname.startsWith("/connect"));
    if (!app) return self.clients.openWindow(url);
    await app.focus();
    return app.navigate(url).catch(() => self.clients.openWindow(url));
  }));
});
`;

export function GET() {
  return new Response(script, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache", "Service-Worker-Allowed": "/connect" } });
}
