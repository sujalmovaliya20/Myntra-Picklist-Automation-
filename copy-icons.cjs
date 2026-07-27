const fs = require('fs');
const path = require('path');

const src = 'C:\\Users\\Brijesh Movaliya\\.gemini\\antigravity-ide\\brain\\4aa4f5a0-4135-4773-a07e-5499b2f9c5f5\\myntra_brand_icon_1784911298926.png';
const destDir = path.join(__dirname, 'public', 'icons');

try {
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  const sizes = [16, 48, 128];
  sizes.forEach((size) => {
    const destPath = path.join(destDir, `icon${size}.png`);
    fs.copyFileSync(src, destPath);
    console.log(`Copied icon to ${destPath}`);
  });

  // Also copy to Next.js web application as the automatic page favicon (icon.png)
  const webDestDir = path.join(__dirname, 'web', 'src', 'app');
  if (fs.existsSync(webDestDir)) {
    const webDestPath = path.join(webDestDir, 'icon.png');
    fs.copyFileSync(src, webDestPath);
    console.log(`Copied icon to website: ${webDestPath}`);
  }

  console.log('Icons setup completed successfully!');
} catch (err) {
  console.error('Error copying icons:', err.message);
}
