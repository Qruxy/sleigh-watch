// Lazy-load one identical file for every search. Keep the smaller source
// files for data updates, but never use a family's keystrokes in a URL.
import { readFile, readdir, writeFile } from 'node:fs/promises';

const dir = new URL('../public/towns/', import.meta.url);
const read = async name => (await readFile(new URL(name, dir), 'utf8')).trim();
const files = (await readdir(dir)).filter(name => /^[a-z]{2}\.json$/.test(name)).sort();
if (!files.length) throw new Error('Missing town data');
const zones = JSON.parse(await read('_zones.json'));
const groups = [];
for (const file of files) {
  const text = await read(file);
  const rows = JSON.parse(text);
  if (!Array.isArray(rows) || rows.some(row => typeof zones[row[4]] !== 'string')) {
    throw new Error('Invalid town data in ' + file);
  }
  // Preserve the source coordinates verbatim, including signed zero.
  groups.push(`"${file.slice(0, 2)}":${text}`);
}
const index = `{"zones":${JSON.stringify(zones)},"groups":{${groups.join(',')}}}`;
await writeFile(new URL('index.json', dir), index);
