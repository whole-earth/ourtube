import { build } from 'esbuild';
import { mkdir, writeFile, copyFile } from 'node:fs/promises';

// Ship, preview and test the same script. It never needs project settings.
export async function bundleContentScript() {
  const { outputFiles } = await build({
    entryPoints: ['extension/content.js'],
    bundle: true,
    platform: 'browser',
    target: 'chrome120',
    loader: { '.css': 'text' },
    minify: true,
    write: false,
  });
  return outputFiles[0].text;
}

// The output directory belongs to the caller. Only the service worker
// needs backend configuration. Content scripts only receive query results.
export async function bundleExtension(output, { appOrigin, url, key }) {
  await mkdir(output, { recursive: true });
  await build({
    entryPoints: ['extension/background.js'],
    bundle: true,
    outfile: `${output}/background.js`,
    format: 'esm',
    platform: 'browser',
    target: 'chrome120',
    minify: true,
    define: {
      __OURTUBE_CONFIG__: JSON.stringify({
        APP_ORIGIN: appOrigin,
        SUPABASE_URL: url,
        SUPABASE_KEY: key,
      }),
    },
  });
  await writeFile(`${output}/content.js`, await bundleContentScript());
  await copyFile('shared/theme.css', `${output}/theme.css`);
  for (const file of ['popup.js', 'popup.html'])
    await copyFile(`extension/${file}`, `${output}/${file}`);
  await mkdir(`${output}/icons`, { recursive: true });
  for (const n of [16, 32, 48, 128])
    await copyFile(`extension/icons/icon-${n}.png`, `${output}/icons/icon-${n}.png`);
  await writeFile(
    `${output}/manifest.json`,
    JSON.stringify(
      {
        manifest_version: 3,
        name: 'OurTube — YouTube, with your friends',
        version: '0.1.0',
        description:
          'See which friends watched a video, message them, and get a shared Watch Party pick on YouTube.',
        icons: {
          16: 'icons/icon-16.png',
          32: 'icons/icon-32.png',
          48: 'icons/icon-48.png',
          128: 'icons/icon-128.png',
        },
        permissions: ['storage'],
        host_permissions: [`${new URL(url).origin}/*`],
        background: { service_worker: 'background.js', type: 'module' },
        action: {
          default_popup: 'popup.html',
          default_title: 'OurTube',
          default_icon: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png' },
        },
        content_scripts: [
          { matches: ['https://www.youtube.com/*'], js: ['content.js'], run_at: 'document_idle' },
        ],
        externally_connectable: { matches: [`${appOrigin}/*`] },
      },
      null,
      2,
    ),
  );
}
