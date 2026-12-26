#!/usr/bin/env node
/**
 * Writes a build-info.json file with the application version and the date/time
 * of the current compilation. Called by each application's build/serve scripts.
 *
 * Usage:
 *   node scripts/generate-build-info.mjs --app "Xtend Host" [--out public/build-info.json]
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const args = { out: 'public/build-info.json' };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key !== '--app' && key !== '--out' && key !== '--version') {
      throw new Error(`Unknown argument: ${key}`);
    }
    const value = argv[++i];
    if (!value) {
      throw new Error(`Missing value for ${key}`);
    }
    args[key.slice(2)] = value;
  }
  return args;
}

async function resolveVersion(explicitVersion) {
  if (explicitVersion) return explicitVersion;
  if (process.env.BUILD_VERSION) return process.env.BUILD_VERSION;

  try {
    const version = (await fs.readFile(path.join(repoRoot, 'version.txt'), 'utf8')).trim();
    if (version) return version;
  } catch {
    // Fall through to the generic development version.
  }
  return 'development';
}

async function main() {
  const { app, out, version: explicitVersion } = parseArgs(process.argv.slice(2));
  if (!app) {
    throw new Error('Usage: node scripts/generate-build-info.mjs --app <name> [--out <path>] [--version <version>]');
  }

  const info = {
    appName: app,
    version: await resolveVersion(explicitVersion),
    builtAt: new Date().toISOString()
  };
  const target = path.resolve(process.cwd(), out);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, `${JSON.stringify(info, null, 2)}\n`, 'utf8');
  console.log(`[build-info] ${info.appName} ${info.version} (${info.builtAt})`);
}

main().catch((error) => {
  console.error(`generate-build-info: ${error.message}`);
  process.exit(1);
});
