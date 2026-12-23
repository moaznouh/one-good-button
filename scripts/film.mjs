// Films the page frame by frame: 1080x1350, 60 fps, with the page's own sounds rendered in sync.
// node scripts/film.mjs            the whole film -> recording/one-good-button.mp4
// node scripts/film.mjs --stills   only a few frames, to check the look
import { createRequire } from 'module';
import { spawn, execFileSync } from 'child_process';
import { createServer } from 'http';
import fs from 'fs'; import path from 'path';
const pw = createRequire(process.env.PLAYWRIGHT || import.meta.url)('playwright-core');
const root = path.resolve(new URL('..', import.meta.url).pathname), rec = path.join(root, 'recording');
const stills = process.argv.includes('--stills');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const server = createServer((q, r) => {
  const f = path.join(root, 'public', q.url === '/' ? 'index.html' : path.basename(q.url));
  if (!fs.existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
}).listen(0);
const FPS = 60, W = 540, H = 675;
const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
await page.clock.install({ time: 0 });
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.evaluate(() => document.fonts.ready);
await page.clock.pauseAt(60000);
await page.evaluate(() => {
  const c = document.createElement('div');
  c.id = 'cur';
  c.style.cssText = 'position:fixed;left:0;top:0;z-index:9;pointer-events:none;width:24px;height:24px;filter:drop-shadow(0 1px 2px rgb(0 0 0/.35))';
  c.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 2l15 11.200-6.700.9 3.900 7.300-3 1.600-3.800-7.400L4 20.500z" fill="#111" stroke="#fff" stroke-width="1.400" stroke-linejoin="round"/></svg>';
  document.body.append(c);
  const seen = new WeakSet();
  window.step = (ms) => document.getAnimations().forEach((a) => {
    if (!seen.has(a)) { seen.add(a); a.pause(); a.currentTime = 0; return; }
    const t = a.currentTime + ms;
    if (t >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = t;
  });
});

let ff;
if (!stills) {
  ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'png', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', path.join(rec, 'silent.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
}
let frame = 0, clock = 0, x = W + 30, y = 470;
const sounds = [];
const now = () => frame / FPS;
async function tick() {
  frame++;
  const due = Math.round(frame * 1000 / FPS) - clock;
  clock += due;
  await page.clock.runFor(due);
  await page.evaluate(([ms, x, y]) => { step(ms); document.getElementById('cur').style.transform = `translate(${x - 4}px,${y - 2}px)`; }, [1000 / FPS, x, y]);
  if (ff) { const png = await page.screenshot(); if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r)); }
}
const wait = async (s) => { for (let i = 0; i < Math.round(s * FPS); i++) await tick(); };
async function move(tx, ty, s) {
  const n = Math.round(s * FPS), sx = x, sy = y;
  for (let i = 1; i <= n; i++) {
    const k = i / n, e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
    x = sx + (tx - sx) * e; y = sy + (ty - sy) * e;
    await page.mouse.move(x, y); await tick();
  }
}
const still = async (n) => { if (stills) await page.screenshot({ path: path.join(root, 'screenshots', `film-${n}.png`) }); };
async function press() {
  const loud = await page.evaluate(() => isOn('sound'));
  await page.mouse.down(); if (loud) sounds.push(['thump', now()]);
  await wait(0.1);
  await page.mouse.up(); if (await page.evaluate(() => isOn('sound'))) sounds.push(['bell', now() + 0.05]);
}

const box = await page.locator('#btn').boundingBox();
const cx = W / 2 + 70, cy = box.y + box.height / 2 + 27;
await wait(0.7);
await still('0-plain');
await move(cx, cy, 0.9); await wait(0.25);
for (const [i, hold] of [1.3, 1.3, 1.3, 2.7, 1.4, 1.4, 0.3, 1.5, 1.9, 2.8].entries()) {
  await press();
  if (i === 3) { await wait(0.7); await still('1-round'); await wait(hold - 0.7); }
  else await wait(hold);
  if (i === 6) { await move(cx - 170, cy - 48, 0.8); await still('2-hover'); await move(cx + 45, cy - 40, 0.9); await move(cx, cy, 0.6); await wait(0.2); }
}
await press(); await wait(0.6); await still('3-end'); await wait(2.6);

const length = now();
const pcm = await page.evaluate(async ([sounds, length]) => {
  const off = new OfflineAudioContext(2, Math.ceil(48000 * length), 48000), to = mixer(off);
  sounds.forEach(([k, t]) => (k === 'thump' ? thump : bell)(off, to, t));
  const b = await off.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1), f = new Float32Array(l.length * 2);
  l.forEach((v, i) => { f[i * 2] = v; f[i * 2 + 1] = r[i]; });
  const u = new Uint8Array(f.buffer); let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
}, [sounds, length]);
console.log('length', length.toFixed(2), 'sounds', JSON.stringify(sounds.map(([k, t]) => [k, +t.toFixed(2)])));
await browser.close(); server.close();
if (ff) {
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  const raw = path.join(rec, 'sound.f32'), silent = path.join(rec, 'silent.mp4'), out = path.join(rec, 'one-good-button.mp4');
  fs.writeFileSync(raw, Buffer.from(pcm, 'base64'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', raw, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out]);
  fs.rmSync(raw); fs.rmSync(silent);
}
