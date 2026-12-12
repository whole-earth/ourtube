// Generate the repo header, link preview and install icons from the same artwork.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const icon = await readFile('src/app/icon.svg', 'utf8');
const photo = (await readFile('public/demo/four-tet.webp')).toString('base64');
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(`<style>
    * { margin:0 }
    body { background:#0c0c0d;color:white; font-family:'Helvetica Neue',Arial,sans-serif }
    main { height:100vh;display:flex;flex-direction:column;justify-content:center; padding-left:7vw;
      background:linear-gradient(90deg,#0c0c0d 0% 44%,#0c0c0dd9 49%,transparent 71%),url(data:image/webp;base64,${photo}) 110% 35%/60% auto no-repeat; }
    h1 { display:flex;gap:1vw;align-items:center;font-size:7vw;letter-spacing:-.035em;line-height:1.2 }
    main svg { width:9vw;height:9vw; margin-left:-.7vw; }
    main rect {display:none}
    p { margin-top:.6vw;font-size:3.3vw;letter-spacing:-.025em; }
    em {font-family:Georgia,serif;color:#ccc;}
    @media (max-aspect-ratio: 2/1) {
      main {background-size:100%,auto 100%; background-position:center, 330% center;}
    }
  </style><main><h1>${icon}OurTube</h1><p>YouTube, <em>with friends.</em></p></main>`);
  for (const [width, height, path] of [
    [1600, 460, 'docs/images/banner.jpg'],
    [1200, 630, 'src/app/opengraph-image.jpg'],
  ]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path, quality: 94 });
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
