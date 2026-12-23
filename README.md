# grid-theme-reveal

Switch themes **box by box**. The new theme sweeps across the screen one grid box at a time, in a wave, a spiral, a rain of columns, or any of 10 patterns, using the browser's View Transitions API.

- **10 patterns:** `switch`, `center`, `diamond`, `diagonal`, `scanline`, `rain`, `spiral`, `checkerboard`, `clusters`, `random`
- **3 box styles:** `grow`, `corner`, `flip`, or `"surprise"` for a different combination on every switch
- **A moon that turns into a sun:** an optional animated icon for your button, which stays live above the reveal
- **No CSS to copy:** everything it needs is injected while it runs
- **Line it up with your own background grid:** box size and grid offset are options
- **Graceful everywhere:** instant with reduced motion; a colour fade where View Transitions aren't supported
- **Works with anything:** plain JS, React, Vue or Svelte. A tiny React hook and icon component are included.
- **Small:** no dependencies, about 5 kB gzipped

```bash
npm install grid-theme-reveal
```

## Quick start

```ts
import { createThemeStore } from "grid-theme-reveal";

const theme = createThemeStore({
  colors: { dark: "#0b0d10", light: "#f6f7f9" }, // optional: phone address-bar colour per theme
  reveal: { pattern: "center", style: "grow" },
});

button.addEventListener("click", () => theme.toggle(button)); // waves start at the button
```

The store sets `<html data-theme="dark|light">` and saves the choice. Style your themes with that attribute:

```css
:root { --bg: #0b0d10; --fg: #e7e9ed; }
:root[data-theme="light"] { --bg: #f6f7f9; --fg: #14171c; }
```

### No flash on load

Add this to `<head>`, with the same options as your store, so returning visitors get their theme before the first paint:

```ts
import { getThemeScript } from "grid-theme-reveal";

const script = getThemeScript({ colors: { dark: "#0b0d10", light: "#f6f7f9" } });
// <script>{script}</script>  (or dangerouslySetInnerHTML in React, or an inline script in your HTML template)
```

### React

```tsx
import { createThemeStore } from "grid-theme-reveal";
import { ThemeIcon, useTheme } from "grid-theme-reveal/react";

const store = createThemeStore({ reveal: { pattern: "spiral" } }); // once, outside components

export function ThemeButton() {
  const [theme, , toggle] = useTheme(store);
  return (
    <button
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      onClick={(event) => toggle({ origin: event.currentTarget, onTop: event.currentTarget })}
    >
      <ThemeIcon sun={theme === "light"} />
    </button>
  );
}
```

In Next.js or other server-rendered apps, use it in a client component (`"use client"`).

### The moon and sun icon

`ThemeIcon` is one shape that spins while the moon turns into a sun, and back. It takes the button's text colour, and `size` sets its width and height (default 16). Without React:

```ts
import { createThemeIcon, createThemeStore } from "grid-theme-reveal";

const theme = createThemeStore();
const icon = createThemeIcon({ sun: theme.get() === "light", size: 18 });
button.append(icon.element);

theme.subscribe((name) => icon.setSun(name === "light"));
button.addEventListener("click", () => theme.toggle({ origin: button, onTop: button }));
```

**Use `onTop` with it.** During the reveal the page is frozen until a box uncovers each part, so an animation inside your button would be hidden for most of its run. Elements passed as `onTop` switch at once and stay live above the reveal. Give them a solid background, because the old theme is still behind them at first.

### Just the effect

`revealTheme` reveals the result of any DOM change, not only themes:

```ts
import { revealTheme } from "grid-theme-reveal";

await revealTheme(() => document.documentElement.classList.toggle("dark"), {
  pattern: "rain",
  style: "flip",
});
```

## Options

| Option | Default | |
|---|---|---|
| `pattern` | `"center"` | The order the boxes appear in, or `"surprise"` |
| `style` | `"grow"` | How each box appears, or `"surprise"` |
| `origin` | screen centre | Where `switch` and `diamond` waves start: `{ x, y }` or an element |
| `tileSize` | `96` | Box size in CSS pixels |
| `duration` | `750` | Milliseconds from the first box starting to the last box finishing |
| `tileDuration` | `260` | Milliseconds for one box to finish appearing |
| `gridOffset` | `{ x: 0, y: 0 }` | Where a grid line crosses, so boxes match your background grid. Can be a function, measured at each switch. |
| `onTop` | none | An element, or several, that switch at once and stay live above the reveal, such as the theme button |
| `fallback` | `"fade"` | Without View Transitions: `"fade"` or `"instant"` |
| `fadeDuration` | `300` | Length of the fallback fade in milliseconds |

`createThemeStore` also takes `themes` (default `["dark", "light"]`; any number of names works with `toggle()`), `defaultTheme`, `storageKey` (default `"theme"`), `attribute` (`"data-theme"` or `"class"`), `colors`, and `reveal` (options above, or `false` to switch instantly).

`store.set(theme, x)` and `store.toggle(x)` take an origin (a point or an element) or reveal options for that switch only.

### Choosing a box size

`tileSize` sets the box size in CSS pixels. Small boxes (32–48) give a fine, pixel-like dissolve; large boxes (128–192) give a bold, blocky reveal. Pass it once on the store, or per switch:

```ts
const theme = createThemeStore({ reveal: { tileSize: 64 } });
theme.toggle({ tileSize: 128, origin: button }); // this switch only
```

Very small boxes on a large screen mean thousands of boxes per frame, so stay at 24 px or above.

### Lining up with a background grid

If your page has a grid background, pass its box size and where its lines cross. For a grid centred on the page:

```ts
createThemeStore({ reveal: { tileSize: 96, gridOffset: () => ({ x: window.innerWidth / 2, y: 0 }) } });
```

## Patterns

| Pattern | What happens |
|---|---|
| `switch` | A round wave from the origin (the button) |
| `center` | A round wave from the middle of the screen |
| `diamond` | A diamond-shaped wave from the origin, counted in grid steps |
| `diagonal` | A sweep from the top-left corner to the bottom-right |
| `scanline` | Row by row from the top, like a printer |
| `rain` | Each column falls top to bottom, starting at random moments |
| `spiral` | A square spiral winding out from the centre |
| `checkerboard` | Every other box first, then the gaps |
| `clusters` | Patches spreading from a few random points |
| `random` | Boxes pop in anywhere |

## How it works

`document.startViewTransition` keeps a snapshot of the old page on screen while the new theme is applied underneath. The new page is clipped to the boxes with a CSS `clip-path`, redrawn every frame as they grow, so the edges stay crisp at any zoom. When the last box is done, the transition ends and the real page takes over.

**Browser support:** the reveal needs View Transitions (Chrome and Edge 111+, Safari 18+, Firefox 144+). Elsewhere it fades or switches instantly, depending on `fallback`.

## Demo

```bash
git clone https://github.com/tayyab-ash/grid-theme-reveal && cd grid-theme-reveal
npm install
npm run demo
```

Seen live on [tayyabx.com](https://www.tayyabx.com) (use the theme button in the header).

## Licence

MIT © Muhammad Tayyab Ashraf
