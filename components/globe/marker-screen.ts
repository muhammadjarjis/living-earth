import { Vector3, type Camera } from "three";

/** The callout hides when the marker turns away: dot(normal, view) < 0.15 (DESIGN.md §6). */
export const MIN_FACING = 0.15;

const projected = new Vector3();
const normal = new Vector3();
const view = new Vector3();

/**
 * A point on the globe (centred at the origin) → CSS pixels in a `width` × `height` canvas
 * (y down), and whether it faces the camera enough to label. The camera's matrices must be current.
 */
export function markerScreen(point: Vector3, camera: Camera, width: number, height: number) {
  projected.copy(point).project(camera);
  normal.copy(point).normalize();
  view.copy(camera.position).sub(point).normalize();
  return {
    x: ((projected.x + 1) / 2) * width,
    y: ((1 - projected.y) / 2) * height,
    visible: normal.dot(view) >= MIN_FACING,
  };
}
