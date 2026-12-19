const cache = "study-assets-v1",
  files = ["/offline.html", "/icon192.png", "/night.webp"];
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(cache).then((c) => c.addAll(files))),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== "GET") return;
  if (e.request.mode === "navigate")
    e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
  else if (files.includes(u.pathname))
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
self.addEventListener("push", (e) => {
  if (!e.data) return;
  const n = e.data.json();
  e.waitUntil(
    self.registration.showNotification("StudySync", {
      body: n.text,
      tag: n.id,
      dir: "rtl",
      icon: "/icon192.png",
      data: n.link,
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow("/notifications"));
});
