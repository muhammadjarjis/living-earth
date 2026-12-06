import { latLonToVector3 } from "../geo";
import { CHAPTERS, type CameraPose, type Chapter } from "./chapters";

export type { CameraPose };

/** lon in (−180, 180]. */
const wrapLon = (lon: number) => {
  const w = ((((lon + 180) % 360) + 360) % 360) - 180;
  return w === -180 ? 180 : w;
};

/** Linear latitude and distance; longitude over the shortest arc (170 → −170 crosses 180, not 0). */
export function lerpPose(a: CameraPose, b: CameraPose, t: number): CameraPose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const dLon = wrapLon(b.lon - a.lon);
  return {
    lat: a.lat + (b.lat - a.lat) * t,
    lon: wrapLon(a.lon + dLon * t),
    distance: a.distance + (b.distance - a.distance) * t,
  };
}

const smoothstep = (x: number) => x * x * (3 - 2 * x);

/**
 * Camera pose for scroll progress 0..N (N = chapters): at rest on chapter i's pose, then in the last
 * `transition` share of chapter i an eased move to chapter i + 1's pose. Clamped outside 0..N.
 */
export function poseAt(progress: number, chapters: Chapter[] = CHAPTERS, transition = 0.25): CameraPose {
  const last = chapters.length - 1;
  if (!(progress > 0)) return chapters[0].pose;
  if (progress >= last) return chapters[last].pose;
  const i = Math.floor(progress);
  const into = progress - i;
  const start = 1 - transition;
  if (into <= start) return chapters[i].pose;
  return lerpPose(chapters[i].pose, chapters[i + 1].pose, smoothstep((into - start) / transition));
}

export const poseToPosition = (p: CameraPose): [number, number, number] => latLonToVector3(p.lat, p.lon, p.distance);
