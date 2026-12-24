// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createThemeStore, getThemeScript, revealTheme, type ThemeStore } from "../src";

const root = document.documentElement;
let device: { matches: boolean; listeners: Set<() => void> };
let stores: ThemeStore<string>[] = [];

/** Creates a store that is cleaned up after the test, so it can't react to another test's events. */
function track<T extends string>(store: ThemeStore<T>): ThemeStore<T> {
  stores.push(store as unknown as ThemeStore<string>);
  return store;
}

function setDevice(light: boolean) {
  device.matches = light;
  device.listeners.forEach((listener) => listener());
}

const otherTab = (key: string | null, newValue: string | null, storageArea: Storage = localStorage) =>
  window.dispatchEvent(new StorageEvent("storage", { key, newValue, storageArea }));

beforeEach(() => {
  localStorage.clear();
  root.removeAttribute("data-theme");
  root.className = "";
  document.head.innerHTML = '<meta name="theme-color" content="#000000">';
  device = { matches: false, listeners: new Set() };
  vi.stubGlobal("matchMedia", (query: string) =>
    query.includes("color-scheme")
      ? {
          get matches() {
            return device.matches;
          },
          addEventListener: (_: string, listener: () => void) => device.listeners.add(listener),
          removeEventListener: (_: string, listener: () => void) => device.listeners.delete(listener),
        }
      : { matches: false },
  );
});

afterEach(() => {
  stores.forEach((store) => store.destroy());
  stores = [];
  vi.unstubAllGlobals();
});

describe("system theme", () => {
  it("follows the device until a theme is chosen, without saving anything", async () => {
    device.matches = true;
    const store = track(createThemeStore({ defaultTheme: "system", reveal: false }));
    expect([store.get(), store.preference(), root.dataset.theme]).toEqual(["light", "system", "light"]);

    setDevice(false);
    expect(store.get()).toBe("dark");
    expect(localStorage.getItem("theme")).toBeNull();

    await store.toggle();
    expect([store.get(), store.preference()]).toEqual(["light", "light"]);
    setDevice(true);
    setDevice(false);
    expect(store.get()).toBe("light");
  });

  it("goes back to following the device, and remembers that", async () => {
    const store = track(createThemeStore({ reveal: false }));
    await store.set("light");
    await store.set("system");
    expect([store.get(), localStorage.getItem("theme")]).toEqual(["dark", "system"]);
    expect(track(createThemeStore({ reveal: false })).preference()).toBe("system");
  });

  it("saves a choice that matches the device", async () => {
    const store = track(createThemeStore({ defaultTheme: "system", reveal: false }));
    const listener = vi.fn();
    store.subscribe(listener);
    await store.set("dark");
    expect([store.preference(), localStorage.getItem("theme")]).toEqual(["dark", "dark"]);
    expect(listener).toHaveBeenCalledOnce();
  });

  it("uses systemThemes for other names", () => {
    device.matches = true;
    const options = {
      themes: ["night", "sun"],
      defaultTheme: "system",
      systemThemes: { dark: "night", light: "sun" },
    } as const;
    expect(track(createThemeStore(options)).get()).toBe("sun");
    root.removeAttribute("data-theme");
    new Function(getThemeScript(options))();
    expect(root.dataset.theme).toBe("sun");
  });

  it("is resolved by the <head> script, saved or by default", () => {
    device.matches = true;
    new Function(getThemeScript({ defaultTheme: "system", colors: { light: "#ffffff" } }))();
    expect(root.dataset.theme).toBe("light");
    expect(document.querySelector("meta")!.content).toBe("#ffffff");
    device.matches = false;
    localStorage.setItem("theme", "system");
    new Function(getThemeScript({ defaultTheme: "light" }))();
    expect(root.dataset.theme).toBe("dark");
  });
});

describe("starting up", () => {
  it("applies the saved theme when the <head> script is missing", () => {
    localStorage.setItem("theme", "light");
    track(createThemeStore());
    expect(root.dataset.theme).toBe("light");
  });

  it("can't be used to close the script tag", () => {
    expect(getThemeScript({ storageKey: "</script><b>" })).not.toContain("</script>");
  });
});

describe("other tabs", () => {
  it("follows their switches, and ignores other keys and sessionStorage", () => {
    const store = track(createThemeStore({ reveal: false }));
    otherTab("cart", "light");
    otherTab("theme", "light", sessionStorage);
    expect(store.get()).toBe("dark");
    otherTab("theme", "light");
    expect([store.get(), store.preference()]).toEqual(["light", "light"]);
    otherTab("theme", "nonsense");
    expect(store.get()).toBe("dark");
    otherTab("theme", "light");
    otherTab(null, null); // localStorage.clear()
    expect(store.get()).toBe("dark");
  });

  it("fades instead of running a second box reveal at the same time", async () => {
    vi.useFakeTimers();
    const start = vi.fn();
    Object.assign(document, { startViewTransition: start });
    const store = track(createThemeStore({ defaultTheme: "system" }));
    setDevice(true);
    expect(store.get()).toBe("light");
    otherTab("theme", "dark");
    expect(store.get()).toBe("dark");
    await vi.runAllTimersAsync();
    expect(start).not.toHaveBeenCalled();
    expect(root.className).toBe("");
    Reflect.deleteProperty(document, "startViewTransition");
    vi.useRealTimers();
  });

  it("stops after destroy()", () => {
    const store = track(createThemeStore({ defaultTheme: "system", reveal: false }));
    store.destroy();
    otherTab("theme", "light");
    setDevice(true);
    expect(root.dataset.theme).toBe("dark");
    expect(device.listeners.size).toBe(0);
  });
});

describe('transition: "fade"', () => {
  afterEach(() => {
    Reflect.deleteProperty(document, "startViewTransition");
    vi.useRealTimers();
  });

  it("fades even where the box reveal is supported", async () => {
    vi.useFakeTimers();
    const start = vi.fn();
    Object.assign(document, { startViewTransition: start });
    const done = revealTheme(() => {}, { transition: "fade" });
    expect(root.classList.contains("gtr-fade")).toBe(true);
    await vi.runAllTimersAsync();
    await done;
    expect(start).not.toHaveBeenCalled();
    expect(root.className).toBe("");
  });

  it("keeps fading for a second switch made during the first", async () => {
    vi.useFakeTimers();
    void revealTheme(() => {}, { transition: "fade" });
    await vi.advanceTimersByTimeAsync(200);
    void revealTheme(() => {}, { transition: "fade" });
    await vi.advanceTimersByTimeAsync(200); // The first has ended.
    expect(root.classList.contains("gtr-fade")).toBe(true);
    await vi.runAllTimersAsync();
    expect(root.className).toBe("");
    expect(document.head.querySelector("style")).toBeNull();
  });

  it("ends a box reveal that is still running", async () => {
    vi.useFakeTimers();
    let end = () => {};
    const skipTransition = vi.fn(() => end());
    Object.assign(document, {
      startViewTransition: (change: () => void) => {
        change();
        return { ready: new Promise(() => {}), finished: new Promise<void>((r) => (end = r)), skipTransition };
      },
    });
    void revealTheme(() => {});
    expect(root.classList.contains("gtr-active")).toBe(true);
    void revealTheme(() => {}, { transition: "fade" });
    expect(skipTransition).toHaveBeenCalledOnce();
    await vi.runAllTimersAsync();
    expect(root.className).toBe("");
    expect(document.head.querySelector("style")).toBeNull();
  });
});
