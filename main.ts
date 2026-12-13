// LANTERN LINE hand-in program (Node 22, standard library only).
// Copies the static game and its screenshots beside this file into the
// output directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally),
// then writes dossier.json with the kit's vendored buildDossier so the
// judge reads exactly the game that ships. Deterministic: two runs
// over the same repository write the same bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The gate's caps for this bounty: dossier text, screenshot count and
// size, and the game tree's file/byte/path limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('LANTERN LINE: game/, screenshots/ and dossier.json written to ' + outputDir);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('LANTERN LINE: dossier refused — ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
