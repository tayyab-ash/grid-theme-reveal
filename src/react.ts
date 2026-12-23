import { createElement, useCallback, useId, useSyncExternalStore, type ReactElement, type SVGProps } from "react";
import { iconMarkup } from "./icon.js";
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
): [theme: T, setTheme: (theme: T, reveal?: SwitchReveal) => Promise<void>, toggle: (reveal?: SwitchReveal) => Promise<void>] {
  const theme = useSyncExternalStore(store.subscribe, store.get, store.get);
  const setTheme = useCallback((next: T, reveal?: SwitchReveal) => store.set(next, reveal), [store]);
  const toggle = useCallback((reveal?: SwitchReveal) => store.toggle(reveal), [store]);
  return [theme, setTheme, toggle];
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
