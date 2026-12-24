import {
  createElement,
  useCallback,
  useId,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type ReactElement,
  type SVGProps,
} from "react";
import { iconMarkup } from "./icon.js";
import type { RevealOptions } from "./reveal.js";
import type { SwitchReveal, ThemeStore } from "./theme.js";

/**
 * The store's current theme and functions to change it, re-rendering on every switch.
 *
 *   const store = createThemeStore();             // once, outside components
 *   const [theme, setTheme, toggle] = useTheme(store);
 *   <button onClick={(e) => toggle(e.currentTarget)}>…</button>
 */
export function useTheme<T extends string>(
  store: ThemeStore<T>,
): [theme: T, setTheme: (theme: T | "system", reveal?: SwitchReveal) => Promise<void>, toggle: (reveal?: SwitchReveal) => Promise<void>] {
  const theme = useSyncExternalStore(store.subscribe, store.get, () => store.initial.theme);
  const setTheme = useCallback((next: T | "system", reveal?: SwitchReveal) => store.set(next, reveal), [store]);
  const toggle = useCallback((reveal?: SwitchReveal) => store.toggle(reveal), [store]);
  return [theme, setTheme, toggle];
}

/**
 * What was chosen (a theme or "system") and a function to change it, for a light / dark / system selector.
 *
 *   const [preference, setPreference] = useThemePreference(store);
 */
export function useThemePreference<T extends string>(
  store: ThemeStore<T>,
): [preference: T | "system", setPreference: (preference: T | "system", reveal?: SwitchReveal) => Promise<void>] {
  const preference = useSyncExternalStore(store.subscribe, store.preference, () => store.initial.preference);
  const setPreference = useCallback((next: T | "system", reveal?: SwitchReveal) => store.set(next, reveal), [store]);
  return [preference, setPreference];
}

export interface ThemeIconProps extends Omit<SVGProps<SVGSVGElement>, "children" | "dangerouslySetInnerHTML" | "ref"> {
  /** Show the sun. When this changes, the icon spins and turns from one into the other. */
  sun: boolean;
  /** Width and height in CSS pixels. Default 16. */
  size?: number;
}

/**
 * A moon that spins and turns into a sun. It takes the button's text colour.
 *
 *   <ThemeIcon sun={theme === "light"} />
 */
export function ThemeIcon({ sun, size = 16, className, ...props }: ThemeIconProps): ReactElement {
  // React's ids can contain characters that aren't safe inside url(#…).
  const maskId = `gtr-mask-${useId().replace(/\W/g, "")}`;
  return createElement("svg", {
    viewBox: "0 0 24 24",
    width: size,
    height: size,
    fill: "currentColor",
    "aria-hidden": true,
    ...props,
    className: className ? `gtr-icon ${className}` : "gtr-icon",
    "data-sun": sun ? "" : undefined,
    dangerouslySetInnerHTML: { __html: iconMarkup(maskId) },
  } as SVGProps<SVGSVGElement>);
}

export interface ThemeToggleProps<T extends string> extends ButtonHTMLAttributes<HTMLButtonElement> {
  store: ThemeStore<T>;
  /** The button's name for screen readers, and its tooltip. Default: "Switch to light theme", with the next theme's name. */
  label?: string | ((next: T) => string);
  /** Which themes show the sun. Default: the one named "light". */
  isLight?: (theme: T) => boolean;
  /** Width and height of the icon in CSS pixels. Default 16. */
  iconSize?: number;
  /** Reveal options for this button only, which override the store's. */
  reveal?: RevealOptions;
}

/**
 * A button that switches to the next theme, with the moon and sun icon. Waves start at the button and it
 * stays live above the reveal. It has no styles of its own: pass className or style. Children replace the icon.
 *
 *   <ThemeToggle store={store} className="theme-button" />
 */
export function ThemeToggle<T extends string>({
  store,
  label = (next) => `Switch to ${next} theme`,
  isLight = (theme) => theme === "light",
  iconSize,
  reveal,
  onClick,
  children,
  ...props
}: ThemeToggleProps<T>): ReactElement {
  const [theme, , toggle] = useTheme(store);
  const next = store.themes[(store.themes.indexOf(theme) + 1) % store.themes.length];
  const name = typeof label === "function" ? label(next) : label;

  return createElement(
    "button",
    {
      type: "button",
      "aria-label": name,
      title: name,
      ...props,
      onClick: (event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        const button = event.currentTarget;
        void toggle({ origin: button, onTop: button, ...reveal });
      },
    },
    children ?? createElement(ThemeIcon, { sun: isLight(theme), size: iconSize }),
  );
}
