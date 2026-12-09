// Silent screen capture of the walkthrough, timed from the table in ../SCRIPT.md.
// Usage: npm run capture                    (full-length, real timings, neutral theme -> out/neutral/)
//        BRAND=cisco npm run capture        (Cisco co-brand, light scheme -> out/cisco/)
//        FAST=1 npm run capture             (1.5s per screen, for checking the flow)
//        THEME=dark|light                   (color scheme override)
import { chromium } from 'playwright';
import { readFileSync, mkdirSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const pagePath = path.resolve(here, '..', 'index.html');
const BRAND = process.env.BRAND || '';
const out = path.join(here, 'out', BRAND || 'neutral');
const fast = process.env.FAST === '1';
const THEME = process.env.THEME || (BRAND === 'cisco' ? 'light' : 'dark');

// Parse "| 0 | `#s0` | Screen name | 0:25 | D |" rows. SCRIPT.md stays the single source of truth for timing.
const rows = readFileSync(path.resolve(here, '..', 'SCRIPT.md'), 'utf8')
  .split('\n')
  .map((l) => l.match(/^\|\s*(\d+)\s*\|\s*`#s\d+`\s*\|\s*(.+?)\s*\|\s*(\d+):(\d{2})\s*\|\s*(\w)\s*\|/))
  .filter(Boolean)
  .map((m) => ({ n: Number(m[1]), name: m[2], secs: Number(m[3]) * 60 + Number(m[4]), voice: m[5] }));
if (rows.length !== 11) throw new Error(`expected 11 screens in SCRIPT.md, found ${rows.length}`);

rmSync(out, { recursive: true, force: true });
mkdirSync(path.join(out, 'shots'), { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  colorScheme: THEME,
  recordVideo: { dir: out, size: { width: 1920, height: 1080 } },
});
// Presenter chrome off: personalization strip hidden, no "Personalize" button, no keyboard hint.
await ctx.addInitScript(() => {
  const s = document.createElement('style');
  s.textContent = '#who,#show,.nav .keys{display:none!important}';
  document.addEventListener('DOMContentLoaded', () => document.head.appendChild(s));
});
const page = await ctx.newPage();
const t0 = Date.now();
await page.goto(pathToFileURL(pagePath).href + (BRAND ? `?theme=${BRAND}` : '') + '#s0');
await page.waitForSelector('#panel h2');
await page.waitForTimeout(500);

const cues = [];
for (const r of rows) {
  if (r.n > 0) await page.keyboard.press('ArrowRight');
  const at = (Date.now() - t0) / 1000;
  cues.push({ screen: r.n, name: r.name, voice: r.voice, startSec: Number(at.toFixed(2)), holdSec: r.secs });
  await page.waitForTimeout(1100); // camera move is ~850ms; settle before the shot
  await page.screenshot({ path: path.join(out, 'shots', `${String(r.n).padStart(2, '0')}.png`) });
  const hold = fast ? 1500 : r.secs * 1000;
  await page.waitForTimeout(Math.max(0, hold - 1100));
}
// Final screen: click Copy once at the end, as the script says.
await page.click('#copy').catch(() => {});
await page.waitForTimeout(1200);

const video = page.video();
await ctx.close();
await browser.close();
renameSync(await video.path(), path.join(out, fast ? 'walkthrough-fast.webm' : 'walkthrough.webm'));
writeFileSync(path.join(out, 'cues.json'), JSON.stringify(cues, null, 2));
const total = rows.reduce((a, r) => a + r.secs, 0);
console.log(`screens: ${rows.length}, scripted length: ${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`);
console.log(cues.map((c) => `${String(c.screen).padStart(2)}  ${c.startSec.toFixed(1).padStart(6)}s  ${c.name}`).join('\n'));
