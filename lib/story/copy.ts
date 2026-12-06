import type { HistoryKey, Loaded } from "../history/load";
import type { Chapter, ChapterId } from "./chapters";
import { co2Copy } from "./co2-path";
import { forestCopy } from "./forest";
import { iceCopy } from "./ice";
import { temperatureCopy } from "./temperature";

/** Whatever history has loaded so far, keyed like loadHistory. */
export type StoryData = Partial<Loaded>;

type Values = Record<string, string>;

/** Replace `{name}` with values[name]; unknown names stay as they are. */
export function fill(text: string, values: Values): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m);
}

const VALUES: Record<ChapterId, (d: StoryData) => Values | null> = {
  temperature: (d) => {
    if (!d.temperature) return null;
    const { firstDecade, firstMean, lastDecade, lastMean } = temperatureCopy(d.temperature.meta);
    return { firstDecade, firstMean, lastDecade, lastMean };
  },
  ice: (d) => {
    if (!d.ice) return null;
    const { iceFirstYear, iceExtentFirst, iceLastYear, iceExtentLast } = iceCopy(d.ice);
    return { iceFirstYear, iceExtentFirst, iceLastYear, iceExtentLast };
  },
  co2: (d) => (d.co2 ? co2Copy(d.co2) : null),
  forest: (d) => (d.forest ? forestCopy(d.forest) : null),
};

/** The data file each chapter's copy needs. */
export const CHAPTER_DATA: Record<ChapterId, HistoryKey> = {
  temperature: "temperature",
  ice: "ice",
  co2: "co2",
  forest: "forest",
};

/** Chapter text with its placeholders filled, or null while its data is not loaded. */
export function chapterCopy(chapter: Chapter, data: StoryData): { paragraphs: string[]; note: string } | null {
  const values = VALUES[chapter.id](data);
  if (!values) return null;
  return { paragraphs: chapter.paragraphs.map((p) => fill(p, values)), note: fill(chapter.note, values) };
}
