// Lantern Cup hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output directory and writes
// dossier.json with the vendored make.fun library, so the sealed scorer can re-derive
// the exact same dossier from the submitted files.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function describeScreenshots(): string {
  const dir = join(outputDir, 'screenshots');
  if (!existsSync(dir)) return 'screenshots/ is missing';
  const names = readdirSync(dir).sort();
  if (names.length === 0) return 'screenshots/ is empty';
  return names.map((name) => `${name} (${statSync(join(dir, name)).size} bytes)`).join(', ');
}

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, dossierCaps));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`main.ts: no dossier.json written: ${error.message}`);
  console.error(`screenshots seen: ${describeScreenshots()}`);
  process.exitCode = 1;
}
