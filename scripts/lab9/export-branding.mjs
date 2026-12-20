// Re-export the approved concept without redrawing or recoloring it. Requires macOS sips.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const source = join(root, 'docs/lab9/branding/concept-bb-book-selected.png');
const temporary = mkdtempSync(join(tmpdir(), 'bookbox-branding-'));
function resize(size, target) {
  mkdirSync(dirname(target), { recursive: true });
  execFileSync('sips', ['-z', String(size), String(size), source, '--out', target], { stdio: 'ignore' });
}
try {
  for (const [size, file] of [
    [1024, 'BookBox-Mobile/assets/branding/icon.png'],
    [128, 'BookBox-Web/public/branding/bookbox-mark.png'],
    [180, 'BookBox-Web/public/apple-touch-icon.png'],
    [48, 'BookBox-Web/public/favicon-48.png'],
  ]) resize(size, join(root, file));

  // ICO directory followed by three PNG-encoded images.
  const sizes = [16, 32, 48];
  const header = Buffer.alloc(6 + sizes.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  const images = sizes.map((size, index) => {
    const path = join(temporary, `${size}.png`);
    resize(size, path);
    const data = readFileSync(path);
    const entry = 6 + index * 16;
    header[entry] = size;
    header[entry + 1] = size;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
    return data;
  });
  writeFileSync(join(root, 'BookBox-Web/public/favicon.ico'), Buffer.concat([header, ...images]));
  console.log('BookBox branding exported: header mark, favicon (16/32/48), touch icon, mobile icon.');
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
