import fs from 'fs';
import path from 'path';

const srcDir = path.resolve('src/icons');
const destDir = path.resolve('src/public/icons');

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

const icons = ['icon16.png', 'icon48.png', 'icon128.png'];

icons.forEach((icon) => {
  const srcPath = path.join(srcDir, icon);
  const destPath = path.join(destDir, icon);
  
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, destPath);
    console.log(`Copied icon to: ${destPath}`);
  } else {
    console.error(`Source icon not found: ${srcPath}`);
  }
});
