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
