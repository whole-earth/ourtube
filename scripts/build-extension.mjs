import { execFileSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { bundleExtension } from './bundle-extension.mjs';
import { appOrigin, url, key } from './config.mjs';

const output = 'build/extension';
await rm(output, { force: true, recursive: true });
await bundleExtension(output, { appOrigin, url, key });
await mkdir('public', { recursive: true });
await rm('public/extension.zip', { force: true });
execFileSync('zip', ['-qr', '../../public/extension.zip', '.'], { cwd: output });
console.log(`Built ${output} and public/extension.zip for ${appOrigin}`);
