/**
 * Mouse-wheel zoom only with Ctrl/⌘ (a trackpad pinch sends wheel + ctrlKey), so a plain wheel
 * over the globe scrolls the page. OrbitControls listens for "wheel" in the bubble phase on this
 * element and calls preventDefault; this capture-phase listener runs first and stops a plain wheel
 * before it gets there, without preventDefault. Touch pinch uses pointer events: unaffected.
 * Returns the cleanup.
 */
export function requireModifierForWheelZoom(el: HTMLElement): () => void {
  const onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation();
  };
  el.addEventListener("wheel", onWheel, { capture: true, passive: true });
  return () => el.removeEventListener("wheel", onWheel, { capture: true });
}
