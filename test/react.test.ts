// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createThemeStore, type ThemeStore } from "../src";
import { ThemeToggle, useThemePreference } from "../src/react";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let store: ThemeStore<"dark" | "light">;
let host: HTMLElement;

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  store = createThemeStore({ reveal: false });
  host = document.body.appendChild(document.createElement("div"));
});

afterEach(() => {
  store.destroy();
  host.remove();
});

describe("ThemeToggle", () => {
  it("switches the theme and updates its label and icon", async () => {
    const root = createRoot(host);
    await act(async () => root.render(createElement(ThemeToggle<"dark" | "light">, { store, className: "mine" })));
    const button = host.querySelector("button")!;
    expect([button.type, button.className, button.title]).toEqual(["button", "mine", "Switch to light theme"]);

    await act(async () => button.click());
    expect(store.get()).toBe("light");
    expect(button.getAttribute("aria-label")).toBe("Switch to dark theme");
    expect(button.querySelector("svg")!.hasAttribute("data-sun")).toBe(true);
    await act(async () => root.unmount());
  });

  it("takes a label, children and an onClick that can stop the switch", async () => {
    const root = createRoot(host);
    const onClick = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    await act(async () =>
      root.render(
        createElement(ThemeToggle<"dark" | "light">, { store, onClick, label: (next) => `Tema: ${next}` }, "Theme"),
      ),
    );
    const button = host.querySelector("button")!;
    await act(async () => button.click());
    expect(onClick).toHaveBeenCalledOnce();
    expect(store.get()).toBe("dark");
    expect([button.title, button.textContent]).toEqual(["Tema: light", "Theme"]);
    await act(async () => root.unmount());
  });

  it("hydrates without a mismatch when the visitor saved another theme", async () => {
    const element = createElement(ThemeToggle<"dark" | "light">, { store });
    host.innerHTML = renderToString(element);
    await store.set("light");
    const errors = vi.fn();
    const root = await act(async () => hydrateRoot(host, element, { onRecoverableError: errors }));
    expect(errors).not.toHaveBeenCalled();
    expect(host.querySelector("button")!.title).toBe("Switch to dark theme");
    await act(async () => root.unmount());
  });
});

describe("useThemePreference", () => {
  it("updates when only the preference changes", async () => {
    const root = createRoot(host);
    const Show = () => useThemePreference(store)[0];
    await act(async () => root.render(createElement(Show)));
    expect(host.textContent).toBe("dark");
    await act(async () => store.set("system")); // Without matchMedia this is dark too.
    expect(host.textContent).toBe("system");
    await act(async () => root.unmount());
  });
});
