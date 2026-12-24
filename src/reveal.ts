import { gridTiles } from "./grid.js";
import { PATTERNS, orderTiles, type RevealPattern } from "./patterns.js";
import { STYLES, boxShape, type RevealStyle } from "./styles.js";
import type { Point } from "./types.js";

export interface RevealOptions {
  /** "grid" reveals the change box by box; "fade" cross-fades every colour instead. Default "grid". */
  transition?: "grid" | "fade";
  /** The order boxes appear in. "surprise" picks a different pattern each time. Default "center". */
  pattern?: RevealPattern | "surprise";
  /** How each box appears. "surprise" picks a different style each time. Default "grow". */
  style?: RevealStyle | "surprise";
  /** Where waves start ("switch" and "diamond" patterns): a point in viewport pixels, or an element. Default: the screen's centre. */
  origin?: Point | Element;
  /** Size of a box in CSS pixels. Default 96. */
  tileSize?: number;
  /** Milliseconds from the first box starting to the last box finishing. Default 750. */
  duration?: number;
  /** Milliseconds for one box to finish appearing. Default 260. */
  tileDuration?: number;
  /**
   * Where a grid line crosses, in viewport pixels, to line the boxes up with a background grid.
   * Pass a function to measure it at the moment of the switch (for example, a parallax grid). Default { x: 0, y: 0 }.
   */
  gridOffset?: Point | (() => Point);
  /**
   * Elements that change at once and stay live above the reveal, usually the theme button. Anything else is
   * frozen until a box uncovers it, so an icon's own animation would be missed. Give them a solid background.
   */
  onTop?: Element | readonly (Element | null)[] | null;
  /** Without View Transitions support: "fade" cross-fades colours, "instant" just switches. Default "fade". */
  fallback?: "fade" | "instant";
  /** Length of the colour fade in milliseconds, for `transition: "fade"` and the fallback. Default 300. */
  fadeDuration?: number;
}

const ACTIVE_CLASS = "gtr-active";
const FADE_CLASS = "gtr-fade";
const TOP_ATTRIBUTE = "data-gtr-top";

/** Picks from `options`, avoiding the previous pick so "surprise" always looks different. */
const lastPick = new Map<string, string>();
function pick<T extends string>(key: string, options: readonly T[]): T {
  const choices = options.filter((option) => option !== lastPick.get(key));
  const choice = choices[Math.floor(Math.random() * choices.length)];
  lastPick.set(key, choice);
  return choice;
}

export function resolvePattern(pattern: RevealPattern | "surprise"): RevealPattern {
  return pattern === "surprise" ? pick("pattern", PATTERNS) : pattern;
}

export function resolveStyle(style: RevealStyle | "surprise"): RevealStyle {
  return style === "surprise" ? pick("style", STYLES) : style;
}

/** True when the browser can run the box reveal (View Transitions). */
export function supportsReveal(): boolean {
  return typeof document !== "undefined" && "startViewTransition" in document;
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function resolveOrigin(origin: RevealOptions["origin"]): Point {
  if (!origin) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  if ("getBoundingClientRect" in origin) {
    const box = origin.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }
  return origin;
}

/** Elements currently above a reveal, with the inline view-transition-name each had before. */
const raised = new Map<HTMLElement, string>();

function lowerAll() {
  for (const [element, name] of raised) {
    element.style.setProperty("view-transition-name", name);
    element.removeAttribute(TOP_ATTRIBUTE);
  }
  raised.clear();
}

/** Gives each element its own view-transition layer. Returns the layer names. */
function raise(onTop: RevealOptions["onTop"]): string[] {
  lowerAll(); // An earlier switch may still be running.
  const elements = new Set(onTop ? ("length" in onTop ? onTop : [onTop as Element]) : []);
  const names: string[] = [];
  for (const element of elements) {
    if (!element || !("style" in element)) continue;
    const target = element as HTMLElement;
    const name = `gtr-top-${names.length}`;
    raised.set(target, target.style.getPropertyValue("view-transition-name"));
    target.style.setProperty("view-transition-name", name);
    target.setAttribute(TOP_ATTRIBUTE, "");
    names.push(name);
  }
  return names;
}

let runId = 0;
let running: ViewTransition | null = null;

/** Cleans up after run `id`, unless a newer switch has taken over: that one cleans up for both. */
function finish(id: number) {
  if (id !== runId) return;
  document.documentElement.classList.remove(ACTIVE_CLASS, FADE_CLASS);
  running = null;
  lowerAll();
}

async function fadeChange(change: () => void | Promise<void>, duration: number, onTop: RevealOptions["onTop"]) {
  const id = ++runId;
  running?.skipTransition(); // A box reveal may still be running.
  running = null;

  const root = document.documentElement;
  const style = document.createElement("style");
  // Theme icons, and anything inside an onTop element, keep their own animations.
  style.textContent = `:root.${FADE_CLASS},:root.${FADE_CLASS} *:not([${TOP_ATTRIBUTE}] *,.gtr-icon,.gtr-icon *),:root.${FADE_CLASS} *::before,:root.${FADE_CLASS} *::after{transition:background-color ${duration}ms ease,border-color ${duration}ms ease,color ${duration}ms ease,fill ${duration}ms ease,stroke ${duration}ms ease !important}`;
  document.head.appendChild(style);
  raise(onTop);
  root.classList.add(FADE_CLASS);
  try {
    await change();
    await new Promise((resolve) => setTimeout(resolve, duration + 50));
  } finally {
    style.remove();
    finish(id);
  }
}

/**
 * Runs `change` (usually switching the theme) and reveals its result box by box.
 *
 * Uses the View Transitions API: the old page stays on screen while the new one is shown
 * clipped to a set of growing boxes, redrawn each frame. With reduced motion, or in a
 * background tab, the change happens instantly; without View Transitions it fades (or is instant, see `fallback`).
 * Resolves when the reveal has finished.
 */
export async function revealTheme(change: () => void | Promise<void>, options: RevealOptions = {}): Promise<void> {
  const {
    transition: kind = "grid",
    pattern = "center",
    style = "grow",
    tileSize = 96,
    duration = 750,
    tileDuration = 260,
    gridOffset,
    fallback = "fade",
    fadeDuration = 300,
  } = options;

  if (typeof document === "undefined" || document.visibilityState === "hidden" || prefersReducedMotion()) return change();
  if (kind === "fade") return fadeChange(change, fadeDuration, options.onTop);
  if (!supportsReveal()) return fallback === "fade" ? fadeChange(change, fadeDuration, options.onTop) : change();

  const offset = typeof gridOffset === "function" ? gridOffset() : gridOffset;
  const origin = resolveOrigin(options.origin);
  const boxStyle = resolveStyle(style);
  const root = document.documentElement;
  const id = ++runId;
  const topLayers = raise(options.onTop);

  // All the CSS this needs, injected for this run only. The new page shows only inside the clip,
  // so both snapshots skip the default cross-fade, and the transition is held open for the reveal.
  const css = document.createElement("style");
  css.textContent =
    `:root.${ACTIVE_CLASS}::view-transition-old(root),:root.${ACTIVE_CLASS}::view-transition-new(root){mix-blend-mode:normal}` +
    `:root.${ACTIVE_CLASS}::view-transition-old(root){animation:none}` +
    `:root.${ACTIVE_CLASS}::view-transition-new(root){animation:gtr-hold ${duration + 50}ms linear}` +
    `@keyframes gtr-hold{from{opacity:1}to{opacity:1}}` +
    topLayers
      .map(
        (name) =>
          `:root.${ACTIVE_CLASS}::view-transition-old(${name}){display:none}` +
          `:root.${ACTIVE_CLASS}::view-transition-new(${name}){animation:none;mix-blend-mode:normal}`,
      )
      .join("");

  // A clip-path, not an SVG mask image: Safari loads images in the background, so a new mask each
  // frame is briefly empty and the old theme flashes through.
  const clip = document.createElement("style");
  const setClip = (shape: string) => {
    clip.textContent = `:root.${ACTIVE_CLASS}::view-transition-new(root){clip-path:${shape}}`;
  };
  setClip("inset(100%)");
  document.head.append(css, clip);
  root.classList.remove(FADE_CLASS); // A fade may still be running, and would blur the snapshots.
  root.classList.add(ACTIVE_CLASS);

  const transition = document.startViewTransition(change);
  running = transition;

  transition.ready
    .then(() => {
      const width = window.innerWidth;
      // On phones the snapshot can be taller than the viewport, as it includes the area behind the address bar.
      const snapshot = parseFloat(getComputedStyle(root, "::view-transition-new(root)").height);
      const height = Math.max(window.innerHeight, snapshot || 0);
      const tiles = orderTiles(
        resolvePattern(pattern),
        gridTiles(width, height, tileSize, offset),
        origin,
        { width, height },
        tileSize,
      );
      const start = performance.now();
      const spread = Math.max(0, duration - tileDuration);
      const frame = (now: number) => {
        if (id !== runId) return; // A newer switch took over.
        const elapsed = now - start;
        if (elapsed >= duration) return setClip("none");
        let path = "";
        for (const tile of tiles) {
          const progress = Math.min(1, Math.max(0, (elapsed - tile.order * spread) / tileDuration));
          const shape = boxShape(boxStyle, tile, progress, tileSize);
          if (!shape) continue;
          const [x, y, w, h] = shape.map((n) => n.toFixed(1));
          path += `M${x} ${y}h${w}v${h}h-${w}z`;
        }
        if (path) setClip(`path("${path}")`);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    })
    .catch(() => {
      // The browser skipped the transition (for example, the tab was hidden). The change still applies.
    });

  try {
    await transition.finished;
  } finally {
    css.remove();
    clip.remove();
    finish(id);
  }
}
