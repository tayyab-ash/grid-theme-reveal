import { revealTheme, type RevealOptions } from "./reveal.js";
import type { Point } from "./types.js";

export interface ThemeStoreOptions<T extends string> {
  /** The themes to cycle through with toggle(). Default ["dark", "light"]. */
  themes?: readonly T[];
  /** Used when nothing is saved yet. Default: the first theme. */
  defaultTheme?: T;
  /** localStorage key. Default "theme". */
  storageKey?: string;
  /** How the theme is applied to <html>: an attribute such as "data-theme", or "class". Default "data-theme". */
  attribute?: `data-${string}` | "class";
  /** Browser UI colour per theme (the address bar on phones), set on <meta name="theme-color">. */
  colors?: Partial<Record<T, string>>;
  /** Reveal settings for every switch, or false to switch instantly. */
  reveal?: RevealOptions | false;
}

/** Where a switch's waves start (a point or an element), or reveal options for that switch. */
export type SwitchReveal = Point | Element | RevealOptions;

function toRevealOptions(reveal: SwitchReveal | undefined): RevealOptions {
  if (!reveal) return {};
  const isOrigin =
    (typeof Element !== "undefined" && reveal instanceof Element) ||
    ("x" in reveal && "y" in reveal && typeof reveal.x === "number");
  return isOrigin ? { origin: reveal as Point | Element } : (reveal as RevealOptions);
}

export interface ThemeStore<T extends string> {
  /** The theme currently applied. */
  get(): T;
  /**
   * Switches to `theme` with the reveal. Pass where waves start (a point or an element, such as the
   * button that was clicked), or reveal options for this switch only, which override the store's.
   */
  set(theme: T, reveal?: SwitchReveal): Promise<void>;
  /** Switches to the next theme in the list. Takes the same second argument as set(). */
  toggle(reveal?: SwitchReveal): Promise<void>;
  /** Calls `listener` after every switch. Returns a function that stops listening. */
  subscribe(listener: (theme: T) => void): () => void;
}

function readSaved<T extends string>(key: string, themes: readonly T[]): T | null {
  try {
    const saved = localStorage.getItem(key);
    return saved && (themes as readonly string[]).includes(saved) ? (saved as T) : null;
  } catch {
    return null;
  }
}

/**
 * Keeps track of the theme: applies it to <html>, saves it, updates the browser UI colour,
 * and runs the box reveal on every switch.
 */
export function createThemeStore<T extends string = "dark" | "light">(
  options: ThemeStoreOptions<T> = {},
): ThemeStore<T> {
  const themes = options.themes ?? (["dark", "light"] as unknown as readonly T[]);
  const storageKey = options.storageKey ?? "theme";
  const attribute = options.attribute ?? "data-theme";
  const listeners = new Set<(theme: T) => void>();

  const apply = (theme: T) => {
    const root = document.documentElement;
    if (attribute === "class") {
      root.classList.remove(...themes);
      root.classList.add(theme);
    } else {
      root.setAttribute(attribute, theme);
    }
    const color = options.colors?.[theme];
    if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
    try {
      localStorage.setItem(storageKey, theme);
    } catch {
      // Private mode or storage disabled: the theme still applies for this visit.
    }
    listeners.forEach((listener) => listener(theme));
  };

  const get = (): T => {
    if (typeof document === "undefined") return options.defaultTheme ?? themes[0];
    const root = document.documentElement;
    const current =
      attribute === "class" ? themes.find((theme) => root.classList.contains(theme)) : root.getAttribute(attribute);
    if (current && (themes as readonly string[]).includes(current)) return current as T;
    return readSaved(storageKey, themes) ?? options.defaultTheme ?? themes[0];
  };

  const set = async (theme: T, reveal?: SwitchReveal) => {
    if (theme === get()) return;
    if (options.reveal === false) return apply(theme);
    await revealTheme(() => apply(theme), { ...options.reveal, ...toRevealOptions(reveal) });
  };

  return {
    get,
    set,
    toggle: (reveal) => set(themes[(themes.indexOf(get()) + 1) % themes.length], reveal),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/**
 * A tiny inline script for <head> that applies the saved theme before the page paints, so a
 * returning visitor never sees a flash of the wrong theme. Use the same options as the store.
 *
 *   <script>{getThemeScript({ colors: { dark: "#0b0d10", light: "#f6f7f9" } })}</script>
 */
export function getThemeScript<T extends string = "dark" | "light">(
  options: Pick<ThemeStoreOptions<T>, "themes" | "defaultTheme" | "storageKey" | "attribute" | "colors"> = {},
): string {
  const config = JSON.stringify({
    themes: options.themes ?? ["dark", "light"],
    fallback: options.defaultTheme ?? options.themes?.[0] ?? "dark",
    key: options.storageKey ?? "theme",
    attribute: options.attribute ?? "data-theme",
    colors: options.colors ?? {},
  });
  return `(function(c){try{var t=localStorage.getItem(c.key);if(c.themes.indexOf(t)<0)t=c.fallback;var r=document.documentElement;if(c.attribute==="class"){r.classList.remove.apply(r.classList,c.themes);r.classList.add(t)}else r.setAttribute(c.attribute,t);var m=document.querySelector('meta[name="theme-color"]');if(m&&c.colors[t])m.setAttribute("content",c.colors[t])}catch(e){}})(${config})`;
}
