import { readdirSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
const [store, output] = process.argv.slice(2);
let copied = 0;
for (const version of readdirSync(store, { withFileTypes: true })) {
  if (!version.isDirectory() || version.name === 'node_modules') continue;
  const modules = join(store, version.name, 'node_modules');
  let entries;
  try { entries = readdirSync(modules, { withFileTypes: true }); } catch { continue; }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
    const roots = entry.name.startsWith('@')
      ? readdirSync(join(modules, entry.name), { withFileTypes: true }).filter(x => x.isDirectory() && !x.isSymbolicLink()).map(x => join(modules, entry.name, x.name))
      : [join(modules, entry.name)];
    for (const root of roots) {
      for (const file of readdirSync(root, { withFileTypes: true })) {
        if (!file.isFile() || !/^(license|licence|copying|notice)(\.|$)/i.test(file.name)) continue;
        const dest = join(output, version.name);
        mkdirSync(dest, { recursive: true });
        copyFileSync(join(root, file.name), join(dest, file.name));
        copied++;
      }
    }
  }
}
if (!copied) throw new Error('No upstream licence files found');
console.log(`Collected ${copied} upstream licence files.`);
