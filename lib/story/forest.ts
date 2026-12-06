import { FOREST_DATASET_VERSION, TREE_COVER_LOSS_CAVEAT } from "../credits";
import { latLonToVector3 } from "../geo";
import type { ForestData } from "../history/types";
import { TRANSITION } from "./camera";

/** Hectares → "1.2 Mha" (one decimal); anything that would round to 0.0 shows "<0.1 Mha". */
export function formatMha(ha: number): string {
  const mha = ha / 1e6;
  return mha < 0.05 ? "<0.1 Mha" : `${mha.toFixed(1)} Mha`;
}

/** Placeholder values for chapter 4's copy. */
export function forestCopy(data: ForestData) {
  const peak = data.lossHa.indexOf(Math.max(...data.lossHa));
  return {
    lossFirstYear: String(data.years[0]),
    lossLastYear: String(data.years[data.years.length - 1]),
    lossTotal: formatMha(data.lossHa.reduce((s, v) => s + v, 0)),
    lossPeakYear: String(data.years[peak]),
    lossPeak: formatMha(data.lossHa[peak]),
    caveat: TREE_COVER_LOSS_CAVEAT,
    threshold: String(data.canopyThresholdPct),
    datasetVersion: FOREST_DATASET_VERSION,
  };
}

/** Chapter 4 (story progress 3..4): how many bars are up, all of them by the end of the camera's rest. */
export function barsShown(count: number, p: number): number {
  const f = Math.min(Math.max((p - 3) / (1 - TRANSITION), 0), 1);
  return Math.ceil(f * count);
}

/** The globe marker fades in while the camera moves into chapter 4, then stays. */
export const markerOpacity = (p: number): number => Math.min(Math.max((p - (3 - TRANSITION)) / TRANSITION, 0), 1);

const RING_DEG = 6;

/** §13 ring of 6° of arc around the centroid on a sphere of `radius`: its plane's centre, normal and radius. */
export function ringPlacement(at: { lat: number; lon: number }, radius: number) {
  const a = (RING_DEG * Math.PI) / 180;
  const normal = latLonToVector3(at.lat, at.lon, 1).map((v) => v + 0) as [number, number, number]; // +0: no −0
  return {
    position: normal.map((v) => v * Math.cos(a) * radius) as [number, number, number],
    normal,
    radius: Math.sin(a) * radius,
  };
}
