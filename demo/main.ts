import { PATTERNS, STYLES, createThemeIcon, createThemeStore, type RevealPattern, type RevealStyle } from "../src/index.js";

const patternSelect = document.querySelector<HTMLSelectElement>("#pattern")!;
const styleSelect = document.querySelector<HTMLSelectElement>("#style")!;
const sizeSelect = document.querySelector<HTMLSelectElement>("#size")!;
const transitionSelect = document.querySelector<HTMLSelectElement>("#transition")!;
const preferenceSelect = document.querySelector<HTMLSelectElement>("#preference")!;
const toggle = document.querySelector<HTMLButtonElement>("#toggle")!;
const iconButton = document.querySelector<HTMLButtonElement>("#icon")!;

/** Box sizes to try, in CSS pixels. The background grid and the reveal always use the same one. */
const SIZES = [32, 48, 64, 96, 128, 192];
for (const size of SIZES) sizeSelect.add(new Option(`${size} px`, String(size), false, size === 96));

const tileSize = () => Number(sizeSelect.value);
sizeSelect.addEventListener("change", () => {
  document.documentElement.style.setProperty("--grid", `${tileSize()}px`);
});

for (const [select, options, initial] of [
  [patternSelect, [...PATTERNS, "surprise"], "center"],
  [styleSelect, [...STYLES, "surprise"], "grow"],
] as const) {
  for (const option of options) select.add(new Option(option, option, false, option === initial));
}

const store = createThemeStore({ defaultTheme: "system", colors: { dark: "#0b0d10", light: "#f6f7f9" } });

const icon = createThemeIcon({ sun: store.get() === "light", size: 18 });
iconButton.append(icon.element);

const update = () => {
  const light = store.get() === "light";
  icon.setSun(light);
  iconButton.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
  preferenceSelect.value = store.preference();
};
update();
store.subscribe(update);

/** The choices currently selected, with waves starting at `origin`. */
const reveal = (origin: Element) => ({
  transition: transitionSelect.value as "grid" | "fade",
  pattern: patternSelect.value as RevealPattern | "surprise",
  style: styleSelect.value as RevealStyle | "surprise",
  tileSize: tileSize(),
  origin,
  onTop: iconButton, // so the whole moon-to-sun spin is visible
});

for (const button of [toggle, iconButton]) {
  button.addEventListener("click", () => void store.toggle(reveal(button)));
}
preferenceSelect.addEventListener("change", () => {
  void store.set(preferenceSelect.value as "system" | "dark" | "light", reveal(preferenceSelect));
});
