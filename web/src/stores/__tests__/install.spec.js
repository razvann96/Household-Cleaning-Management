import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { useInstallStore } from "../install.js";

describe("install store", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("keeps the browser's install prompt and drops it once the app is installed", () => {
    const store = useInstallStore();
    const target = new EventTarget();
    store.listen(target);

    const prompt = new Event("beforeinstallprompt", { cancelable: true });
    target.dispatchEvent(prompt);
    expect(store.promptEvent).toBe(prompt);
    expect(prompt.defaultPrevented).toBe(true);
    expect(store.mode).toBe("prompt");

    target.dispatchEvent(new Event("appinstalled"));
    expect(store.promptEvent).toBeNull();
  });
});
