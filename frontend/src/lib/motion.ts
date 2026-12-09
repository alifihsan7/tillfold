import { flushSync } from "react-dom";

type TransitionDocument = Document & { startViewTransition?: (update: () => void) => unknown };

// Lets the browser morph the old layout into the new one; browsers without View Transitions just update.
export function withTransition(update: () => void) {
  const doc = document as TransitionDocument;
  if (!doc.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }
  doc.startViewTransition(() => flushSync(update));
}
