// main.ts — hands in Liga Kampung for best-soccer-game-20261207-1600.
//
// It copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with the kit's vendored library,
// so the judge reads the same dossier the scorer's gate rebuilds.
// Run locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it with /output and no network, twice, and both runs
// must write the same bytes (they do: plain copies plus a deterministic
// dossier).

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: the dossier text is capped at 160 KiB,
// at most 4 screenshots of 256 KiB each, game/ at most 993 entries and
// 48 MiB, every game path at most 1000 UTF-8 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  const shots = join(repoRoot, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(outDir, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier refused (${err.limit ?? 'input'}): ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  console.log(`handed in Liga Kampung to ${outDir}`);
}

handIn();
