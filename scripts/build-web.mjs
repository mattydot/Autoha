// Copies the game (plain static files, no bundler) into www/ for Capacitor.
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
const out = 'www';
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const p of ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'src', 'vendor', 'icons', 'assets', 'fonts']) cpSync(p, `${out}/${p}`, { recursive: true });
// every file the game loads is listed in sw.js (FILES): fail the build if one of them did not make it
// into www/, so the app can never ship without something it needs (race tracks once went missing this way)
const sw = readFileSync('sw.js', 'utf8'), list = sw.slice(sw.indexOf('FILES = ['), sw.indexOf('];', sw.indexOf('FILES = [')));
const files = [...list.matchAll(/"([^"]+)"/g)].map((m) => m[1]).filter((f) => f !== './');
const missing = files.filter((f) => !existsSync(`${out}/${f}`));
if (missing.length) { console.error('missing from www/:\n  ' + missing.join('\n  ')); process.exit(1); }
console.log(`web build ready in www/ (${files.length} files checked)`);
