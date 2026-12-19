// Johto binary assets are stored as base64 text (assets-b64/) because the
// cloud push channel is UTF-8 only. This prebuild step materializes them
// into public/ before vite build. Local team may replace with real binaries
// and delete assets-b64/ + this script.
import fs from 'fs';
import path from 'path';
const root = process.cwd();
const srcDir = path.join(root, 'assets-b64');
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.b64')) {
      const rel = path.relative(srcDir, p).slice(0, -4);
      const out = path.join(root, rel);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, Buffer.from(fs.readFileSync(p, 'utf8').replace(/\s/g, ''), 'base64'));
    }
  }
}
if (fs.existsSync(srcDir)) walk(srcDir);
console.log('johto assets decoded');
