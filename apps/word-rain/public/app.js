'use strict';
(() => {
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

const store = {
  get(k, d) { try { const v = localStorage.getItem('wordrain:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('wordrain:' + k, JSON.stringify(v)); } catch (e) {} }
};

/* =================== words =================== */
const WORDS = (`
rain drop mist fog dew wet sky sea air sun ray wind gust hail snow cold warm grey blue wave pond lake pool tide flow
drip drum beat hum tune song note key bell horn harp sing play echo glow dusk dawn moon star calm soft loud fast slow
deep high low time life home tree leaf root seed moss fern rose lily bird wing nest owl fox cat bee elk hen cup tea
jam pie bun egg salt milk corn rice bean soup cake gold iron jade ruby opal zinc wire rope knot sail boat ship dock
port road path lane town city park yard door gate wall roof room lamp bed rug map pen ink book page word line poem
tale myth hero king rook card game ball kite toy art clay silk wool coat hood boot shoe sock hat fan arm eye ear hand
foot face hair nose heart mind soul hope wish love kind brave bold wild free true near far open spin jump run walk
swim fly dive rise fall grow bloom melt cool heat gray dark pale mild damp fizz buzz ring sway drift flip tap zip
cloud storm flood river brook creek ocean shore beach coast splash shower spring autumn winter summer season breeze
misty rainy windy stormy cloudy sunny frost chill thaw swirl ripple puddle trickle stream torrent gutter window glass
pane cozy candle blanket pillow kettle cocoa coffee muffin cookie toast honey maple lemon ginger pepper basil cedar
willow maple birch aspen poplar meadow valley canyon island forest garden orchard harbor bridge tunnel castle tower
village market bakery studio library piano violin cello flute guitar banjo organ trumpet cymbal rhythm tempo chord
melody harmony octave treble sonata ballad lullaby chorus verse encore concert anthem opera jazz blues swing waltz
tango dance twirl glide float hover shimmer sparkle glisten gleam flicker twinkle whisper murmur rustle patter pitter
splatter drizzle sprinkle droplet raindrop dewdrop rainbow umbrella raincoat galoshes wellies overcast humid tropical
monsoon typhoon cyclone tempest thunder lightning downpour deluge cloudburst rainfall snowfall hailstone sleet
puddles gentle steady sudden quiet silent restless endless distant golden silver velvet crystal amber indigo violet
scarlet crimson emerald saffron coral ivory ebony pearl copper bronze marble granite pebble boulder sand dune desert
tundra glacier iceberg volcano meteor comet planet galaxy nebula cosmos orbit rocket signal beacon lantern compass
journey voyage harbor anchor paddle rudder captain sailor pirate island treasure riddle puzzle mystery secret legend
wonder magic dream sleep night evening morning noon today tomorrow always never maybe perhaps listen gather wander
ponder imagine create build craft paint sketch draw write read learn teach share smile laugh giggle chuckle blink
breathe relax pause resume gallop canter trot sprint dash bolt leap bounce tumble scatter shatter flutter tremble
keyboard typing letter sentence paragraph chapter story novel author poet artist singer drummer pianist composer
conductor orchestra symphony nocturne prelude fugue minuet serenade rhapsody overture crescendo staccato legato
allegro adagio andante vivace fortissimo pianissimo metronome tuning resonance vibration frequency acoustic
electric magnetic gravity balance courage patience kindness gratitude laughter sunshine moonlight starlight twilight
horizon skyline seaside riverbank waterfall rainforest thunderclap raincloud windswept weathervane barometer
forecast meteorology atmosphere condensation evaporation precipitation
`).trim().split(/\s+/).filter((w, i, a) => /^[a-z]+$/.test(w) && a.indexOf(w) === i);
const BY_LEN = {};
for (const w of WORDS) (BY_LEN[w.length] = BY_LEN[w.length] || []).push(w);

/* =================== music =================== */
const PCN = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const parse = (str, tr = 0) => str.trim().split(/\s+/).map(t => {
  const m = /^([A-G])(#|b)?(\d)$/.exec(t);
  return 12 * (+m[3] + 1) + PCN[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + tr;
});
const SONGS = [
  { id: 'ode', name: 'Ode to Joy', by: 'Ludwig van Beethoven · 1824', notes: parse(`
    E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4
    E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4 C4 C4
    D4 D4 E4 C4 D4 E4 F4 E4 C4 D4 E4 F4 E4 D4 C4 D4 G3
    E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4 C4 C4`, 12) },
  { id: 'elise', name: 'Für Elise', by: 'Ludwig van Beethoven · 1810', notes: parse(`
    E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5
    E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4
    B4 C5 D5 E5 G4 F5 E5 D5 F4 E5 D5 C5 E4 D5 C5 B4
    E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4`) },
  { id: 'twinkle', name: 'Twinkle Twinkle', by: 'French folk tune · 1761', notes: parse(`
    C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4
    G4 G4 F4 F4 E4 E4 D4 G4 G4 F4 F4 E4 E4 D4
    C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4`, 12) },
  { id: 'jacques', name: 'Frère Jacques', by: 'French round · 18th century', notes: parse(`
    C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4 E4 F4 G4
    G4 A4 G4 F4 E4 C4 G4 A4 G4 F4 E4 C4 C4 G3 C4 C4 G3 C4`, 12) },
  { id: 'greensleeves', name: 'Greensleeves', by: 'English folk song · 1580', notes: parse(`
    A4 C5 D5 E5 F5 E5 D5 B4 G4 A4 B4 C5 A4 A4 G#4 A4 B4 G#4 E4
    A4 C5 D5 E5 F5 E5 D5 B4 G4 A4 B4 C5 B4 A4 G#4 F#4 G#4 A4 A4
    G5 G5 F#5 E5 D5 B4 G4 A4 B4 C5 A4 A4 G#4 A4 B4 G#4 E4
    G5 G5 F#5 E5 D5 B4 G4 A4 B4 C5 B4 A4 G#4 F#4 G#4 A4 A4`) },
  { id: 'canon', name: 'Canon', by: 'Johann Pachelbel · c. 1680', notes: parse(`
    E5 D5 C5 B4 A4 G4 A4 B4 C5 B4 A4 G4 F4 E4 F4 D4
    C4 E4 G4 F4 E4 C4 E4 D4 C4 A4 G4 F4 G4 E4 D4 G4
    E4 G4 C5 B4 A4 C5 B4 A4 G4 A4 B4 C5 D5 E5 F5 D5
    E5 C5 D5 B4 C5 E5 G5 G4 A4 F4 G4 E4 C4 C5 B4 C5`) },
  { id: 'improv', name: 'Improvise', by: 'your own letters · C pentatonic', notes: null },
];
const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
const CHORDS = [
  { n: 'C', pcs: [0, 4, 7], w: 5 }, { n: 'F', pcs: [5, 9, 0], w: 4 }, { n: 'G', pcs: [7, 11, 2], w: 4 },
  { n: 'Am', pcs: [9, 0, 4], w: 4 }, { n: 'Dm', pcs: [2, 5, 9], w: 2.5 }, { n: 'Em', pcs: [4, 7, 11], w: 2 },
  { n: 'E', pcs: [4, 8, 11], w: 3 }, { n: 'D', pcs: [2, 6, 9], w: 1.5 }, { n: 'B', pcs: [11, 3, 6], w: 1 },
];
const noteHue = m => (190 + ((m % 12) * 7 * 23) % 150);   // aqua → violet → pink, per pitch class

/* =================== audio =================== */
let AC = null, master, bus, comp, dryG, revSend, delay, rainGain, rumbleGain;
let muted = !!store.get('muted', false);

function impulse(sec) {
  const rate = AC.sampleRate, len = Math.floor(rate * sec), buf = AC.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      lp += ((Math.random() * 2 - 1) - lp) * (.3 + .4 * (1 - t));
      d[i] = lp * Math.pow(1 - t, 2.6) * (1 - Math.exp(-i / (rate * .005)));
    }
  }
  return buf;
}
function noiseBuffer(sec) {
  const b = AC.createBuffer(1, Math.floor(AC.sampleRate * sec), AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function connectBus(g) { g.connect(dryG); g.connect(revSend); g.connect(delay); }

function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  try {
    AC = new C();
    comp = AC.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 16; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .25;
    master = AC.createGain(); master.gain.value = muted ? 0 : .9;
    comp.connect(master); master.connect(AC.destination);
    dryG = AC.createGain(); dryG.gain.value = .85; dryG.connect(comp);
    revSend = AC.createGain(); revSend.gain.value = .38;
    const conv = AC.createConvolver(); conv.buffer = impulse(3.2);
    const tone = AC.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 4800;
    revSend.connect(conv); conv.connect(tone); tone.connect(comp);
    // a soft dripping echo
    delay = AC.createDelay(1); delay.delayTime.value = .31;
    const fb = AC.createGain(); fb.gain.value = .28;
    const dlp = AC.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2400;
    const dOut = AC.createGain(); dOut.gain.value = .16;
    delay.connect(dlp); dlp.connect(fb); fb.connect(delay); dlp.connect(dOut); dOut.connect(comp);
    bus = AC.createGain(); connectBus(bus);
    // rain ambience: looped noise, band-limited
    const src = AC.createBufferSource(); src.buffer = noiseBuffer(3); src.loop = true;
    const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
    rainGain = AC.createGain(); rainGain.gain.value = 0;
    src.connect(hp); hp.connect(lp); lp.connect(rainGain); rainGain.connect(master);
    const rlp = AC.createBiquadFilter(); rlp.type = 'lowpass'; rlp.frequency.value = 160;
    rumbleGain = AC.createGain(); rumbleGain.gain.value = 0;
    src.connect(rlp); rlp.connect(rumbleGain); rumbleGain.connect(master);
    src.start();
  } catch (e) { AC = null; }
}

const PARTIALS = [[1, 1, 0], [2, .42, -3], [3, .2, 2], [4, .11, -4], [5, .06, 1], [6, .035, 0]];
let hammerBuf = null;
function piano(m, vel = .8, when = 0, dest = bus) {
  if (!AC) return;
  const t = Math.max(AC.currentTime, when || 0);
  const f = 440 * Math.pow(2, (m - 69) / 12);
  const decay = clamp(3.2 - (m - 48) / 36 * 1.8, 1.2, 3.4);
  const out = AC.createGain();
  const peak = .24 * vel;
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(peak, t + .004);
  out.gain.setTargetAtTime(peak * .5, t + .004, .09);
  out.gain.setTargetAtTime(0, t + .14, decay / 4);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .5;
  lp.frequency.setValueAtTime(Math.min(13000, f * (10 + vel * 8)), t);
  lp.frequency.setTargetAtTime(Math.max(700, f * 3), t + .01, .3);
  const stopAt = t + decay * 1.3;
  for (const [h, a, cents] of PARTIALS) {
    const fr = f * h * Math.pow(2, cents / 1200) * (1 + .0004 * h * h);
    if (fr > 16000) continue;
    const o = AC.createOscillator(); o.type = 'sine'; o.frequency.value = fr;
    const g = AC.createGain();
    g.gain.setValueAtTime(a, t);
    g.gain.setTargetAtTime(a * .2, t + .02, decay / (1.5 + h));
    o.connect(g); g.connect(lp); o.start(t); o.stop(stopAt);
  }
  if (!hammerBuf) {
    hammerBuf = AC.createBuffer(1, Math.floor(AC.sampleRate * .03), AC.sampleRate);
    const d = hammerBuf.getChannelData(0);
    for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / d.length, 3);
  }
  const ns = AC.createBufferSource(); ns.buffer = hammerBuf;
  const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = clamp(f * 5, 900, 5000); bp.Q.value = .9;
  const ng = AC.createGain(); ng.gain.value = .1 * vel;
  ns.connect(bp); bp.connect(ng); ng.connect(out); ns.start(t);
  lp.connect(out); out.connect(dest);
}

function pad(notes, when = 0, dest = bus, vel = 1) {
  if (!AC) return;
  const t = Math.max(AC.currentTime, when || 0);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
  const out = AC.createGain(); out.gain.value = vel;
  lp.connect(out); out.connect(dest);
  notes.forEach((m, i) => {
    const f = 440 * Math.pow(2, (m - 69) / 12);
    const g = AC.createGain();
    const peak = i === 0 ? .1 : .045;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + .05 + i * .015);
    g.gain.setTargetAtTime(0, t + .25, .7);
    for (const [type, det] of [['triangle', -5], ['sine', 6]]) {
      const o = AC.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det;
      o.connect(g); o.start(t); o.stop(t + 3.5);
    }
    g.connect(lp);
  });
}

function thunk() {
  if (!AC) return;
  const t = AC.currentTime;
  const o = AC.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(52, t + .14);
  const g = AC.createGain(); g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.001, t + .2);
  o.connect(g); g.connect(dryG); o.start(t); o.stop(t + .22);
  const n = AC.createBufferSource(); n.buffer = noiseBuffer(.1);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
  const ng = AC.createGain(); ng.gain.setValueAtTime(.16, t); ng.gain.exponentialRampToValueAtTime(.001, t + .09);
  n.connect(lp); lp.connect(ng); ng.connect(dryG); n.start(t);
}

function thunder(strength = 1, delaySec = 0) {
  if (!AC) return;
  const t = AC.currentTime + delaySec;
  const n = AC.createBufferSource(); n.buffer = noiseBuffer(3.2);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(90, t + 2.4);
  const g = AC.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.55 * strength, t + .06);
  g.gain.setTargetAtTime(.25 * strength, t + .08, .2);
  g.gain.setTargetAtTime(0, t + .6, .7);
  n.connect(lp); lp.connect(g); g.connect(comp); g.connect(revSend); n.start(t); n.stop(t + 3.2);
}

function gliss() {
  if (!AC) return;
  const t = AC.currentTime;
  PENTA.forEach((m, i) => piano(m, .55, t + i * .045));
  pad([36, 60, 64, 67, 72], t + .1, bus, .9);
}

function setMuted(v) {
  muted = v; store.set('muted', v);
  $('#mute').setAttribute('aria-pressed', String(v));
  $('#mute').setAttribute('aria-label', v ? 'Unmute sound' : 'Mute sound');
  if (AC) master.gain.setTargetAtTime(v ? 0 : .9, AC.currentTime, .05);
}

/* =================== state =================== */
const cv = $('#stage'), ctx = cv.getContext('2d');
let W = 0, H = 0, dpr = 1, kbH = 110, groundY = 600, puddleH = 26, fontPx = 22;
const KB = { low: 48, high: 84, keys: {} };
const keyGlow = new Map();     // midi → {v, hue}
const beams = new Map();

let songIdx = Math.max(0, SONGS.findIndex(s => s.id === store.get('tune', 'ode')));
const hashTune = (/tune=([a-z]+)/.exec(location.hash) || [])[1];
if (hashTune && SONGS.some(s => s.id === hashTune)) songIdx = SONGS.findIndex(s => s.id === hashTune);

const S = {
  mode: 'intro', words: [], target: null, particles: [], ripples: [], recent: [],
  score: 0, best: store.get('best', 0), combo: 0, maxCombo: 0, correct: 0, wrong: 0, cleared: 0, lives: 5,
  skill: 0, I: .12, stage: 0, maxStage: 0, spawnT: 0, t: 0, clock: 0, hits: [], wpm: 0,
  melodyIdx: 0, impIdx: 4, lastNote: 60, lastChord: null, rec: [],
  topY: 0, shake: 0, flash: 0, bolt: null, boltT: 10, ghostT: 0, sunT: 0,
};
const LIVES = 5;
const STAGES = ['Drizzle', 'Shower', 'Downpour', 'Thunderstorm', 'Monsoon'];
const STAGE_LINES = ['', 'A shower rolls in', 'It\'s pouring now', 'Thunderstorm overhead', 'Monsoon! Hold on'];
const stageOf = I => I < .2 ? 0 : I < .4 ? 1 : I < .6 ? 2 : I < .8 ? 3 : 4;
const fallTime = I => I <= 1 ? lerp(12.5, 3.8, I) : Math.max(3, 3.8 - (I - 1) * 6);
const spawnGap = I => lerp(1.4, .65, Math.min(I, 1.1));

/* =================== layout =================== */
let bgCanvas = null, cloudCanvas = [];
function resize() {
  const vv = window.visualViewport;
  W = window.innerWidth;
  H = Math.round(vv ? vv.height : window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  cv.style.top = (vv ? vv.offsetTop : 0) + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const mobile = W < 760;
  kbH = Math.round(clamp(H * .15, mobile ? 64 : 84, 130));
  puddleH = mobile ? 18 : 26;
  groundY = H - kbH - puddleH;
  fontPx = mobile ? 17 : 22;
  FONT = `700 ${fontPx}px ${ROUND}`;
  document.documentElement.style.setProperty('--kb', (kbH + puddleH) + 'px');
  document.documentElement.style.setProperty('--vvh', H + 'px');
  layoutKeys();
  buildBackground();
  S.topY = hudBottom();
  for (const w of S.words) measureWord(w);
}
function hudBottom() {
  let b = 0;
  for (const el of document.querySelectorAll('.brand, .storm, .stats')) {
    const r = el.getBoundingClientRect();
    if (r.height) b = Math.max(b, r.bottom);
  }
  return Math.min(b + 10, groundY * .35);
}
function layoutKeys() {
  KB.low = W >= 900 ? 48 : 60; KB.high = 84; KB.keys = {};
  const whites = [], blacks = [];
  for (let m = KB.low; m <= KB.high; m++) ([1, 3, 6, 8, 10].includes(m % 12) ? blacks : whites).push(m);
  const ww = W / whites.length;
  whites.forEach((m, i) => KB.keys[m] = { x: i * ww, w: ww, black: false });
  blacks.forEach(m => { const l = KB.keys[m - 1]; KB.keys[m] = { x: l.x + ww * .68, w: ww * .64, black: true }; });
  KB.ww = ww;
}
function buildBackground() {
  bgCanvas = document.createElement('canvas');
  bgCanvas.width = Math.max(1, Math.round(W * dpr)); bgCanvas.height = Math.max(1, Math.round(H * dpr));
  const b = bgCanvas.getContext('2d'); b.scale(dpr, dpr);
  const g = b.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#070b1c'); g.addColorStop(.45, '#0e1636'); g.addColorStop(1, '#1a2452');
  b.fillStyle = g; b.fillRect(0, 0, W, H);
  // faint distant city/hill silhouette above the puddle
  b.fillStyle = 'rgba(8,12,30,.55)';
  b.beginPath(); b.moveTo(0, groundY);
  for (let x = 0; x <= W; x += 24) b.lineTo(x, groundY - 14 - Math.abs(Math.sin(x * .013) * 22 + Math.sin(x * .041) * 9));
  b.lineTo(W, groundY); b.fill();
  cloudCanvas = [0, 1].map(layer => {
    const c = document.createElement('canvas');
    const cw = Math.round(W * 1.0), ch = 280;
    c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr);
    const x = c.getContext('2d'); x.scale(dpr, dpr);
    let seed = layer ? 7 : 3;
    const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 26; i++) {
      const cx = r() * cw, cy = 20 + r() * (layer ? 90 : 60), rad = 50 + r() * 110;
      for (const off of [0, cw, -cw]) {
        const gr = x.createRadialGradient(cx + off, cy, 0, cx + off, cy, rad);
        const a = layer ? .22 : .3;
        gr.addColorStop(0, `rgba(${layer ? '52,66,120' : '34,44,88'},${a})`);
        gr.addColorStop(1, 'rgba(30,40,80,0)');
        x.fillStyle = gr; x.fillRect(cx + off - rad, cy - rad, rad * 2, rad * 2);
      }
    }
    // fade the bottom edge so the cloud band never shows a hard line
    x.globalCompositeOperation = 'destination-out';
    const fade = x.createLinearGradient(0, ch - 130, 0, ch);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    x.fillStyle = fade; x.fillRect(0, ch - 130, cw, 130);
    c.cw = cw;
    return c;
  });
}

/* =================== rain particles =================== */
const RAIN = [];
for (let i = 0; i < 520; i++) RAIN.push({ x: Math.random(), y: Math.random(), l: rand(.6, 1.4), s: rand(.7, 1.3) });

/* =================== words =================== */
let FONT = '';
function measureWord(w) {
  ctx.font = FONT;
  w.offs = [0];
  for (let i = 1; i <= w.text.length; i++) w.offs.push(ctx.measureText(w.text.slice(0, i)).width);
  w.tw = w.offs[w.offs.length - 1];
  w.w = w.tw + fontPx * 1.3;
  w.h = fontPx * 1.75;
}
function pickWord(minL, maxL) {
  const used = new Set(S.words.map(w => w.text[0]));
  for (let tries = 0; tries < 60; tries++) {
    const L = Math.floor(rand(minL, maxL + 1));
    const pool = BY_LEN[L]; if (!pool) continue;
    const c = pool[Math.random() * pool.length | 0];
    if (used.has(c[0]) && tries < 45) continue;
    if (S.recent.includes(c) && tries < 50) continue;
    return c;
  }
  return WORDS[Math.random() * WORDS.length | 0];
}
function spawn(I, golden = false) {
  const minL = Math.min(7, 3 + Math.floor(I * 3.4));
  const maxL = Math.min(13, 4 + Math.floor(I * 7.5));
  const text = golden ? pickWord(5, 8) : pickWord(minL, maxL);
  S.recent.push(text); if (S.recent.length > 40) S.recent.shift();
  const w = { text, typed: 0, y: S.topY + fontPx * .9, golden, jolt: 0, phase: Math.random() * 6.28, born: S.t };
  measureWord(w);
  const pad = 14, lo = pad + w.w / 2, hi = Math.max(lo, W - pad - w.w / 2);
  let best = lo, bestD = -1;
  for (let i = 0; i < 14; i++) {
    const x = rand(lo, hi);
    let d = 1e9;
    for (const o of S.words) if (o.y < S.topY + (groundY - S.topY) * .45) d = Math.min(d, Math.abs(o.x - x) - (o.w + w.w) / 2 + (o.y - S.topY) / (groundY - S.topY) * 300);
    if (d > bestD) { bestD = d; best = x; }
  }
  w.x = best;
  w.speed = (groundY - S.topY) / fallTime(I) * rand(.88, 1.12) * (golden ? .8 : 1);
  S.words.push(w);
  return w;
}

/* =================== melody =================== */
function song() { return SONGS[songIdx]; }
function nextNote(ch) {
  const sg = song();
  if (sg.notes) {
    const m = sg.notes[S.melodyIdx % sg.notes.length];
    S.melodyIdx++;
    if (S.melodyIdx % sg.notes.length === 0 && S.mode === 'play') setTimeout(() => banner('Da capo', sg.name + ' · from the top'), 250);
    return m;
  }
  const c = ch.charCodeAt(0) - 97;
  let step = 'aeiou'.includes(ch) ? (c % 2 ? 2 : -2) : [1, -1, 1, 0, -1, 2, -1][c % 7];
  if (S.impIdx + step < 0 || S.impIdx + step >= PENTA.length) step = -step;
  S.impIdx = clamp(S.impIdx + step, 0, PENTA.length - 1);
  if (S.impIdx > 8 && Math.random() < .3) S.impIdx--;
  if (S.impIdx < 2 && Math.random() < .3) S.impIdx++;
  return PENTA[S.impIdx];
}
function harmonize(m) {
  const pc = m % 12;
  const cands = CHORDS.filter(c => c.pcs.includes(pc)).map(c => ({ c, w: c.w * (S.lastChord === c ? .35 : 1) }));
  if (!cands.length) return null;
  let r = Math.random() * cands.reduce((a, b) => a + b.w, 0);
  let pick = cands[0].c;
  for (const k of cands) { r -= k.w; if (r <= 0) { pick = k.c; break; } }
  S.lastChord = pick;
  const tri = pick.pcs.map(p => { let x = 48 + p; if (x < 52) x += 12; return x; }).sort((a, b) => a - b);
  return [36 + pick.pcs[0], ...tri];
}
function lightKey(m, v = 1) {
  keyGlow.set(m, { v: Math.max(v, (keyGlow.get(m) || { v: 0 }).v), hue: noteHue(m) });
  if (v >= .9) beams.set(m, 1);
}

/* =================== game flow =================== */
function resetGame() {
  Object.assign(S, {
    words: [], target: null, particles: [], score: 0, combo: 0, maxCombo: 0, correct: 0, wrong: 0, cleared: 0,
    lives: LIVES, skill: 0, I: .1, stage: 0, maxStage: 0, spawnT: .05, clock: 0, hits: [], wpm: 0,
    melodyIdx: 0, impIdx: 4, lastChord: null, rec: [], sunT: 0, peakWpm: 0, boltT: 8,
  });
}
function start() {
  initAudio(); hideToast(); stopReplay();
  resetGame();
  S.mode = 'play';
  $('#intro').hidden = true; $('#over').hidden = true; $('#pause').hidden = true;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (isTouch) focusGhost();
  renderUmbrellas(); updateHUD(true);
  banner('Here comes the rain', song().name);
}
function togglePause(force) {
  if (S.mode === 'play' && force !== false) {
    S.mode = 'paused'; $('#pause').hidden = false; $('#resumeBtn').focus({ preventScroll: true });
  } else if (S.mode === 'paused' && force !== true) {
    S.mode = 'play'; $('#pause').hidden = true;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (isTouch) focusGhost();
  }
}
function gameOver() {
  S.mode = 'over';
  for (const w of S.words) splash(w.x, w.y, 'rgba(143,184,255,', 8);
  S.words = []; S.target = null;
  const best = S.score > S.best;
  if (best) { S.best = S.score; store.set('best', S.best); }
  $('#finalScore').textContent = S.score.toLocaleString();
  $('#newBest').hidden = !best || S.score === 0;
  $('#overTitle').textContent = `You weathered ${/^[AEIOU]/.test(STAGES[S.maxStage]) ? 'an' : 'a'} ${STAGES[S.maxStage]}`;
  $('#fWpm').textContent = Math.round(S.peakWpm || S.wpm);
  $('#fAcc').textContent = accuracy() + '%';
  $('#fWords').textContent = S.cleared;
  $('#fCombo').textContent = S.maxCombo;
  const notes = S.rec.filter(e => e.m).length;
  $('#rollLabel').textContent = `Your melody · ${notes} note${notes === 1 ? '' : 's'} of ${song().name}`;
  $('#listenBtn').disabled = notes === 0;
  $('#over').hidden = false;
  requestAnimationFrame(() => drawRoll(-1));
  $('#againBtn').focus({ preventScroll: true });
  if (isTouch) $('#ghost').blur();
  thunder(1);
}
const accuracy = () => S.correct + S.wrong ? Math.round(S.correct / (S.correct + S.wrong) * 100) : 100;

function onChar(ch) {
  if (S.mode !== 'play') return;
  let w = S.target;
  if (!w) {
    let cand = null;
    for (const o of S.words) if (o.text[0] === ch && (!cand || o.y > cand.y)) cand = o;
    if (!cand) return wrongKey(null);
    w = S.target = cand;
  }
  if (w.text[w.typed] === ch) {
    w.typed++;
    correctKey(w, ch);
    if (w.typed === w.text.length) clearWord(w);
  } else wrongKey(w);
}
function correctKey(w, ch) {
  S.correct++; S.hits.push(S.clock);
  const m = nextNote(ch);
  S.lastNote = m;
  const vel = clamp(.62 + Math.min(S.combo, 30) * .008 + Math.random() * .08, .5, .95);
  piano(m, vel);
  lightKey(m, 1);
  S.rec.push({ t: S.clock, m });
  if (S.rec.length > 4000) S.rec.shift();
  const i = w.typed - 1;
  const lx = w.x - w.tw / 2 + (w.offs[i] + w.offs[i + 1]) / 2;
  S.particles.push({ kind: 'char', text: ch, x: lx, y: w.y, vx: rand(-14, 14), vy: -46, life: .5, max: .5, hue: noteHue(m) });
  updateHUD();
}
function clearWord(w) {
  S.words.splice(S.words.indexOf(w), 1);
  S.target = null;
  S.cleared++; S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
  const stageMul = 1 + S.stage * .25;
  const comboMul = 1 + Math.min(4, Math.floor(S.combo / 5) * .5);
  const pts = Math.round(w.text.length * 10 * comboMul * stageMul * (w.golden ? 3 : 1));
  S.score += pts;
  const early = 1 - clamp((w.y - S.topY) / (groundY - S.topY), 0, 1);
  S.skill = clamp(S.skill + 1.6 + w.text.length * .22 + early * 1.8, 0, 110);
  const chord = harmonize(S.lastNote);
  if (chord) {
    pad(chord, AC ? AC.currentTime + .03 : 0);
    chord.forEach(m => lightKey(m, .55));
    S.rec.push({ t: S.clock + .03, chord });
  }
  splash(w.x, w.y, w.golden ? 'rgba(255,210,122,' : 'rgba(110,231,240,', 16);
  S.particles.push({ kind: 'score', text: '+' + pts, x: w.x, y: w.y - 8, vx: 0, vy: -46, life: 1.1, max: 1.1, gold: w.golden || comboMul > 1 });
  if (w.golden) {
    gliss(); S.sunT = 1.4;
    for (const o of S.words) { S.score += Math.round(o.text.length * 5 * stageMul); splash(o.x, o.y, 'rgba(255,210,122,', 10); }
    S.cleared += S.words.length; S.words = [];
    banner('Sunbreak!', 'the sky clears for a moment');
  }
  updateHUD(true);
}
function wrongKey(w) {
  S.wrong++;
  if (S.combo >= 10) S.particles.push({ kind: 'score', text: 'combo lost', x: W / 2, y: groundY - 40, vx: 0, vy: -30, life: 1, max: 1, bad: true });
  S.combo = 0;
  S.skill = clamp(S.skill - .6, 0, 110);
  thunk();
  if (w) w.jolt = 1;
  if (!reduce) S.shake = Math.max(S.shake, .35);
  updateHUD();
}
function miss(w) {
  S.words.splice(S.words.indexOf(w), 1);
  if (S.target === w) S.target = null;
  S.lives--; S.combo = 0;
  S.skill = clamp(S.skill - 9, 0, 110);
  splash(w.x, groundY, 'rgba(255,122,138,', 18);
  S.ripples.push({ x: w.x, y: groundY + puddleH * .5, r: 4, life: 1.4, max: 1.4, bad: true });
  S.flash = .6;
  if (!reduce) S.shake = 1;
  thunder(.55);
  const icons = $('#umbrellas').children, lost = icons[S.lives];
  if (lost) { lost.classList.add('gone'); }
  updateHUD(true);
  if (S.lives <= 0) gameOver();
}
function release() {
  if (S.target) { S.target.typed = 0; S.target = null; }
}
function splash(x, y, rgba, n) {
  for (let i = 0; i < n; i++) {
    const a = rand(-Math.PI * .95, -Math.PI * .05);
    const sp = rand(60, 220);
    S.particles.push({ kind: 'drop', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(.5, 1), max: 1, c: rgba, r: rand(1.4, 3) });
  }
  S.ripples.push({ x, y: groundY + puddleH * rand(.3, .8), r: 3, life: 1, max: 1 });
}

/* =================== HUD =================== */
let lastHud = {};
function updateHUD(force) {
  const set = (id, v) => { if (lastHud[id] !== v || force) { lastHud[id] = v; $(id).textContent = v; } };
  const sc = S.score.toLocaleString();
  if (lastHud['#score'] !== sc) { set('#score', sc); const e = $('#score'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  set('#wpm', String(Math.round(S.wpm)));
  set('#acc', accuracy() + '%');
  set('#combo', S.combo >= 5 ? `${S.combo}×` : String(S.combo));
  $('#combo').classList.toggle('hot', S.combo >= 5);
  const sg = song();
  set('#tuneName', sg.name);
  $('#tuneBar').style.width = sg.notes ? ((S.melodyIdx % sg.notes.length) / sg.notes.length * 100) + '%' : Math.min(100, S.correct % 64 / 64 * 100) + '%';
  set('#stageName', STAGES[S.stage]);
  set('#lvl', 'Lv ' + (1 + Math.floor(clamp(S.I, 0, 1.1) * 9)));
  $('#meter').style.width = clamp(S.I * 100, 4, 100) + '%';
  $('#umbrellas').setAttribute('aria-label', `${S.lives} umbrella${S.lives === 1 ? '' : 's'} left`);
}
function renderUmbrellas() {
  const box = $('#umbrellas'); box.innerHTML = '';
  for (let i = 0; i < LIVES; i++) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<use href="#umbrella"/>';
    if (i >= S.lives) s.classList.add('gone');
    box.appendChild(s);
  }
}
let bannerTimer = 0;
function banner(title, sub) {
  const b = $('#banner');
  b.innerHTML = '';
  if (sub) { const s = document.createElement('small'); s.textContent = sub; b.appendChild(s); }
  b.appendChild(document.createTextNode(title));
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('show'), 2500);
}
function hideToast() { $('#toast').classList.add('hide'); }

/* =================== update =================== */
function update(dt) {
  S.t += dt;
  const playing = S.mode === 'play';
  if (S.mode === 'paused') return;

  if (playing) {
    S.clock += dt;
    while (S.hits.length && S.hits[0] < S.clock - 12) S.hits.shift();
    const win = clamp(S.clock, 5, 12);
    S.wpm = S.hits.length / 5 / (win / 60);
    if (S.clock > 8) S.peakWpm = Math.max(S.peakWpm || 0, S.wpm);
    const skillI = S.skill / 100, wpmI = clamp((S.wpm - 12) / 88, 0, 1);
    const target = clamp(.04 + .6 * skillI + .4 * wpmI, 0, 1.1);
    S.I += (target - S.I) * Math.min(1, dt * .2);
    const st = stageOf(S.I);
    if (st > S.stage) {
      if (st > S.maxStage) { banner(STAGE_LINES[st], 'storm level up'); thunder(.8, .2); $('.storm').classList.remove('bump'); void $('.storm').offsetWidth; $('.storm').classList.add('bump'); }
      S.maxStage = Math.max(S.maxStage, st);
    }
    S.stage = st;
    S.hudT = (S.hudT || 0) - dt;
    if (S.hudT <= 0) { S.hudT = .4; updateHUD(); }
  } else {
    // intro / over: a gentle drizzle
    S.I += ((S.mode === 'intro' ? .14 : .08) - S.I) * Math.min(1, dt * .5);
  }

  // spawn
  if (playing || S.mode === 'intro') {
    S.spawnT -= dt;
    const cap = playing ? 12 : 5;
    if (S.spawnT <= 0 && S.words.length < cap) {
      const golden = playing && S.I > .25 && !S.words.some(w => w.golden) && Math.random() < .045;
      spawn(playing ? S.I : .12, golden);
      S.spawnT = spawnGap(playing ? S.I : .3) * rand(.8, 1.2);
    }
    if (playing && S.words.length < 3 + Math.floor(S.I * 3)) S.spawnT = Math.min(S.spawnT, S.words.length ? .15 : .05);
  }

  // words
  for (let i = S.words.length - 1; i >= 0; i--) {
    const w = S.words[i];
    w.y += w.speed * dt;
    w.jolt = Math.max(0, w.jolt - dt * 4);
    if (w.y >= groundY - w.h * .3) {
      if (playing) miss(w);
      else { splash(w.x, groundY, 'rgba(143,184,255,', 6); S.words.splice(i, 1); }
    }
  }

  // intro ghost typist (silent)
  if (S.mode === 'intro') {
    S.ghostT -= dt;
    if (S.ghostT <= 0) {
      S.ghostT = rand(.11, .2);
      let w = S.target;
      if (!w) { for (const o of S.words) if (o.y > groundY * .22 && (!w || o.y > w.y)) w = o; S.target = w; }
      if (w) {
        w.typed++;
        const m = nextNote(w.text[w.typed - 1]);
        S.lastNote = m; lightKey(m, 1);
        const i = w.typed - 1, lx = w.x - w.tw / 2 + (w.offs[i] + w.offs[i + 1]) / 2;
        S.particles.push({ kind: 'char', text: w.text[i], x: lx, y: w.y, vx: rand(-14, 14), vy: -46, life: .5, max: .5, hue: noteHue(m) });
        if (w.typed >= w.text.length) {
          S.words.splice(S.words.indexOf(w), 1); S.target = null;
          const ch = harmonize(m); if (ch) ch.forEach(n => lightKey(n, .55));
          splash(w.x, w.y, 'rgba(110,231,240,', 12);
          S.ghostT = rand(.4, .9);
        }
      }
    }
  }

  // lightning in heavy weather
  if (S.stage >= 3 && playing) {
    S.boltT -= dt;
    if (S.boltT <= 0) {
      S.boltT = rand(6, 14);
      if (!reduce) { S.bolt = makeBolt(); S.flash = Math.max(S.flash, .5); }
      thunder(.7, rand(.3, .9));
    }
  }
  if (S.bolt) { S.bolt.life -= dt; if (S.bolt.life <= 0) S.bolt = null; }
  S.flash = Math.max(0, S.flash - dt * 2.2);
  S.shake = Math.max(0, S.shake - dt * 3);
  S.sunT = Math.max(0, S.sunT - dt);

  // particles
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const p = S.particles[i];
    p.life -= dt;
    if (p.life <= 0) { S.particles.splice(i, 1); continue; }
    if (p.kind === 'drop') { p.vy += 520 * dt; if (p.y > groundY + puddleH * .6 && p.vy > 0) { p.life = 0; if (Math.random() < .25) S.ripples.push({ x: p.x, y: groundY + puddleH * rand(.3, .8), r: 1, life: .6, max: .6 }); } }
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  for (let i = S.ripples.length - 1; i >= 0; i--) {
    const r = S.ripples[i]; r.life -= dt; r.r += dt * (r.bad ? 70 : 38);
    if (r.life <= 0) S.ripples.splice(i, 1);
  }
  for (const [m, g] of keyGlow) { g.v -= dt * 1.6; if (g.v <= 0) keyGlow.delete(m); }
  for (const [m, v] of beams) { const nv = v - dt * 1.4; if (nv <= 0) beams.delete(m); else beams.set(m, nv); }

  // rain ambience follows the storm
  if (AC && rainGain) {
    S.audT = (S.audT || 0) - dt;
    if (S.audT <= 0) {
      S.audT = .3;
      const k = S.mode === 'paused' ? .3 : 1;
      rainGain.gain.setTargetAtTime((.012 + clamp(S.I, 0, 1.1) * .06) * k, AC.currentTime, .6);
      rumbleGain.gain.setTargetAtTime(clamp(S.I - .5, 0, .6) * .35 * k, AC.currentTime, .8);
    }
  }
}
function makeBolt() {
  const pts = []; let x = rand(W * .1, W * .9), y = 30;
  const end = rand(groundY * .35, groundY * .7);
  pts.push([x, y]);
  while (y < end) { y += rand(18, 40); x += rand(-26, 26); pts.push([x, y]); }
  return { pts, life: .28 };
}

/* =================== draw =================== */
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function draw() {
  const I = clamp(S.I, 0, 1.1);
  ctx.save();
  if (S.shake > 0) ctx.translate(rand(-1, 1) * S.shake * 5, rand(-1, 1) * S.shake * 4);
  ctx.drawImage(bgCanvas, 0, 0, W, H);

  // sunbreak glow
  if (S.sunT > 0) {
    const g = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, H * .9);
    g.addColorStop(0, `rgba(255,210,122,${.35 * S.sunT / 1.4})`); g.addColorStop(1, 'rgba(255,210,122,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  // clouds
  cloudCanvas.forEach((c, i) => {
    const off = ((S.t * (reduce ? 0 : (6 + i * 5 + I * 14))) % c.cw);
    ctx.globalAlpha = .7 + I * .3;
    ctx.drawImage(c, -off, -10 - i * 4, c.cw, 280);
    ctx.drawImage(c, c.cw - off, -10 - i * 4, c.cw, 280);
  });
  ctx.globalAlpha = 1;

  // lightning
  if (S.bolt) {
    ctx.strokeStyle = `rgba(220,235,255,${S.bolt.life / .28})`;
    ctx.lineWidth = 2.2; ctx.shadowColor = '#b8d4ff'; ctx.shadowBlur = 18;
    ctx.beginPath(); S.bolt.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // rain
  const n = Math.round((reduce ? 60 : 90) + I * (reduce ? 80 : 400));
  const wind = .08 + I * .22, fall = reduce ? 0 : 1;
  ctx.strokeStyle = `rgba(143,184,255,${.22 + I * .12})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const vy = (700 + I * 700);
  for (let i = 0; i < n && i < RAIN.length; i++) {
    const d = RAIN[i];
    const len = (12 + I * 16) * d.l;
    const y = ((d.y * (groundY + 40) + S.t * vy * d.s * fall) % (groundY + 40)) - 40;
    const x = ((d.x * (W + 200) + (y + 40) * wind) % (W + 200)) - 100;
    ctx.moveTo(x, y); ctx.lineTo(x + len * wind, y + len);
  }
  ctx.stroke();

  // key beams
  for (const [m, v] of beams) {
    const k = KB.keys[m]; if (!k) continue;
    const top = groundY - groundY * .55 * v;
    const g = ctx.createLinearGradient(0, groundY, 0, top);
    g.addColorStop(0, `hsla(${noteHue(m)},90%,70%,${.22 * v})`); g.addColorStop(1, `hsla(${noteHue(m)},90%,70%,0)`);
    ctx.fillStyle = g; ctx.fillRect(k.x + 1, top, k.w - 2, groundY - top + puddleH);
  }

  // words
  ctx.font = FONT; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  for (const w of S.words) drawWord(w);

  // particles
  for (const p of S.particles) {
    const a = clamp(p.life / p.max, 0, 1);
    if (p.kind === 'drop') {
      ctx.fillStyle = p.c + a + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    } else if (p.kind === 'char') {
      ctx.font = `800 ${fontPx}px ${ROUND}`;
      ctx.fillStyle = `hsla(${p.hue},95%,75%,${a})`;
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
    } else if (p.kind === 'score') {
      ctx.font = `800 ${Math.round(fontPx * .8)}px ${ROUND}`;
      ctx.fillStyle = p.bad ? `rgba(255,122,138,${a})` : p.gold ? `rgba(255,210,122,${a})` : `rgba(232,236,255,${a})`;
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
    }
  }
  ctx.textAlign = 'left';

  drawPuddle();
  drawKeyboard();

  if (S.flash > 0) {
    ctx.fillStyle = S.bolt ? `rgba(200,220,255,${S.flash * .16})` : `rgba(255,122,138,${S.flash * .12})`;
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }
  ctx.restore();
}
function drawWord(w) {
  const sway = reduce ? 0 : Math.sin(S.t * 1.3 + w.phase) * 2.5;
  const x = w.x + sway + (w.jolt ? Math.sin(S.t * 70) * 5 * w.jolt : 0);
  const y = w.y;
  const isT = w === S.target;
  const danger = clamp((w.y / groundY - .68) / .28, 0, 1);
  const left = x - w.w / 2, top = y - w.h / 2;
  ctx.globalAlpha = clamp((y - S.topY) / (w.h * 1.8), 0, 1);

  // streak trailing above, like a falling drop
  const sg = ctx.createLinearGradient(0, top - 46, 0, top);
  const sc = w.golden ? '255,210,122' : isT ? '110,231,240' : '143,184,255';
  sg.addColorStop(0, `rgba(${sc},0)`); sg.addColorStop(1, `rgba(${sc},.35)`);
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.moveTo(x - 2, top - 46); ctx.lineTo(x + 2, top - 46); ctx.lineTo(x + Math.min(w.w * .12, 14), top + 2); ctx.lineTo(x - Math.min(w.w * .12, 14), top + 2); ctx.fill();

  rr(left, top, w.w, w.h, w.h / 2);
  if (isT || w.golden) { ctx.shadowColor = w.golden ? 'rgba(255,210,122,.7)' : 'rgba(110,231,240,.6)'; ctx.shadowBlur = 18; }
  ctx.fillStyle = w.golden ? 'rgba(70,52,20,.82)' : isT ? 'rgba(18,48,70,.9)' : 'rgba(16,24,56,.78)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = isT ? 2 : 1.2;
  ctx.strokeStyle = w.golden ? 'rgba(255,210,122,.9)' : isT ? 'rgba(110,231,240,.95)'
    : danger > 0 ? `rgba(255,122,138,${.3 + danger * .6})` : 'rgba(143,184,255,.28)';
  ctx.stroke();

  const tx = x - w.tw / 2;
  ctx.font = FONT;
  if (w.typed) {
    ctx.fillStyle = w.golden ? '#fff2cc' : '#6ee7f0';
    ctx.fillText(w.text.slice(0, w.typed), tx, y + 1);
  }
  ctx.fillStyle = w.golden ? '#ffd27a' : danger > .4 && !isT ? `rgb(255,${Math.round(236 - danger * 90)},${Math.round(255 - danger * 100)})` : '#e8ecff';
  ctx.fillText(w.text.slice(w.typed), tx + w.offs[w.typed], y + 1);
  if (isT && w.typed < w.text.length) {
    const cx = tx + w.offs[w.typed], cw = w.offs[w.typed + 1] - w.offs[w.typed];
    ctx.fillStyle = `rgba(110,231,240,${.55 + .45 * Math.sin(S.t * 8)})`;
    ctx.fillRect(cx, y + fontPx * .52, cw, 2);
  }
  ctx.globalAlpha = 1;
}
function drawPuddle() {
  const g = ctx.createLinearGradient(0, groundY, 0, groundY + puddleH);
  g.addColorStop(0, '#1c2758'); g.addColorStop(1, '#0c1330');
  ctx.fillStyle = g; ctx.fillRect(-20, groundY, W + 40, puddleH + 2);
  ctx.fillStyle = 'rgba(143,184,255,.35)'; ctx.fillRect(-20, groundY, W + 40, 1);
  ctx.lineWidth = 1;
  for (const r of S.ripples) {
    const a = clamp(r.life / r.max, 0, 1);
    ctx.strokeStyle = r.bad ? `rgba(255,122,138,${a * .8})` : `rgba(143,184,255,${a * .6})`;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * .28, 0, 0, 6.283); ctx.stroke();
  }
  // random rain rings
  if (!reduce && Math.random() < .1 + S.I * .5) S.ripples.push({ x: Math.random() * W, y: groundY + puddleH * rand(.25, .85), r: 1, life: .7, max: .7 });
}
function drawKeyboard() {
  const y0 = H - kbH;
  ctx.fillStyle = '#05081a'; ctx.fillRect(-20, y0 - 3, W + 40, kbH + 23);
  const ww = KB.ww;
  for (let m = KB.low; m <= KB.high; m++) {
    const k = KB.keys[m]; if (k.black) continue;
    const g = keyGlow.get(m);
    const grd = ctx.createLinearGradient(0, y0, 0, H);
    grd.addColorStop(0, '#cfd8f5'); grd.addColorStop(1, '#eef2ff');
    ctx.fillStyle = grd;
    rr(k.x + 1, y0, k.w - 2, kbH - 2, Math.min(6, ww * .2)); ctx.fill();
    if (g) {
      const gg = ctx.createLinearGradient(0, y0, 0, H);
      gg.addColorStop(0, `hsla(${g.hue},90%,62%,${g.v})`); gg.addColorStop(1, `hsla(${g.hue},90%,75%,${g.v * .4})`);
      ctx.fillStyle = gg; ctx.fill();
    }
    if (m % 12 === 0 && ww > 22) {
      ctx.fillStyle = 'rgba(40,50,90,.55)';
      ctx.font = `700 ${Math.min(11, ww * .38)}px ${ROUND}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('C' + (m / 12 - 1), k.x + k.w / 2, H - 8);
    }
  }
  for (let m = KB.low; m <= KB.high; m++) {
    const k = KB.keys[m]; if (!k.black) continue;
    const g = keyGlow.get(m);
    const bh = kbH * .6;
    const grd = ctx.createLinearGradient(0, y0, 0, y0 + bh);
    grd.addColorStop(0, '#1a2140'); grd.addColorStop(1, '#0b0f24');
    ctx.fillStyle = grd;
    rr(k.x, y0 - 1, k.w, bh, 4); ctx.fill();
    if (g) { ctx.fillStyle = `hsla(${g.hue},90%,62%,${g.v * .9})`; ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(k.x + 3, y0 + 2, k.w - 6, 3);
  }
  // glow line on top of keys
  const lg = ctx.createLinearGradient(0, 0, W, 0);
  lg.addColorStop(0, 'rgba(110,231,240,.1)'); lg.addColorStop(.5, 'rgba(110,231,240,.5)'); lg.addColorStop(1, 'rgba(182,156,255,.1)');
  ctx.fillStyle = lg; ctx.fillRect(0, y0 - 3, W, 2);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
}

/* =================== melody roll + replay =================== */
let replay = null;
function compressTimeline() {
  const out = []; let last = null, t = 0;
  for (const e of S.rec) {
    if (last != null) t += Math.min(Math.max(e.t - last, 0), .75);
    last = e.t;
    out.push({ ...e, ct: t });
  }
  return out;
}
function drawRoll(playT) {
  const c = $('#roll'); if (!c.offsetWidth) return;
  const cw = c.offsetWidth, ch = c.offsetHeight;
  if (c.width !== Math.round(cw * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
  const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, cw, ch);
  const ev = replay ? replay.ev : compressTimeline();
  const notes = ev.filter(e => e.m);
  if (!notes.length) {
    x.fillStyle = '#6f7aa3'; x.font = `600 13px ${ROUND}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('No notes yet. The rain was too quick this time.', cw / 2, ch / 2); return;
  }
  const dur = Math.max(ev[ev.length - 1].ct, 1);
  let lo = Math.min(...notes.map(e => e.m)), hi = Math.max(...notes.map(e => e.m));
  if (hi - lo < 12) { lo -= 6; hi += 6; }
  const px = t => 12 + t / dur * (cw - 24);
  const py = m => ch - 16 - (m - lo) / (hi - lo) * (ch - 30);
  for (const e of ev) if (e.chord) { x.fillStyle = 'rgba(182,156,255,.18)'; x.fillRect(px(e.ct) - 1, ch - 10, 2, 8); }
  x.lineWidth = 1; x.strokeStyle = 'rgba(143,184,255,.18)'; x.beginPath();
  notes.forEach((e, i) => i ? x.lineTo(px(e.ct), py(e.m)) : x.moveTo(px(e.ct), py(e.m))); x.stroke();
  const r = clamp(cw / notes.length * .6, 1.2, 3.2);
  for (const e of notes) {
    const played = playT >= 0 && e.ct <= playT;
    x.fillStyle = played ? `hsl(${noteHue(e.m)},95%,72%)` : `hsla(${noteHue(e.m)},70%,70%,${playT >= 0 ? .35 : .85})`;
    x.beginPath(); x.arc(px(e.ct), py(e.m), played ? r + .6 : r, 0, 6.283); x.fill();
  }
  if (playT >= 0) { x.fillStyle = 'rgba(255,210,122,.9)'; x.fillRect(px(playT), 4, 2, ch - 8); }
}
function playMelody() {
  if (replay) return stopReplay();
  initAudio(); if (!AC) return;
  const ev = compressTimeline(); if (!ev.length) return;
  const rb = AC.createGain(); connectBus(rb);
  replay = { ev, i: 0, t0: AC.currentTime + .15, bus: rb };
  replay.timer = setInterval(() => {
    if (!replay) return;
    const now = AC.currentTime;
    while (replay.i < ev.length && replay.t0 + ev[replay.i].ct < now + .2) {
      const e = ev[replay.i++], when = replay.t0 + e.ct;
      if (e.m) piano(e.m, .72, when, rb); else pad(e.chord, when, rb);
    }
    if (replay.i >= ev.length && now > replay.t0 + ev[ev.length - 1].ct + 1.5) stopReplay();
  }, 40);
  $('#listenBtn span').textContent = 'Stop';
  $('#listenBtn svg').innerHTML = '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>';
  (function tick() {
    if (!replay) return;
    const pt = AC.currentTime - replay.t0;
    drawRoll(Math.max(0, pt));
    // light the stage keyboard along with the replay
    for (let j = replay.lit || 0; j < replay.ev.length && replay.ev[j].ct <= pt; j++) { const e = replay.ev[j]; if (e.m) lightKey(e.m, 1); else e.chord.forEach(m => lightKey(m, .5)); replay.lit = j + 1; }
    requestAnimationFrame(tick);
  })();
}
function stopReplay() {
  if (!replay) return;
  clearInterval(replay.timer);
  try { replay.bus.gain.setTargetAtTime(0, AC.currentTime, .05); const b = replay.bus; setTimeout(() => b.disconnect(), 400); } catch (e) {}
  replay = null;
  $('#listenBtn span').textContent = 'Hear your melody';
  $('#listenBtn svg').innerHTML = '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>';
  drawRoll(-1);
}

/* =================== intro UI =================== */
function renderChips() {
  const box = $('#chips'); box.innerHTML = '';
  SONGS.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'chip'; b.type = 'button'; b.textContent = s.name;
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === songIdx));
    b.tabIndex = i === songIdx ? 0 : -1;
    b.addEventListener('click', () => { chooseSong(i); initAudio(); hideToast(); previewSong(); });
    box.appendChild(b);
  });
  $('#tuneBy').textContent = song().by;
  const best = S.best ? `Best ${S.best.toLocaleString()}` : '';
  $('#bestLine').textContent = best;
}
function chooseSong(i) {
  songIdx = (i + SONGS.length) % SONGS.length;
  S.melodyIdx = 0; S.impIdx = 4;
  store.set('tune', song().id);
  try { history.replaceState(null, '', '#tune=' + song().id); } catch (e) {}
  renderChips(); updateHUD(true);
  const cur = $('#chips').children[songIdx]; if (cur && document.activeElement && document.activeElement.classList.contains('chip')) cur.focus();
}
function previewSong() {
  if (!AC) return;
  const sg = song(), t = AC.currentTime + .05;
  const seq = sg.notes ? sg.notes.slice(0, 8) : [60, 64, 67, 69, 72, 69, 67, 64];
  seq.forEach((m, i) => { piano(m, .6, t + i * .2); setTimeout(() => lightKey(m, 1), 50 + i * 200); });
}

/* =================== input =================== */
const isTouch = matchMedia('(pointer: coarse)').matches;
const ghost = $('#ghost');
function focusGhost() { try { ghost.focus({ preventScroll: true }); } catch (e) {} }
function unlock() {
  const first = !AC;
  initAudio(); hideToast();
  if (first && AC && S.mode === 'intro') { /* rain starts softly via update() */ }
}

addEventListener('keydown', e => {
  unlock();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (k === ' ' || k === 'Spacebar') {
    if (S.mode === 'play' || S.mode === 'paused') { e.preventDefault(); togglePause(); }
    return;
  }
  if (k === 'Enter') {
    if (S.mode === 'intro' || S.mode === 'over') { e.preventDefault(); start(); }
    else if (S.mode === 'paused') { e.preventDefault(); togglePause(false); }
    return;
  }
  if (k === 'Escape') {
    if (S.mode === 'play') release();
    else if (S.mode === 'paused') togglePause(false);
    return;
  }
  if (k === 'Backspace') { if (S.mode === 'play') { e.preventDefault(); release(); } return; }
  if (S.mode === 'intro' && (k === 'ArrowLeft' || k === 'ArrowRight')) {
    e.preventDefault(); chooseSong(songIdx + (k === 'ArrowRight' ? 1 : -1)); previewSong(); return;
  }
  if (k.length === 1) {
    const c = k.toLowerCase();
    if (c >= 'a' && c <= 'z' && S.mode === 'play') { e.preventDefault(); onChar(c); }
  }
});
// mobile soft keyboards deliver text through the hidden input
ghost.addEventListener('input', () => {
  const v = ghost.value.toLowerCase(); ghost.value = '';
  for (const c of v) if (c >= 'a' && c <= 'z') onChar(c);
});
addEventListener('pointerdown', e => {
  unlock();
  if (S.mode === 'play' && isTouch && !e.target.closest('button')) focusGhost();
});
$('#startBtn').addEventListener('click', start);
$('#againBtn').addEventListener('click', start);
$('#resumeBtn').addEventListener('click', () => togglePause(false));
$('#listenBtn').addEventListener('click', playMelody);
$('#mute').addEventListener('click', () => { initAudio(); setMuted(!muted); });
document.addEventListener('visibilitychange', () => { if (document.hidden) togglePause(true); });
addEventListener('blur', () => togglePause(true));
addEventListener('resize', resize);
if (window.visualViewport) visualViewport.addEventListener('resize', resize);
addEventListener('hashchange', () => {
  const id = (/tune=([a-z]+)/.exec(location.hash) || [])[1];
  const i = SONGS.findIndex(s => s.id === id);
  if (i >= 0 && i !== songIdx && S.mode !== 'play') chooseSong(i);
});

/* =================== boot =================== */
const ROUND = getComputedStyle(document.documentElement).getPropertyValue('--round').trim() || 'sans-serif';
resize();
setMuted(muted);
renderChips(); renderUmbrellas(); updateHUD(true);
if (isTouch) $('#toast span').textContent = 'Tap anywhere to wake the piano';
// start with a few words already falling so the page is alive on load
for (let i = 0; i < 3; i++) { const w = spawn(.12); w.y = groundY * (.15 + i * .2); }

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!document.hidden) { update(dt); draw(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__wordrain = { S, onChar, start };
})();
