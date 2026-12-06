import { mkdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Raw downloads (gitignored): only the small processed files in public/data/ are committed. */
export const RAW_DIR = fileURLToPath(new URL("../raw/", import.meta.url));

/** Download `url` to `<dir>/<name>` and return the path. Throws on a non-2xx answer. `dir` is for tests. */
export async function fetchToRaw(url: string, name: string, dir: string = RAW_DIR): Promise<string> {
  if (!name || basename(name) !== name) throw new Error(`bad file name: ${name}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, name);
  writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  return path;
}
