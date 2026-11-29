// main.ts -- hand the fighting game in.
//
// Copies the game's files and its screenshots into the output directory,
// then builds the dossier from what was copied and writes it beside them.
//
// Node 22, standard library only, plus the kit's vendor/makefun-game.ts.
// Runs as: node main.ts
//   MAKEFUN_OUTPUT_DIR=out node main.ts   # writes under out/
//   node main.ts                          # writes under /output/

import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { buildDossier } from "./vendor/makefun-game.ts";

// The game and its screenshots sit beside this script; resolve them from
// the script's own location so the program works from any working directory.
const repoRoot = new URL(".", import.meta.url).pathname;
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Copy one directory tree, files byte for byte, creating directories as
// needed. Returns how many files were copied.
function copyTree(src: string, dest: string): number {
  mkdirSync(dest, { recursive: true });
  let copied = 0;
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const from = join(src, entry.name);
    const to = join(dest, entry.name);
    if (entry.isDirectory()) {
      copied += copyTree(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
      copied += 1;
    }
  }
  return copied;
}

const gameCount = copyTree(join(repoRoot, "game"), join(outDir, "game"));
const shotCount = copyTree(
  join(repoRoot, "screenshots"),
  join(outDir, "screenshots"),
);
console.log(
  `copied ${gameCount} game files and ${shotCount} screenshots to ${outDir}`,
);

// Build the dossier from the copied trees, under the competition's caps,
// and write it beside them. Only the text cap shapes the bytes; the other
// caps only refuse input that breaks them.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, "dossier.json"), dossier);
console.log(`wrote dossier.json (${dossier.length} bytes) to ${outDir}`);
