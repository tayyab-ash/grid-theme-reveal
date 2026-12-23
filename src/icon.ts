/** Class names are fixed, so any number of icons on a page can share the same rules. */
const CSS =
  ".gtr-icon{transition:rotate .65s cubic-bezier(.45,0,.2,1)}" +
  ".gtr-icon[data-sun]{rotate:360deg}" +
  ".gtr-icon-disc,.gtr-icon-bite,.gtr-icon-rays{transform-origin:12px 12px;transition:transform .5s cubic-bezier(.45,0,.2,1),opacity .2s ease}" +
  ".gtr-icon[data-sun] .gtr-icon-disc{transform:scale(.5)}" +
  ".gtr-icon[data-sun] .gtr-icon-bite{transform:translate(14px,-14px)}" +
  ".gtr-icon-rays{opacity:0;transform:scale(.4)}" +
  // The rays come out last, once the disc is nearly round.
  ".gtr-icon[data-sun] .gtr-icon-rays{opacity:1;transform:scale(1);transition-delay:.25s}" +
  "@media (prefers-reduced-motion:reduce){.gtr-icon,.gtr-icon *{transition:none!important}}";

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315]
  .map((angle) => `<path d="M12 1.5v2.5" transform="rotate(${angle} 12 12)"/>`)
  .join("");

/**
 * What goes inside the icon's <svg>: a disc with a second circle cutting a bite out of it (the moon).
 * With data-sun on the <svg>, the disc shrinks, the bite slides away and the rays grow, while it spins once.
 */
export function iconMarkup(maskId: string): string {
  return (
    `<style>${CSS}</style>` +
    `<mask id="${maskId}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/><circle class="gtr-icon-bite" cx="17.5" cy="6.5" r="8" fill="#000"/></mask>` +
    `<g mask="url(#${maskId})"><circle class="gtr-icon-disc" cx="12" cy="12" r="9.5"/></g>` +
    `<g class="gtr-icon-rays" stroke="currentColor" stroke-width="2" stroke-linecap="round">${RAYS}</g>`
  );
}

export interface ThemeIconOptions {
  /** Start as a sun instead of a moon. Default false. */
  sun?: boolean;
  /** Width and height in CSS pixels. Default 16. */
  size?: number;
}

export interface ThemeIcon {
  /** The <svg> to put in your button. It takes the button's text colour. */
  element: SVGSVGElement;
  /** Turns the moon into a sun (true) or back into a moon (false). */
  setSun(sun: boolean): void;
}

let iconCount = 0;

/** A moon that spins and turns into a sun, for use without React. In React, use <ThemeIcon> from "grid-theme-reveal/react". */
export function createThemeIcon({ sun = false, size = 16 }: ThemeIconOptions = {}): ThemeIcon {
  const element = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  element.setAttribute("viewBox", "0 0 24 24");
  element.setAttribute("width", String(size));
  element.setAttribute("height", String(size));
  element.setAttribute("fill", "currentColor");
  element.setAttribute("aria-hidden", "true");
  element.setAttribute("class", "gtr-icon");
  element.innerHTML = iconMarkup(`gtr-mask-${++iconCount}`);

  const setSun = (value: boolean) => {
    element.toggleAttribute("data-sun", value);
  };
  setSun(sun);
  return { element, setSun };
}
