// Clicks the button from plain to reserved in three browsers and reports what differs.
// node scripts/browsers.mjs [url] [browser]
// Set PLAYWRIGHT to a package.json next to an installed playwright-core if it isn't installed here.
import { createRequire } from 'module';
const pw = createRequire(process.env.PLAYWRIGHT || import.meta.url)('playwright-core');
import fs from 'fs'; import os from 'os'; import path from 'path';
const url = process.argv[2] || 'http://127.0.0.1:5322/';
const cache = os.homedir() + '/Library/Caches/ms-playwright';
const find = (name, rel) => fs.readdirSync(cache).filter((d) => d.startsWith(name + '-')).sort().reverse().map((d) => path.join(cache, d, rel)).find((f) => fs.existsSync(f));
const exe = { webkit: find('webkit', 'pw_run.sh'), firefox: find('firefox', 'firefox/Nightly.app/Contents/MacOS/firefox'), chromium: find('chromium', 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') };
for (const name of process.argv[3] ? [process.argv[3]] : ['chromium', 'webkit', 'firefox']) {
  let b;
  try { b = await pw[name].launch(); } catch { b = await pw[name].launch({ executablePath: exe[name] }); }
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto(url); await p.waitForTimeout(800);
  const box = async () => { const r = await p.locator('#btn').boundingBox(); return [Math.round(r.y + r.height / 2), Math.round(r.width)]; };
  const at = [await box()];
  for (let i = 0; i < 11; i++) { await p.locator('#btn').click(); await p.waitForTimeout(i === 3 ? 2200 : 700); at.push(await box()); }
  const info = await p.evaluate(() => { const s = getComputedStyle(btn); return { version: navigator.userAgent.split(' ').slice(-2).join(' '), cornerShape: CSS.supports('corner-shape', 'superellipse(2)'), bg: s.backgroundImage.slice(0, 60), audio: ctx && ctx.state, on: document.querySelectorAll('[aria-checked=true]').length, yes: btn.classList.contains('yes'), font: document.fonts.check('500 20px "General Sans"') }; });
  await p.screenshot({ path: `screenshots/${name}.png` });
  console.log(name, b.version(), JSON.stringify(info), 'centres', [...new Set(at.map((a) => a[0]))].join(), 'final widths', at.slice(-3).map((a) => a[1]).join(), 'errors', errors);
  await b.close();
}
