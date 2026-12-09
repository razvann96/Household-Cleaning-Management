import { defineStore } from "pinia";
import { computed, shallowRef } from "vue";

// What the install card shows: "installed", "prompt" (the browser's own dialog), "ios" (manual
// steps) or "none" (no install path in this browser).
export function installMode({
  hasPrompt,
  userAgent,
  maxTouchPoints,
  standalone,
}) {
  if (standalone) {
    return "installed";
  }
  if (hasPrompt) {
    return "prompt";
  }
  // iPadOS Safari reports a Mac user agent; only touch tells it apart.
  const ios =
    /iPhone|iPad|iPod/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  return ios ? "ios" : "none";
}

// A store, not the card's state: the event can fire before a lazy page mounts the card, it must
// outlive the card, and Onboarding and Settings both show it (VUE-2).
export const useInstallStore = defineStore("install", () => {
  const promptEvent = shallowRef(null);
  // Read once, when the store is created: these do not change during a visit.
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    navigator.standalone === true;
  const env = {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standalone,
  };
  const mode = computed(() =>
    installMode({ ...env, hasPrompt: Boolean(promptEvent.value) }),
  );
  // The card and the Settings section both hide when installed or without an install path.
  const visible = computed(
    () => mode.value === "prompt" || mode.value === "ios",
  );

  let listening = false;
  function listen(target = window) {
    if (listening) {
      return; // App mounts once in the browser; the tests mount it many times
    }
    listening = true;
    target.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault(); // keep it for our button instead of the browser's mini-bar
      promptEvent.value = event;
    });
    target.addEventListener("appinstalled", () => {
      promptEvent.value = null;
    });
  }

  async function install() {
    const event = promptEvent.value;
    promptEvent.value = null; // a prompt event can be used only once
    await event?.prompt();
  }

  return { promptEvent, mode, visible, listen, install };
});
