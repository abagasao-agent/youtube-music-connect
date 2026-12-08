const fs = require('fs');
const path = require('path');

console.log('Packaging Chrome extension...');

// Create extension-dist directory if it doesn't exist
if (!fs.existsSync('extension-dist')) {
  fs.mkdirSync('extension-dist');
}

// Copy static files
const filesToCopy = [
  'manifest.json',
  'extension/popup.html',
  'extension/diagnostics.html'
];

filesToCopy.forEach(file => {
  const filename = path.basename(file);
  fs.copyFileSync(file, path.join('extension-dist', filename));
  console.log(`Copied ${file}`);
});

const iconsDir = path.join('extension-dist', 'icons');
fs.mkdirSync(iconsDir, { recursive: true });
[16, 48, 128].forEach(size => {
  fs.copyFileSync(path.join('icons', `icon${size}.png`), path.join(iconsDir, `icon${size}.png`));
});
console.log('Copied icons');

// Copy socket.io-client library
const libDir = path.join('extension-dist', 'lib');
if (!fs.existsSync(libDir)) {
  fs.mkdirSync(libDir);
}

const socketioSource = path.join('node_modules', 'socket.io-client', 'dist', 'socket.io.esm.min.js');
const socketioDest = path.join(libDir, 'socket.io.esm.min.js');

if (fs.existsSync(socketioSource)) {
  fs.copyFileSync(socketioSource, socketioDest);
  console.log('Copied socket.io-client library');
} else {
  console.warn('Warning: socket.io-client not found, extension may not work!');
}

console.log('\nExtension packaged in extension-dist/');
console.log('\nTo load in Chrome:');
console.log('1. Go to chrome://extensions/');
console.log('2. Enable "Developer mode"');
console.log('3. Click "Load unpacked"');
console.log('4. Select the extension-dist/ folder');
