import fs from 'fs';
import path from 'path';

const iconsDir = path.resolve('src/icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

const base64Data = {
  'icon16.png': 'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAD0lEQVR42mP8z8BQDwVMDAEA7Q0B+a0A6r8AAAAASUVORK5CYII=',
  'icon48.png': 'iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAAMElEQVR42u3OMQEAAAwCoPk3PVYeeiCgpJKSkpKSkpKSkpKSkpKSkpKSkpKSkpKS8sMChFwBAf1o6mUAAAAASUVORK5CYII=',
  'icon128.png': 'iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAAOUlEQVR42u3QIQEAAACDsPnX/p2Dgh04gAAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABwMEDWf8BAQ9aR2QAAAAASUVORK5CYII='
};

Object.entries(base64Data).forEach(([filename, base64]) => {
  const filePath = path.join(iconsDir, filename);
  fs.writeFileSync(filePath, Buffer.from(base64, 'base64'));
  console.log(`Created icon: ${filePath}`);
});
