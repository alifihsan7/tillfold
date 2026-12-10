import { flushSync } from "react-dom";

export interface PageTransition { ready: Promise<void>; finished: Promise<void> }
type TransitionDocument = Document & { startViewTransition?: (update: () => void) => PageTransition };

// Lets the browser morph the old layout into the new one; browsers without View Transitions just update.
export function withTransition(update: () => void): PageTransition | null {
  const doc = document as TransitionDocument;
  if (!doc.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return null;
  }
  return doc.startViewTransition(() => flushSync(update));
}

let enterReset: number | undefined;

/** slideActive for switchers that mark the chosen button with aria-pressed. */
export function slidePressed(target: HTMLElement, update: () => void) {
  slideActive(target, (el) => el.getAttribute("aria-pressed") === "true", update);
}

// Moves the active highlight (the target's ::before) from the old item to the new one, and points incoming content the same way.
export function slideActive(target: HTMLElement, isActive: (el: HTMLElement) => boolean, update: () => void) {
  const siblings = Array.from(target.parentElement?.children ?? []) as HTMLElement[];
  const active = siblings.filter(isActive);
  if (isActive(target) || active.length !== 1 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }
  const from = active[0].getBoundingClientRect();
  flushSync(update);
  if (!isActive(target)) return;
  const to = target.getBoundingClientRect();
  const dx = from.left - to.left;
  const dy = from.top - to.top;
  target.style.setProperty("--from-x", `${dx}px`);
  target.style.setProperty("--from-y", `${dy}px`);
  target.style.setProperty("--from-w", `${from.width}px`);
  target.style.setProperty("--from-h", `${from.height}px`);
  target.removeAttribute("data-slide");
  void target.offsetWidth;
  target.setAttribute("data-slide", "");
  target.addEventListener("animationend", () => target.removeAttribute("data-slide"), { once: true });

  const direction = Math.sign(-dx || -dy);
  const root = document.documentElement;
  root.style.setProperty("--enter-x", `${direction * 18}px`);
  window.clearTimeout(enterReset);
  enterReset = window.setTimeout(() => root.style.removeProperty("--enter-x"), 700);
}
