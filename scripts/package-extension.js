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
  'extension/setup.html'
];

filesToCopy.forEach(file => {
  const filename = path.basename(file);
  fs.copyFileSync(file, path.join('extension-dist', filename));
  console.log(`Copied ${file}`);
});

// Create icons directory with placeholder
const iconsDir = path.join('extension-dist', 'icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir);
}

// Create simple SVG icons if they don't exist
const sizes = [16, 48, 128];
sizes.forEach(size => {
  const iconPath = path.join(iconsDir, `icon${size}.png`);
  if (!fs.existsSync(iconPath)) {
    // Create a simple colored square as placeholder
    const svg = `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${size}" height="${size}" fill="#ff0000"/>
      <text x="50%" y="50%" font-size="${size/2}" fill="white" text-anchor="middle" dominant-baseline="middle">🎵</text>
    </svg>`;
    
    // For now, just note that icons should be created
    console.log(`Note: Create ${iconPath} manually or use an icon generator`);
  }
});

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
