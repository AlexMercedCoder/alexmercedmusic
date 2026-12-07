import { createHash } from 'node:crypto';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const statePath = path.join(root, 'local-index/validation-state.json');
const sourceDirectories = ['src', 'scripts', 'public'];
const sourceFiles = ['.gitignore', 'astro.config.mjs', 'netlify.toml', 'package.json', 'package-lock.json'];

async function addDirectory(hash, directory, relative = directory) {
  for (const entry of (await readdir(path.join(root, relative), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const name = path.posix.join(relative, entry.name);
    if (entry.isDirectory()) await addDirectory(hash, directory, name);
    else if (entry.isFile()) await addFile(hash, name);
  }
}

async function addFile(hash, relative) {
  const file = path.join(root, relative);
  const info = await stat(file);
  hash.update(`${relative}\0${info.size}\0`);
  // Large static media rarely change. Size and modification time detect a
  // replacement without rereading the entire video on each status check.
  if (relative.startsWith('public/') && info.size > 2_000_000) {
    hash.update(String(info.mtimeMs));
  } else {
    hash.update(await readFile(file));
  }
  hash.update('\0');
}

const hash = createHash('sha256');
hash.update(`node-${process.versions.node}\0`);
for (const directory of sourceDirectories) await addDirectory(hash, directory);
for (const file of sourceFiles) await addFile(hash, file);
const sourceSha256 = hash.digest('hex');

if (process.argv.includes('--status')) {
  const previous = JSON.parse(await readFile(statePath, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return 'null';
    throw error;
  }));
  if (!previous) console.log('No previous successful validation is recorded.');
  else console.log(previous.sourceSha256 === sourceSha256
    ? `Sources match the successful validation from ${previous.validatedAt}.`
    : `Sources have changed since the successful validation from ${previous.validatedAt}.`);
  process.exit(0);
}

if (!process.argv.includes('--record')) throw new Error('Use --status or --record.');
const catalogBytes = await readFile(path.join(root, 'dist/catalog.json'));
const catalog = JSON.parse(catalogBytes);
const state = {
  schemaVersion: 1,
  validatedAt: new Date().toISOString(),
  sourceSha256,
  catalogSha256: createHash('sha256').update(catalogBytes).digest('hex'),
  counts: catalog.counts,
  checks: 'npm run validate',
};
await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`);
console.log(`Recorded successful validation of ${catalog.counts.songs} songs and ${catalog.counts.videos} videos in local-index/validation-state.json.`);
