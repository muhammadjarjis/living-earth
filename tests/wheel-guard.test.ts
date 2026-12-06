import { PerspectiveCamera } from "three";
import { OrbitControls } from "three-stdlib";
import { afterEach, describe, expect, test } from "vitest";
import { requireModifierForWheelZoom } from "../components/globe/wheel-guard";

// The real OrbitControls (three-stdlib, as drei uses it) on a wrapper with a child canvas, like
// R3F: controls listen on the wrapper (events.connected); the wheel's target is the canvas.
function setup() {
  const wrapper = document.createElement("div");
  const canvas = document.createElement("canvas");
  wrapper.appendChild(canvas);
  document.body.appendChild(wrapper);
  const camera = new PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 4);
  const controls = new OrbitControls(camera, wrapper);
  controls.update();
  const release = requireModifierForWheelZoom(wrapper);
  return { wrapper, canvas, camera, controls, release };
}

const wheel = (init: WheelEventInit = {}) =>
  new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true, ...init });

let cleanup: (() => void) | undefined;
afterEach(() => {
  cleanup?.();
  document.body.innerHTML = "";
});

describe("requireModifierForWheelZoom", () => {
  test("plain wheel: not prevented (the page scrolls) and never reaches the controls", () => {
    const s = setup();
    cleanup = () => (s.release(), s.controls.dispose());
    for (const target of [s.canvas, s.wrapper]) {
      const e = wheel();
      target.dispatchEvent(e);
      expect(e.defaultPrevented).toBe(false);
    }
    s.controls.update();
    expect(s.camera.position.length()).toBeCloseTo(4);
  });

  test.each([["ctrlKey"], ["metaKey"]])("%s + wheel (incl. trackpad pinch) zooms", (key) => {
    const s = setup();
    cleanup = () => (s.release(), s.controls.dispose());
    const e = wheel({ [key]: true });
    s.canvas.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    s.controls.update();
    expect(s.camera.position.length()).toBeLessThan(4);
  });

  test("release() removes the guard: plain wheel reaches the controls again", () => {
    const s = setup();
    cleanup = () => s.controls.dispose();
    s.release();
    const e = wheel();
    s.canvas.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });
});
