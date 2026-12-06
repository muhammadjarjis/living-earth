import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { SourceKey, SourceMeta } from "../../lib/history/types.ts";

export const SOURCES_FILE = fileURLToPath(new URL("../../public/data/sources.json", import.meta.url));

/**
 * Merge one dataset's source record into sources.json (sorted keys, 2-space JSON, trailing
 * newline), so a refresh changes only that dataset's lines. `file` is for tests.
 */
export function recordSource(key: SourceKey, meta: SourceMeta, file: string = SOURCES_FILE): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.fetchedAt)) throw new Error(`${key}: fetchedAt must be YYYY-MM-DD`);
  if (!meta.version.trim()) throw new Error(`${key}: empty version`);
  if (!meta.citation.trim()) throw new Error(`${key}: empty citation`);
  const current: Record<string, SourceMeta> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const merged = { ...current, [key]: meta };
  const sorted = Object.fromEntries(Object.keys(merged).sort().map((k) => [k, merged[k]]));
  writeFileSync(file, `${JSON.stringify(sorted, null, 2)}\n`);
}
