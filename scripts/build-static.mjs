import { cpSync, mkdirSync, rmSync } from 'node:fs';

const output = new URL('../dist/', import.meta.url);
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });

for (const file of [
  'index.html',
  'ai-recognition.html',
  'orders.html',
  'inventory.html',
  'sales.html',
  'customers.html',
  'settings.html',
  'css',
  'js',
  'assets'
]) {
  cpSync(new URL(`../${file}`, import.meta.url), new URL(`../dist/${file}`, import.meta.url), { recursive: true });
}

console.log('Vercel static site built in dist/ (frontend files only).');
