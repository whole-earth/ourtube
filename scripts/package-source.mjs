// Package one committed tree. Local credentials, ignored reference folders,
// compiled files and Git history are never inputs to this archive.
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }).trimEnd();
const revision = git('rev-parse', 'HEAD');
const paths = git('ls-tree', '-r', '--name-only', '-z', revision).split('\0').filter(Boolean);
const excluded =
  /(^|\/)(\.env[^/]*|\.vercel|\.temp|artifacts|nonslop|build|node_modules)(\/|$)|^extension\/config\.js$|\.(zip|pem)$/i;
const configured =
  /https?:\/\/[\w-]+\.supabase\.co\b|sb_(publishable|secret)_[\w-]{12,}|sk-[\w-]{25,}|eyJ[\w-]{24,}\.[\w-]{20,}\.|gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[\w]{40,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/;
for (const path of paths) {
  if (path !== '.env.example' && excluded.test(path))
    throw new Error('Excluded source path: ' + path);
  const blob = git('show', revision + ':' + path);
  if (configured.test(blob)) throw new Error('Possible project configuration in ' + path);
  if (
    path === '.env.example' &&
    !['URL', 'PUBLISHABLE_KEY'].every((name) =>
      blob.split('\n').includes('NEXT_PUBLIC_SUPABASE_' + name + '='),
    )
  )
    throw new Error('Leave both example Supabase settings blank.');
}
await mkdir('artifacts', { recursive: true });
const output = 'artifacts/OurTube-source.zip';
git('archive', '--format=zip', '--prefix=OurTube/', '-o', output, revision);
console.log('Packaged ' + revision.slice(0, 8) + ' in ' + output);
