'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const BUNDLE_OUT = path.join(__dirname, 'assets-bundle.js');
const DIST_DIR = path.join(__dirname, 'dist');
const WORKER_OUT = path.join(DIST_DIR, 'worker.mjs');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8'
};

function walk(dir, base = '') {
  const out = {};
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      Object.assign(out, walk(abs, rel));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      out[`/${rel}`] = {
        contentType: MIME[ext] || 'application/octet-stream',
        body: fs.readFileSync(abs, 'utf8')
      };
    }
  }
  return out;
}

const assets = walk(PUBLIC_DIR);
const bundleSrc = `'use strict';\nexport const ASSETS = ${JSON.stringify(assets)};\n`;
fs.writeFileSync(BUNDLE_OUT, bundleSrc, 'utf8');
console.log(`Generated assets-bundle.js with ${Object.keys(assets).length} files.`);

fs.mkdirSync(DIST_DIR, { recursive: true });
execFileSync(
  'cmd.exe',
  [
    '/c',
    'npx',
    '--yes',
    'esbuild',
    path.join(__dirname, 'index.js'),
    '--bundle',
    '--minify',
    '--format=esm',
    '--external:cloudflare:workers',
    `--outfile=${WORKER_OUT}`
  ],
  { stdio: 'inherit', cwd: ROOT }
);

const stat = fs.statSync(WORKER_OUT);
console.log(`Built ${WORKER_OUT} (${(stat.size / 1024).toFixed(1)} KB)`);

async function writeCfBuildOutput() {
  const { pathToFileURL } = require('url');
  const utils = await import(pathToFileURL(path.join(ROOT, 'node_modules/@cloudflare/build-output-utils/dist/index.mjs')).href);
  const { loadAndParseConfig } = await import(pathToFileURL(path.join(ROOT, 'node_modules/@cloudflare/config/dist/index.mjs')).href);

  const loaded = await loadAndParseConfig(path.join(ROOT, 'cloudflare.config.ts'), {
    isPreview: false,
    mode: 'production'
  });
  const parsed = loaded.config;

  if (!parsed.worker) {
    throw new Error('cloudflare.config.ts missing worker config');
  }

  await utils.cleanBuildOutputDir(ROOT);

  const bundleDir = utils.getWorkerBundleDir(ROOT);
  fs.mkdirSync(bundleDir, { recursive: true });
  fs.copyFileSync(WORKER_OUT, path.join(bundleDir, 'worker.mjs'));

  await utils.writeRootConfig({
    root: ROOT,
    settings: parsed.accountId || parsed.complianceRegion
      ? {
          ...(parsed.accountId ? { accountId: parsed.accountId } : {}),
          ...(parsed.complianceRegion ? { complianceRegion: parsed.complianceRegion } : {})
        }
      : undefined,
    buildContext: { isPreview: false, mode: 'production' },
    producer: { name: 'midnat-2026-build', version: '1.0.0' }
  });

  await utils.writeWorkerConfig({
    root: ROOT,
    config: parsed.worker,
    manifest: {
      type: 'complete',
      mainModule: 'worker.mjs',
      modules: {
        'worker.mjs': { type: 'esm' }
      }
    }
  });

  const validated = await utils.readBuildOutput(ROOT);
  console.log(`Validated Build Output ${validated.version}: worker=${validated.workers.default.config.name}`);
}

writeCfBuildOutput().catch((err) => {
  console.error('Failed to write Cloudflare Build Output:', err);
  process.exit(1);
});
