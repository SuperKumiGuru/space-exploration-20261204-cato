// Lantern Drift's hand-in program (Node 22, standard library only). The game itself is game/:
// static files a desktop browser plays offline. This copies game/ and screenshots/ from beside
// this file into the output folder and writes dossier.json there with the kit's own library, so
// the judge's dossier is exactly what buildDossier makes of the files handed in.
//
// The grader's output folder is /output; outside it, MAKEFUN_OUTPUT_DIR stands in:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's caps: four screenshots of 256 KiB at most, and game/ within its file and byte limits. */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyInto(name: string): void {
  const from = join(repoRoot, name);
  mkdirSync(join(outputDir, name), { recursive: true });
  if (existsSync(from)) cpSync(from, join(outputDir, name), { recursive: true });
}

/** A short listing of what was handed in, printed when the dossier is refused, to show why. */
function describeOutput(): string {
  const lines: string[] = [];
  const shots = join(outputDir, 'screenshots');
  if (existsSync(shots)) {
    for (const name of readdirSync(shots).sort()) lines.push(`  screenshots/${name}: ${statSync(join(shots, name)).size} bytes`);
  }
  if (!existsSync(join(outputDir, 'game', 'index.html'))) lines.push('  game/index.html is missing');
  return lines.join('\n');
}

mkdirSync(outputDir, { recursive: true });
copyInto('game');
copyInto('screenshots');

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`main.ts: no dossier.json written: ${error.message}\n${describeOutput()}`);
  process.exitCode = 1;
}
