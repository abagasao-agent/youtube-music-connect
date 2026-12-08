const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const outDir = 'extension-dist';
const watch = process.argv.includes('--watch');

function cleanOut() {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
}

function copyStatic() {
  for (const file of ['manifest.json', 'extension/popup.html', 'extension/diagnostics.html']) {
    fs.copyFileSync(file, path.join(outDir, path.basename(file)));
  }
  const iconsDir = path.join(outDir, 'icons');
  fs.mkdirSync(iconsDir, { recursive: true });
  for (const size of [16, 48, 128]) {
    fs.copyFileSync(path.join('icons', `icon${size}.png`), path.join(iconsDir, `icon${size}.png`));
  }
}

const builds = [
  { entryPoints: ['extension/background.ts'], outfile: path.join(outDir, 'background.js'), format: 'esm' },
  { entryPoints: ['extension/content.ts'], outfile: path.join(outDir, 'content.js'), format: 'iife' },
  { entryPoints: ['extension/page-bridge.ts'], outfile: path.join(outDir, 'page-bridge.js'), format: 'iife' },
  { entryPoints: ['extension/popup.ts'], outfile: path.join(outDir, 'popup.js'), format: 'iife' },
  { entryPoints: ['extension/diagnostics.ts'], outfile: path.join(outDir, 'diagnostics.js'), format: 'iife' },
];

async function main() {
  if (!watch) cleanOut();
  else fs.mkdirSync(outDir, { recursive: true });
  copyStatic();
  const common = { bundle: true, platform: 'browser', target: ['chrome111'], logLevel: 'info' };

  if (watch) {
    const contexts = await Promise.all(builds.map((b) => esbuild.context({ ...common, ...b })));
    await Promise.all(contexts.map((c) => c.watch()));
    console.log('Watching extension sources…');
    return;
  }

  for (const b of builds) {
    esbuild.buildSync({ ...common, ...b });
  }
  console.log(`Extension bundled into ${outDir}/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
