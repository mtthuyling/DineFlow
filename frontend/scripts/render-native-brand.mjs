// Rasterize the existing project SVG; keep the same DineFlow brand on all platforms.
import { chromium } from '@playwright/test';
import { readFile, readdir, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
const source = await readFile('public/dineflow-logo.svg', 'utf8');
const chrome =
  process.env.DINEFLOW_CHROME_PATH ??
  (existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    : undefined);
const browser = await chromium.launch({
  headless: true,
  ...(chrome ? { executablePath: chrome } : {}),
});
try {
  const page = await browser.newPage();
  async function render(path, width, height, icon = false) {
    await page.setViewportSize({ width, height });
    const size = icon ? Math.min(width, height) : Math.round(Math.min(width, height) * 0.24);
    await page.setContent(
      `<style>html,body{margin:0;background:#FCF9EA;width:100%;height:100%}body{display:grid;place-items:center}svg{width:${size}px;height:${size}px}</style>${source}`,
    );
    await page.screenshot({ path, omitBackground: false });
  }
  const ios = 'ios/App/App/Assets.xcassets';
  await render(join(ios, 'AppIcon.appiconset/AppIcon-512@2x.png'), 1024, 1024, true);
  const splash = join(ios, 'Splash.imageset/splash-2732x2732.png');
  await render(splash, 2732, 2732);
  for (const name of ['splash-2732x2732-1.png', 'splash-2732x2732-2.png'])
    await copyFile(splash, join(ios, 'Splash.imageset', name));
  const res = 'android/app/src/main/res';
  for (const dir of await readdir(res)) {
    if (!/^(drawable|mipmap)/.test(dir)) continue;
    for (const file of await readdir(join(res, dir))) {
      if (!/^(splash|ic_launcher|ic_launcher_round)\.png$/.test(file)) continue;
      const path = join(res, dir, file);
      const png = await readFile(path);
      await render(path, png.readUInt32BE(16), png.readUInt32BE(20), file !== 'splash.png');
    }
  }
  console.log('Đã dùng logo SVG DineFlow cho icon và splash Android/iOS.');
} finally {
  await browser.close();
}
