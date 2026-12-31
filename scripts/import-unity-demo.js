// Imports a Unity WebGL export (gzip compression) as the landing page demo.
//
//   node scripts/import-unity-demo.js [exportDir]     (default: ./sow)
//
// Large files are split because GitHub rejects anything over 100 MB.
// public/sow-demo/index.html joins and decompresses them in the browser.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PART_SIZE = 45 * 1024 * 1024;
const root = path.join(__dirname, '..');
const buildDir = path.join(path.resolve(process.argv[2] || path.join(root, 'sow')), 'Build');
// Not named "Build": .gitignore's "build" entry matches it on macOS.
const outDir = path.join(root, 'public', 'sow-demo', 'unity');

const names = fs.readdirSync(buildDir);
const read = (suffix) => {
  const name = names.find((n) => n.endsWith(suffix));
  if (!name) throw new Error(`No *${suffix} in ${buildDir}. Export with gzip compression.`);
  return fs.readFileSync(path.join(buildDir, name));
};

// Read everything before deleting the previous import.
const loader = read('.loader.js');
const files = {
  data: read('.data.gz'),
  framework: read('.framework.js.gz'),
  code: read('.wasm.gz'),
};

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'loader.js'), loader);

const hash = crypto.createHash('sha256').update(loader);
const manifest = { version: '', files: {} };
for (const [key, bytes] of Object.entries(files)) {
  hash.update(bytes);
  const parts = [];
  for (let start = 0; start < bytes.length; start += PART_SIZE) {
    const part = `${key}.part${parts.length}`;
    fs.writeFileSync(path.join(outDir, part), bytes.subarray(start, start + PART_SIZE));
    parts.push(part);
  }
  manifest.files[key] = { size: bytes.length, parts };
}
manifest.version = hash.digest('hex').slice(0, 12);
fs.writeFileSync(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Imported demo ${manifest.version} into ${path.relative(root, outDir)}`);
