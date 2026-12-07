import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === '.git') continue;
    const file = join(dir, name);
    if (statSync(file).isDirectory()) walk(file);
    else if (file.endsWith('.html')) {
      const html = readFileSync(file, 'utf8').replaceAll('/_a/about.Cmscjc8c.css', '/_a/about.cmscjc8c.css');
      writeFileSync(file, html);
    }
  }
}
walk('.');
