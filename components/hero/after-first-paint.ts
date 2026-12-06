/** Upper bound for the idle wait, so a busy page still gets its globe. */
const IDLE_TIMEOUT_MS = 2000;

/**
 * Runs `cb` once the first frame is painted and the main thread is idle (timer fallback where
 * requestIdleCallback is missing, e.g. Safari). Returns a cancel function.
 */
export function afterFirstPaint(cb: () => void): () => void {
  let idle: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const raf = requestAnimationFrame(() => {
    if (typeof requestIdleCallback === "function") idle = requestIdleCallback(cb, { timeout: IDLE_TIMEOUT_MS });
    else timer = setTimeout(cb, 0);
  });
  return () => {
    cancelAnimationFrame(raf);
    if (idle !== undefined) cancelIdleCallback(idle);
    clearTimeout(timer);
  };
}
