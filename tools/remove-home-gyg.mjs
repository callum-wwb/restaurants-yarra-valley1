import { readFileSync, writeFileSync } from 'node:fs';

const file = 'index.html';
let html = readFileSync(file, 'utf8');
html = html.replace(/<section class="gyg-section"[\s\S]*?<\/section>\s*(?=<section class="section">)/, '');
writeFileSync(file, html);
