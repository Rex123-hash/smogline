"use client";

import { useEffect, type RefObject } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Where Tab should go from the current focus, or null to let the browser move normally. */
export function nextTrapTarget(node: HTMLElement, active: Element | null, backwards: boolean): HTMLElement | null {
  const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) return null;
  if (!active || !node.contains(active)) return first;
  if (backwards && active === first) return last;
  if (!backwards && active === last) return first;
  return null;
}

/**
 * Keeps Tab and Shift+Tab inside a dialog and closes it on Escape. It listens on the document, so
 * the trap still holds if focus ever lands outside the dialog (it is pulled back in). The caller
 * returns focus to the button that opened the dialog.
 */
export function useFocusTrap(container: RefObject<HTMLElement | null>, onEscape: () => void): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const node = container.current;
      if (!node) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onEscape();
        return;
      }
      if (e.key !== "Tab") return;
      const target = nextTrapTarget(node, document.activeElement, e.shiftKey);
      if (target) {
        e.preventDefault();
        target.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [container, onEscape]);
}
