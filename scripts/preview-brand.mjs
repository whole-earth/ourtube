// Generate the repo header, link preview and install icons from the same artwork.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const icon = await readFile('src/app/icon.svg', 'utf8');
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(`<style>
    * { margin:0 }
    body { background:#0c0c0d;color:white; font-family:'Helvetica Neue',Arial,sans-serif }
    main { height:100vh;display:grid;place-items:center }
    h1 { display:flex;gap:1.25vw;align-items:center;font-size:8vw;letter-spacing:-.055em;line-height:1 }
    main svg { width:10vw;height:10vw }
    main rect {display:none}
  </style><main><h1>${icon}OurTube</h1></main>`);
  for (const [width, height, path] of [
    [1600, 400, 'docs/images/banner.png'],
    [1200, 630, 'src/app/opengraph-image.png'],
  ]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path });
  }
  await page.setContent(
    `<style>body {margin:0} svg{display:block;width:100vw;height:100vh}</style>${icon}`,
  );
  for (const size of [16, 32, 48, 128, 180]) {
    await page.setViewportSize({ width: size, height: size });
    const path = size === 180 ? 'src/app/apple-icon.png' : 'extension/icons/icon-' + size + '.png';
    await page.screenshot({ path, omitBackground: true });
  }
} finally {
  await browser.close();
}
