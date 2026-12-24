# Changelog

## 0.2.0

### Added

- **Fade:** `transition: "fade"` cross-fades every colour instead of revealing boxes, as a setting or for one switch.
- **System theme:** `defaultTheme: "system"` follows the visitor's device, live, until they choose a theme. `set("system")` goes back to following it, `preference()` tells you what was chosen, and `systemThemes` picks the themes used if yours aren't named `dark` and `light`.
- **Tab sync:** a switch in one tab updates the site's other tabs, with a fade.
- **`<ThemeToggle>`** for React: a ready-made button with the moon and sun icon.
- **`useThemePreference`** for React, for a light / dark / system selector.
- `store.themes`, `store.initial` and `store.destroy()`.

### Changed

- The store applies the theme when it is created, if the `<head>` script hasn't already. Before, a saved theme wasn't shown until the next switch if you left the script out.
- `useTheme` starts from the default theme while hydrating, so server-rendered pages no longer get a hydration mismatch.
- In a background tab the theme switches instantly.
- The type definitions need TypeScript 5.4 or later.

### Fixed

- Switching again during a colour fade no longer cuts the second fade short.

## 0.1.0

First release.
