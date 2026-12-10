// Classic script loaded by the generated worker (workbox.importScripts in vite.config.js):
// not bundled and not unit-tested; checked by `npm run build` and by hand on `vite preview`.
// Worker globals are reached through `self`, so the browser globals of eslint.config.js suffice.

// The payload is the API's digest message: { title, body, url, tag } (R9).
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    // Not JSON: show the defaults.
  }
  const options = {
    body: data.body,
    tag: data.tag,
    icon: "/pwa-192x192.png",
    data: { url: data.url },
  };
  event.waitUntil(
    self.registration.showNotification(
      data.title ?? "Household Cleaning",
      options,
    ),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openTarget(event.notification.data?.url ?? "/today"));
});

// Only a same-origin URL is opened (SEC-9): a missing, foreign or malformed one gives /today.
function targetUrl(path) {
  const fallback = new URL("/today", self.location.origin).href;
  try {
    const target = new URL(path, self.location.origin);
    return target.origin === self.location.origin ? target.href : fallback;
  } catch {
    return fallback;
  }
}

// R10: an open window is focused and moved to the target, else a new one opens there.
async function openTarget(path) {
  const url = targetUrl(path);
  const windows = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  const open = windows.find((client) => client.url === url) ?? windows[0];
  if (!open) {
    await self.clients.openWindow(url);
    return;
  }
  await open.focus();
  if (open.url !== url) {
    // navigate rejects for a window this worker does not control (first visit, no clientsClaim):
    // that window stays focused on its page, and no second window opens.
    await open.navigate(url).catch(() => {});
  }
}
