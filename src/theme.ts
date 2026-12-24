import { revealTheme, type RevealOptions } from "./reveal.js";
import type { Point } from "./types.js";

export interface ThemeStoreOptions<T extends string> {
  /** The themes to cycle through with toggle(). Default ["dark", "light"]. */
  themes?: readonly T[];
  /** Used when nothing is saved yet. "system" follows the visitor's device. Default: the first theme. */
  defaultTheme?: NoInfer<T> | "system";
  /** Which themes "system" uses. Default: the ones named "dark" and "light", or the first theme if there are none. */
  systemThemes?: { dark: NoInfer<T>; light: NoInfer<T> };
  /** localStorage key. Default "theme". */
  storageKey?: string;
  /** How the theme is applied to <html>: an attribute such as "data-theme", or "class". Default "data-theme". */
  attribute?: `data-${string}` | "class";
  /** Browser UI colour per theme (the address bar on phones), set on <meta name="theme-color">. */
  colors?: Partial<Record<NoInfer<T>, string>>;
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
  /** The themes toggle() cycles through. */
  readonly themes: readonly T[];
  /** What a server renders, before the visitor's saved theme and device are known. */
  readonly initial: { readonly theme: T; readonly preference: T | "system" };
  /** The theme currently applied. */
  get(): T;
  /** What was chosen: a theme, or "system" while following the visitor's device. */
  preference(): T | "system";
  /**
   * Switches to `theme` with the reveal, or follows the visitor's device from now on with "system". Pass where waves start (a point or an element, such as the
   * button that was clicked), or reveal options for this switch only, which override the store's.
   */
  set(theme: T | "system", reveal?: SwitchReveal): Promise<void>;
  /** Switches to the next theme in the list. Takes the same second argument as set(). */
  toggle(reveal?: SwitchReveal): Promise<void>;
  /** Calls `listener` whenever the theme or preference changes. Returns a function that stops listening. */
  subscribe(listener: (theme: T) => void): () => void;
  /** Stops following the device and other tabs. Only needed if you create stores that don't last as long as the page. */
  destroy(): void;
}

const PREFERS_LIGHT = "(prefers-color-scheme: light)";

/** The options with their defaults filled in, shared by the store and the <head> script. */
function resolveOptions<T extends string>(options: ThemeStoreOptions<T>) {
  const themes = options.themes ?? (["dark", "light"] as unknown as readonly T[]);
  const named = (name: string) => themes.find((theme) => theme === name) ?? themes[0];
  return {
    themes,
    fallback: options.defaultTheme ?? themes[0],
    system: options.systemThemes ?? { dark: named("dark"), light: named("light") },
    storageKey: options.storageKey ?? "theme",
    attribute: options.attribute ?? "data-theme",
  };
}

/**
 * Keeps track of the theme: applies it to <html>, saves it, updates the browser UI colour,
 * and runs the box reveal on every switch. Follows switches made in other tabs, and the
 * visitor's device while the preference is "system".
 */
export function createThemeStore<T extends string = "dark" | "light">(
  options: ThemeStoreOptions<T> = {},
): ThemeStore<T> {
  type Preference = T | "system";
  const { themes, fallback, system, storageKey, attribute } = resolveOptions(options);
  const listeners = new Set<(theme: T) => void>();
  const inBrowser = typeof window !== "undefined" && typeof document !== "undefined";
  const device = inBrowser ? window.matchMedia?.(PREFERS_LIGHT) : undefined;

  const isTheme = (value: string | null | undefined): value is T => (themes as readonly string[]).includes(value ?? "");
  const parse = (saved: string | null): Preference => (saved === "system" || isTheme(saved) ? saved : fallback);
  const resolve = (value: Preference): T =>
    isTheme(value) ? value : device?.matches ? system.light : system.dark;

  let preferred: Preference = fallback;
  if (inBrowser) {
    try {
      preferred = parse(localStorage.getItem(storageKey));
    } catch {
      // Storage disabled: start from the default.
    }
  }

  /** The theme marked on <html>, if there is one. */
  const applied = (): T | undefined => {
    const root = document.documentElement;
    if (attribute === "class") return themes.find((theme) => root.classList.contains(theme));
    const value = root.getAttribute(attribute);
    return isTheme(value) ? value : undefined;
  };

  const paint = (theme: T) => {
    const root = document.documentElement;
    if (attribute === "class") {
      root.classList.remove(...themes);
      root.classList.add(theme);
    } else {
      root.setAttribute(attribute, theme);
    }
    const color = options.colors?.[theme];
    if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
  };

  const get = (): T => (inBrowser ? applied() : undefined) ?? resolve(preferred);

  const commit = (value: Preference, save: boolean) => {
    preferred = value;
    const theme = resolve(value);
    paint(theme);
    if (save) {
      try {
        localStorage.setItem(storageKey, value);
      } catch {
        // Private mode or storage disabled: the theme still applies for this visit.
      }
    }
    listeners.forEach((listener) => listener(theme));
  };

  const change = async (value: Preference, save: boolean, reveal?: SwitchReveal) => {
    if (resolve(value) === get()) {
      // Nothing to reveal, but the choice may be new: "dark" on a dark device is no longer "system".
      if (value !== preferred) commit(value, save);
      return;
    }
    if (options.reveal === false) return commit(value, save);
    await revealTheme(() => commit(value, save), { ...options.reveal, ...toRevealOptions(reveal) });
  };

  // Switches the visitor didn't make here fade. Other copies of the page (a same-site iframe, another window)
  // switch at the same moment, and Chrome crashes when two of them run a view transition at once.
  const follow = (value: Preference) => change(value, false, { transition: "fade" });
  const onDeviceChange = () => {
    if (preferred === "system") void follow("system");
  };
  const onStorage = (event: StorageEvent) => {
    // A null key means the whole storage was cleared. sessionStorage sends the same event.
    if (event.key !== null && event.key !== storageKey) return;
    if (event.storageArea && event.storageArea !== window.localStorage) return;
    void follow(parse(event.newValue));
  };

  if (inBrowser) {
    // Without the <head> script nothing has been applied yet.
    if (!applied()) paint(resolve(preferred));
    device?.addEventListener?.("change", onDeviceChange);
    window.addEventListener("storage", onStorage);
  }

  return {
    themes,
    initial: { theme: isTheme(fallback) ? fallback : system.dark, preference: fallback },
    get,
    preference: () => preferred,
    set: (value, reveal) => change(value, true, reveal),
    toggle: (reveal) => change(themes[(themes.indexOf(get()) + 1) % themes.length], true, reveal),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy: () => {
      device?.removeEventListener?.("change", onDeviceChange);
      if (inBrowser) window.removeEventListener("storage", onStorage);
      listeners.clear();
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
  options: Pick<
    ThemeStoreOptions<T>,
    "themes" | "defaultTheme" | "systemThemes" | "storageKey" | "attribute" | "colors"
  > = {},
): string {
  const { themes, fallback, system, storageKey, attribute } = resolveOptions(options);
  const config = JSON.stringify({
    themes,
    fallback,
    system,
    key: storageKey,
    attribute,
    colors: options.colors ?? {},
  }).replace(/</g, "\\u003c"); // So no value can close the <script> tag.
  return `(function(c){var t;try{t=localStorage.getItem(c.key)}catch(e){}try{if(t!=="system"&&c.themes.indexOf(t)<0)t=c.fallback;if(t==="system"&&c.themes.indexOf(t)<0)t=matchMedia("${PREFERS_LIGHT}").matches?c.system.light:c.system.dark;var r=document.documentElement;if(c.attribute==="class"){r.classList.remove.apply(r.classList,c.themes);r.classList.add(t)}else r.setAttribute(c.attribute,t);var m=document.querySelector('meta[name="theme-color"]');if(m&&c.colors[t])m.setAttribute("content",c.colors[t])}catch(e){}})(${config})`;
}
