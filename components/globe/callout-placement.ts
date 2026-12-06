// No three.js import: the hero (initial bundle) uses this; three loads only with the globe.
/** Desktop label offset from the marker (DESIGN.md §6). */
export const CALLOUT_OFFSET = { x: 48, y: -32 };

type Box = { left: number; top: number; right: number; bottom: number };

/**
 * Where the callout label goes, in the same pixels as `marker`: right of the marker by default,
 * flipped to the left when it would cross `bounds.right`, then clamped inside `bounds` (null =
 * not laid out yet: default offset). `line` is the leader from the marker to the label's near
 * edge, as a length and an angle in degrees (CSS rotate, y down).
 */
export function placeCallout(
  marker: { x: number; y: number },
  size: { width: number; height: number },
  bounds: Box | null,
) {
  let left = marker.x + CALLOUT_OFFSET.x;
  let top = marker.y + CALLOUT_OFFSET.y - size.height / 2;
  let flipped = false;
  if (bounds) {
    if (left + size.width > bounds.right) {
      left = marker.x - CALLOUT_OFFSET.x - size.width;
      flipped = true;
    }
    left = Math.max(bounds.left, Math.min(left, bounds.right - size.width));
    top = Math.max(bounds.top, Math.min(top, bounds.bottom - size.height));
  }
  const dx = (flipped ? left + size.width : left) - marker.x;
  const dy = top + size.height / 2 - marker.y;
  return { left, top, flipped, line: { length: Math.hypot(dx, dy), angle: (Math.atan2(dy, dx) * 180) / Math.PI } };
}
