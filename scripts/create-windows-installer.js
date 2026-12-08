// Assembles the Windows installer from installer-src/ plus the built extension, web app and server.
// Run via `npm run build:installer`, which builds everything first.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const outDir = path.join(root, 'installer');
const appDir = path.join(outDir, 'app');
const zipPath = path.join(root, 'YouTubeMusicConnect-Windows-Installer.zip');
const srcDir = path.join(root, 'installer-src');

// cmd.exe mis-parses labels and blocks in LF-only batch files, and Windows PowerShell 5.1
// reads BOM-less scripts as ANSI, so scripts must be CRLF and ASCII.
const WINDOWS_TEXT = new Set(['.bat', '.ps1', '.txt']);

function fail(message) {
  console.error(`\nERROR: ${message}`);
  process.exit(1);
}

function copyDir(from, to) {
  if (!fs.existsSync(from)) fail(`${path.relative(root, from)} is missing. Run the build first.`);
  fs.cpSync(from, to, { recursive: true });
}

function writeWindowsText(from, to) {
  const text = fs.readFileSync(from, 'utf8');
  const nonAscii = [...text].findIndex((ch) => ch.charCodeAt(0) > 127);
  if (nonAscii !== -1) {
    const line = text.slice(0, nonAscii).split('\n').length;
    fail(`${path.relative(root, from)} line ${line} has a non-ASCII character.`);
  }
  fs.writeFileSync(to, text.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n'), 'ascii');
}

console.log('Creating Windows installer...');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(appDir, 'server'), { recursive: true });

for (const name of fs.readdirSync(srcDir)) {
  const from = path.join(srcDir, name);
  if (WINDOWS_TEXT.has(path.extname(name))) writeWindowsText(from, path.join(outDir, name));
  else fs.copyFileSync(from, path.join(outDir, name));
}
fs.copyFileSync(path.join(root, 'icons', 'app.ico'), path.join(outDir, 'app.ico'));

copyDir(path.join(root, 'extension-dist'), path.join(appDir, 'extension'));
copyDir(path.join(root, 'web-dist'), path.join(appDir, 'web'));

// A single self-contained file, so the installed app needs no node_modules or npm.
require('esbuild').buildSync({
  entryPoints: [path.join(root, 'server', 'index.ts')],
  outfile: path.join(appDir, 'server', 'server.js'),
  bundle: true,
  platform: 'node',
  target: 'node18',
  minifySyntax: true,
  // Optional native speedups for `ws`; it falls back to JS when they are absent.
  external: ['bufferutil', 'utf-8-validate'],
  logLevel: 'warning',
});

fs.rmSync(zipPath, { force: true });
// Files sit at the ZIP root so "Extract All" yields a folder with install.bat directly inside.
execFileSync('zip', ['-qr', zipPath, '.'], { cwd: outDir });

const sizeKb = Math.round(fs.statSync(zipPath).size / 1024);
console.log(`Installer folder: ${path.relative(root, outDir)}/`);
console.log(`Installer ZIP:    ${path.basename(zipPath)} (${sizeKb} KB)`);
