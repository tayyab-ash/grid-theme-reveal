// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createThemeIcon, createThemeStore, getThemeScript, revealTheme } from "../src";
import { ThemeIcon } from "../src/react";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.className = "";
  document.head.innerHTML = '<meta name="theme-color" content="#000000">';
});

describe("createThemeStore", () => {
  it("applies, saves and announces a theme", async () => {
    const store = createThemeStore({ colors: { light: "#ffffff" }, reveal: false });
    const seen: string[] = [];
    store.subscribe((theme) => seen.push(theme));

    expect(store.get()).toBe("dark");
    await store.set("light");

    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(localStorage.getItem("theme")).toBe("light");
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe("#ffffff");
    expect(seen).toEqual(["light"]);
  });

  it("cycles through custom themes with toggle and supports class mode", async () => {
    const store = createThemeStore({ themes: ["sun", "dusk", "night"], attribute: "class", reveal: false });
    await store.toggle();
    expect(document.documentElement.classList.contains("dusk")).toBe(true);
    await store.toggle();
    await store.toggle();
    expect(store.get()).toBe("sun");
    expect(document.documentElement.classList.contains("night")).toBe(false);
  });

  it("falls back to a colour fade where View Transitions are missing", async () => {
    vi.useFakeTimers();
    const store = createThemeStore();
    const done = store.set("light");
    expect(document.documentElement.classList.contains("gtr-fade")).toBe(true);
    await vi.runAllTimersAsync();
    await done;
    expect(document.documentElement.classList.contains("gtr-fade")).toBe(false);
    expect(store.get()).toBe("light");
    vi.useRealTimers();
  });
});

describe("revealTheme", () => {
  it("just runs the change with fallback 'instant'", async () => {
    const change = vi.fn();
    await revealTheme(change, { fallback: "instant" });
    expect(change).toHaveBeenCalledOnce();
  });
});

describe("getThemeScript", () => {
  it("applies the saved theme and colour when run", () => {
    localStorage.setItem("theme", "light");
    new Function(getThemeScript({ colors: { light: "#f6f7f9" } }))();
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe("#f6f7f9");
  });

  it("ignores unknown saved values", () => {
    localStorage.setItem("theme", "<script>");
    new Function(getThemeScript())();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });
});

describe("switch options", () => {
  it("accepts an element, a point, or reveal options as the second argument", async () => {
    const store = createThemeStore({ reveal: { fallback: "instant" } });
    await store.toggle(document.body);
    expect(store.get()).toBe("light");
    await store.toggle({ x: 10, y: 10 });
    expect(store.get()).toBe("dark");
    await store.set("light", { pattern: "spiral", style: "flip" });
    expect(store.get()).toBe("light");
  });
});

describe("onTop", () => {
  /** Stands in for the browser's View Transitions, finishing when `finish` is called. */
  function fakeTransitions() {
    const finishers: (() => void)[] = [];
    Object.assign(document, {
      startViewTransition: (change: () => void) => {
        change();
        return { ready: new Promise(() => {}), finished: new Promise<void>((resolve) => finishers.push(resolve)) };
      },
    });
    return finishers;
  }
  const layer = (element: HTMLElement) => element.style.getPropertyValue("view-transition-name");

  it("raises elements during the reveal and restores them afterwards", async () => {
    const finishers = fakeTransitions();
    const a = document.createElement("button");
    const b = document.createElement("button");
    b.style.setProperty("view-transition-name", "mine");

    const done = revealTheme(() => {}, { onTop: [a, null, b] });
    expect([layer(a), layer(b)]).toEqual(["gtr-top-0", "gtr-top-1"]);
    expect(document.head.textContent).toContain("::view-transition-old(gtr-top-1){display:none}");

    finishers[0]();
    await done;
    expect([layer(a), layer(b)]).toEqual(["", "mine"]);
    expect(a.hasAttribute("data-gtr-top")).toBe(false);
    expect(document.documentElement.classList.contains("gtr-active")).toBe(false);
    Reflect.deleteProperty(document, "startViewTransition");
  });

  it("keeps a newer switch's element raised when an older one ends", async () => {
    const finishers = fakeTransitions();
    const button = document.createElement("button");
    const first = revealTheme(() => {}, { onTop: button });
    const second = revealTheme(() => {}, { onTop: button });

    finishers[0]();
    await first;
    expect(layer(button)).toBe("gtr-top-0");
    finishers[1]();
    await second;
    expect(layer(button)).toBe("");
    Reflect.deleteProperty(document, "startViewTransition");
  });

  it("leaves animations inside the element alone during the fallback fade", async () => {
    vi.useFakeTimers();
    const button = document.createElement("button");
    const done = revealTheme(() => {}, { onTop: button });
    expect(button.hasAttribute("data-gtr-top")).toBe(true);
    expect(document.head.textContent).toContain(":not([data-gtr-top] *,");
    await vi.runAllTimersAsync();
    await done;
    expect(button.hasAttribute("data-gtr-top")).toBe(false);
    vi.useRealTimers();
  });
});

describe("theme icon", () => {
  it("switches between moon and sun, with its own mask per icon", () => {
    const icon = createThemeIcon({ sun: true, size: 20 });
    const other = createThemeIcon();
    expect(icon.element.hasAttribute("data-sun")).toBe(true);
    expect(icon.element.getAttribute("width")).toBe("20");
    icon.setSun(false);
    expect(icon.element.hasAttribute("data-sun")).toBe(false);
    expect(icon.element.querySelector("mask")!.id).not.toBe(other.element.querySelector("mask")!.id);
  });

  it("renders on the server in React", () => {
    const html = renderToString(createElement(ThemeIcon, { sun: true, className: "mine" }));
    expect(html).toContain('class="gtr-icon mine"');
    expect(html).toContain("data-sun");
    const id = /<mask id="([\w-]+)"/.exec(html)![1];
    expect(html).toContain(`url(#${id})`);
  });
});
