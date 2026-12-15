import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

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

// Public chat is restricted to explicit demo/test conversations at build time.
const publicDemoChatIds = (process.env.PUBLIC_DEMO_CHAT_IDS || '')
  .split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
writeFileSync(new URL('../dist/js/deployment-config.js', import.meta.url),
  `window.INNOVATEX_PUBLIC_DEMO = true;\nwindow.INNOVATEX_PUBLIC_DEMO_CHAT_IDS = ${JSON.stringify(publicDemoChatIds)};\n`);

console.log(`Vercel static site built in dist/ (Firebase enabled; ${publicDemoChatIds.length} public demo chat IDs).`);
