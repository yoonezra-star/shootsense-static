import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

export async function versionToolAssets(root, routes) {
  const urls = {}; const imports = {};
  for (const route of routes) {
    if (!/^\/assets\/[a-z0-9-]+\.(js|css)$/.test(route)) throw new Error('Expected a flat tool asset path');
    const file = path.join(root, route.slice(1)); const bytes = await fs.readFile(file);
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    const ext = path.extname(route); const base = path.basename(route); const stem = path.basename(route, ext);
    const target = `/assets/tool-build/${stem}.${hash}${ext}`; const destination = path.join(root, target.slice(1));
    await fs.mkdir(path.dirname(destination), { recursive: true });
    try { await fs.writeFile(destination, bytes, { flag: 'wx' }); }
    catch (error) { if (error.code !== 'EEXIST') throw error; if (!(await fs.readFile(destination)).equals(bytes)) throw new Error('Fingerprint collision or corrupt tool asset'); }
    urls[route] = target;
    if (ext === '.js') { imports[route] = target; imports['/assets/tool-build/' + base] = target; }
  }
  return { urls, imports };
}
