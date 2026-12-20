import { execFileSync, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

function getCalVerDate() {
  return new Intl.DateTimeFormat('fr-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
    .format(new Date())
    .replaceAll('-', '');
}

function getShortCommitSha() {
  const netlifyRef = process.env['COMMIT_REF']?.trim();
  if (netlifyRef) {
    return netlifyRef.slice(0, 7);
  }

  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
  } catch {
    return '';
  }
}

const calVer = getCalVerDate();
const shortSha = getShortCommitSha();
const version = shortSha ? `${calVer}-${shortSha}` : calVer;

const ngCliPath = resolve(process.cwd(), 'node_modules/@angular/cli/bin/ng.js');
const args = [
  ngCliPath,
  'build',
  '--define',
  `__APP_VERSION__=${JSON.stringify(version)}`,
  ...process.argv.slice(2)
];

const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
process.exit(result.status ?? 1);
