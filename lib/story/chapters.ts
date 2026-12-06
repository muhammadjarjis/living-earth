/** Camera framing: distance in Earth radii (1.6–4). Story poses stay ≥ 3.4: closer, the globe overflows its box (fov 35°). */
export type CameraPose = { lat: number; lon: number; distance: number };
export type ChapterId = "temperature" | "ice" | "co2" | "forest";
/**
 * Copy from DESIGN.md §13. `{…}` placeholders are filled from the data files (lib/story/copy.ts),
 * never hard-coded. `note` is the chapter's small print.
 */
export type Chapter = {
  id: ChapterId;
  kicker: string;
  title: string;
  paragraphs: string[];
  note: string;
  pose: CameraPose;
};

export const INTRO_POSE: CameraPose = { lat: 20, lon: 0, distance: 4 };

export const CHAPTERS: Chapter[] = [
  {
    id: "temperature",
    kicker: "1 · Temperature",
    title: "A warmer surface, decade by decade",
    paragraphs: [
      "Each cell is one decade's average surface temperature, compared with 1951–1980. The world averaged {firstMean} in the {firstDecade}; in the {lastDecade} it averaged {lastMean}.",
    ],
    note: "Empty cells had too few measurements. They are left blank, not counted as normal.",
    pose: { lat: 30, lon: 15, distance: 3.6 },
  },
  {
    id: "ice",
    kicker: "2 · Sea ice",
    title: "The September ice has pulled back",
    paragraphs: [
      "Arctic sea ice is smallest every September. In {iceFirstYear} it covered {iceExtentFirst} million km²; in {iceLastYear}, {iceExtentLast} million km².",
    ],
    note: "Outlines show the outer edge only; open water and islands inside it are not drawn.",
    pose: { lat: 78, lon: -40, distance: 3.4 },
  },
  {
    id: "co2",
    kicker: "3 · Carbon dioxide",
    title: "The air itself has changed",
    paragraphs: [
      "Carbon dioxide has been measured on Mauna Loa, Hawai‘i, since {co2FirstYear}: {ppmFirst} then, {ppmNow} in {ppmNowMonth}.",
    ],
    note: "{siteNote}",
    pose: { lat: 19.5, lon: -155.6, distance: 3.8 },
  },
  {
    id: "forest",
    kicker: "4 · Forests",
    title: "Tree cover loss in Indonesia",
    paragraphs: [
      "From {lossFirstYear} to {lossLastYear}, Indonesia lost {lossTotal} of tree cover. The largest yearly loss was in {lossPeakYear}: {lossPeak}.",
    ],
    note: "{caveat} Canopy density ≥ {threshold} %. {datasetVersion}.",
    pose: { lat: -2, lon: 118, distance: 3.4 },
  },
];
