import { PATTERNS, STYLES, createThemeIcon, createThemeStore, type RevealPattern, type RevealStyle } from "../src/index.js";

const patternSelect = document.querySelector<HTMLSelectElement>("#pattern")!;
const styleSelect = document.querySelector<HTMLSelectElement>("#style")!;
const sizeSelect = document.querySelector<HTMLSelectElement>("#size")!;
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

const store = createThemeStore({ colors: { dark: "#0b0d10", light: "#f6f7f9" } });

const icon = createThemeIcon({ sun: store.get() === "light", size: 18 });
iconButton.append(icon.element);

const updateIcon = () => {
  const light = store.get() === "light";
  icon.setSun(light);
  iconButton.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
};
updateIcon();
store.subscribe(updateIcon);

// Each switch uses the choices currently selected, and starts its waves at the clicked button.
for (const button of [toggle, iconButton]) {
  button.addEventListener("click", () => {
    void store.toggle({
      pattern: patternSelect.value as RevealPattern | "surprise",
      style: styleSelect.value as RevealStyle | "surprise",
      tileSize: tileSize(),
      origin: button,
      onTop: iconButton, // so the whole moon-to-sun spin is visible
    });
  });
}
