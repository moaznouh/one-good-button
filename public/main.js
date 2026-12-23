const canHover = matchMedia('(hover: hover)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const details = [
  ['space',   'Space',   'Room around the word, with more at the sides than above.'],
  ['letters', 'Letters', 'A better typeface, a little heavier and a little tighter.'],
  ['colour',  'Colour',  'One deep green, and a word that is easy to read on it.'],
  ['corners', 'Corners', 'Normal round corners.'],
  ['light',   'Light',   'Lit from above: a bright top edge and a darker bottom.'],
  ['shadow',  'Shadow',  'Three shadows: a tight one underneath, two soft ones further out.'],
  ['hover',   'Hover',   canHover ? 'A soft light follows your pointer.' : 'A soft light lands where you touch.'],
  ['press',   'Press',   'It goes down when you press and comes back when you let go.'],
  ['answer',  'Answer',  'Press it and it tells you it worked, without changing size.'],
  ['sound',   'Sound',   'A deep tap, then two notes: it’s reserved.'],
];

const $ = (id) => document.getElementById(id);
const btn = $('btn'), note = $('note'), all = $('all'), said = $('said');
const isOn = (id) => btn.classList.contains(id);

/* ---------- sound: silent until its switch is on ---------- */
let ctx, desk, ringing;
function ready() {
  if (!isOn('sound')) return false;
  if (!ctx) { ctx = new AudioContext(); desk = mixer(ctx); }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}

/* Everything runs through one limiter, plus a short, quiet room. */
function mixer(ctx) {
  const dry = ctx.createGain(), room = ctx.createConvolver(), wet = ctx.createGain(), limit = ctx.createDynamicsCompressor();
  const length = ctx.sampleRate * 0.9, echo = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = echo.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < length; i++) {
      soft += (Math.random() * 2 - 1 - soft) * 0.25;
      d[i] = soft * (1 - i / length) ** 3;
    }
  }
  room.buffer = echo;
  wet.gain.value = 0.3;
  limit.threshold.value = -9;
  limit.ratio.value = 12;
  limit.attack.value = 0.002;
  limit.release.value = 0.12;
  dry.connect(limit);
  dry.connect(room).connect(wet).connect(limit);
  const master = ctx.createGain();
  master.gain.value = 0.58; // the limiter adds its own boost, so bring it back down
  limit.connect(master).connect(ctx.destination);
  return dry;
}

function tone(ctx, to, { type = 'sine', from, end = from, at, level, attack = 0.004, length }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(end, at + length * 0.5);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(level, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g).connect(to);
  o.start(at);
  o.stop(at + length);
}

/* Press: a deep thump. The triangle keeps it audible on small speakers. */
function thump(ctx, to, at) {
  tone(ctx, to, { from: 170, end: 58, at, level: 0.6, attack: 0.003, length: 0.24 });
  tone(ctx, to, { type: 'triangle', from: 320, end: 130, at, level: 0.26, attack: 0.002, length: 0.09 });
}

/* Reserved: two rising bell notes with a low note under the second. */
function bell(ctx, to, at) {
  const out = ctx.createGain();
  out.connect(to);
  const note = (pitch, at, level, length) => {
    [[0.5, 0.45, 0.8], [1, 1, 1], [1.003, 0.4, 0.9], [2, 0.3, 0.55], [3, 0.12, 0.3]].forEach(([times, share, last]) =>
      tone(ctx, out, { from: pitch * times, at, level: level * share, length: length * last }));
  };
  note(587.33, at, 0.2, 0.7);
  note(880, at + 0.14, 0.25, 2.4);
  tone(ctx, out, { from: 146.83, at: at + 0.14, level: 0.34, attack: 0.012, length: 1.3 });
  tone(ctx, out, { type: 'triangle', from: 293.66, at: at + 0.14, level: 0.14, attack: 0.012, length: 0.8 });
  return out;
}

const tapDown = () => { if (ready()) thump(ctx, desk, ctx.currentTime); };
const tapSwitch = () => { if (ready()) tone(ctx, desk, { from: 420, end: 230, at: ctx.currentTime, level: 0.08, attack: 0.002, length: 0.05 }); };
function chime() {
  if (!ready()) return;
  ringing?.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
  ringing = bell(ctx, desk, ctx.currentTime + 0.05);
}

/* ---------- switches ---------- */
const switches = details.map(([id, name, text]) => {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'sw';
  el.setAttribute('role', 'switch');
  el.innerHTML = `<i aria-hidden="true"></i>${name}`;
  el.onclick = () => {
    stopRun();
    set(id, !isOn(id));
    say(name, text);
    if (id === 'sound') chime(); else tapSwitch();
  };
  $('switches').append(el);
  return el;
});

/* Corners come in two steps: normal round, then smoothed. */
const canSmooth = CSS.supports('corner-shape', 'superellipse(2)');
let smoothing;
function smooth(on) {
  clearTimeout(smoothing);
  btn.classList.remove('smooth');
  if (on && canSmooth) smoothing = setTimeout(() => {
    btn.classList.add('smooth');
    if (note.dataset.now === 'Corners') say('Corners', 'Now smoothed, so you can\u2019t see where the curve starts.');
  }, 900);
}

function set(id, on) {
  if (id === 'corners' && on !== isOn(id)) smooth(on);
  btn.classList.toggle(id, on);
  if (id === 'answer' && !on) reset();
  refresh();
}
function refresh() {
  details.forEach(([id], i) => switches[i].setAttribute('aria-checked', isOn(id)));
  all.textContent = details.every(([id]) => isOn(id)) ? 'All off' : 'All on';
}
function say(name, text) {
  const b = document.createElement('b');
  b.textContent = name;
  note.replaceChildren(b, document.createElement('br'), text);
  note.dataset.now = name;
}

/* All on goes one by one, so you can watch the button change. */
let run;
const plain = (text) => { note.textContent = text; note.dataset.now = ''; };
const stopRun = () => { clearTimeout(run); run = 0; };
all.onclick = () => {
  stopRun();
  const on = all.textContent === 'All on';
  if (!on) {
    details.forEach(([id]) => set(id, false));
    plain('A plain button. Press it.');
    return;
  }
  const left = details.filter(([id]) => !isOn(id));
  const next = () => {
    const d = left.shift();
    if (!d) { run = 0; plain('All ten are on. Press it.'); return; }
    set(d[0], true);
    run = setTimeout(next, calm.matches ? 0 : d[0] === 'corners' && canSmooth ? 1700 : 260);
  };
  next();
};

/* ---------- the button ---------- */
const place = (e) => {
  const r = btn.getBoundingClientRect();
  btn.style.setProperty('--mx', `${e.clientX - r.left}px`);
  btn.style.setProperty('--my', `${e.clientY - r.top}px`);
};
const hold = () => { if (!btn.classList.contains('held')) { btn.classList.add('held'); tapDown(); } };
const release = () => { if (btn.classList.contains('held')) { btn.classList.remove('held'); } };

btn.addEventListener('pointerenter', (e) => { place(e); btn.classList.add('near'); });
btn.addEventListener('pointermove', place);
btn.addEventListener('pointerleave', () => { btn.classList.remove('near'); release(); });
btn.addEventListener('pointerdown', (e) => { if (e.button === 0) { place(e); hold(); } });
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
btn.addEventListener('keydown', (e) => { if (e.repeat) e.preventDefault(); else if (e.key === ' ' || e.key === 'Enter') hold(); });
btn.addEventListener('keyup', release);
btn.addEventListener('blur', release);

let back;
function reset() { clearTimeout(back); btn.classList.remove('yes'); said.textContent = ''; }
/* Each press adds the next detail. With all ten on, a press reserves. */
btn.addEventListener('click', () => {
  stopRun();
  const next = details.find(([id]) => !isOn(id));
  if (next) {
    set(next[0], true);
    say(next[1], next[2]);
    if (next[0] === 'press') { btn.classList.add('held'); setTimeout(release, 160); }
  }
  chime();
  if (!isOn('answer')) return;
  clearTimeout(back);
  btn.classList.add('yes');
  said.textContent = 'Reserved';
  back = setTimeout(reset, 1800);
});

refresh();
