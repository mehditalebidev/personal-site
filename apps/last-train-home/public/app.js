'use strict';

const $ = (selector) => document.querySelector(selector);
const stops = [
  { name: 'Northbridge', time: '23:48', scene: 'city', caption: 'THE CITY, SLOWLY LETTING GO', poem: 'Somewhere, a light is still on for you.', announcement: 'Next stop, Marlow. Take your time. We’ll get you there.' },
  { name: 'Marlow', time: '23:56', scene: 'city', caption: 'A THOUSAND WINDOWS. A THOUSAND LIVES.', poem: 'Every light is somebody’s little world.', announcement: 'This is Marlow. For those heading home: you’re a little closer now.' },
  { name: 'Pinewood', time: '00:07', scene: 'forest', caption: 'WHERE THE TREES KEEP THEIR SECRETS', poem: 'Let the things you cannot carry fall away.', announcement: 'Pinewood. Beyond the platform, only trees. Please mind the quiet.' },
  { name: 'Stillwater', time: '00:19', scene: 'forest', caption: 'THE LONG WAY IS SOMETIMES THE RIGHT WAY', poem: 'Even the dark has room for a little light.', announcement: 'We’re coming into Stillwater. The lake is on your left, if you’re still awake.' },
  { name: 'Ashfield', time: '00:31', scene: 'town', caption: 'THE FAMILIAR SHAPE OF ALMOST HOME', poem: 'You remember this place. It remembers you.', announcement: 'Ashfield. One stop to go. Gather your things, and whatever courage you need.' },
  { name: 'Home', time: '00:42', scene: 'town', caption: 'SOME THINGS ARE WORTH COMING BACK TO', poem: 'You don’t have to have it all figured out.', announcement: 'Our final stop. Thank you for travelling with us. Someone will be glad you came.' },
];
const passengers = [
  { seat: '08', name: 'Eleanor', title: 'The woman with the blue suitcase', initial: 'E', fragments: [
    'She checks the time, then the small envelope in her coat pocket. She’s been carrying it for eleven years. Tonight, she’s finally bringing it home.',
    'At Marlow, a little girl waves from the platform. Eleanor almost waves back. Her own daughter was that small the last time she took this train.',
    'The envelope holds no letter. Just a photograph: two women laughing in a kitchen, flour on their sleeves. On the back, her mother’s handwriting. Come any time.',
    'She had rehearsed an apology for most of the journey. Somewhere beyond Pinewood, she forgot the words. Perhaps she could start with, “I missed you.”',
    'Her phone lights up. A message from her daughter: Gran left the porch light on. She always does. Eleanor reads it twice. Then once more.',
    'On the platform, a woman in a too-large coat lifts a hand. Eleanor leaves the speech in her pocket. The blue suitcase tips onto its side. Neither of them notices.',
  ] },
  { seat: '12', name: 'Theo', title: 'The boy carrying a borrowed guitar', initial: 'T', fragments: [
    'The guitar case has someone else’s name on it. Theo keeps his palm on the handle, as if the songs inside might escape. His first audition was this morning.',
    'He told everyone it went well. On the train, with nobody to impress, he lets himself remember the moment his hands stopped shaking. That part, at least, was true.',
    'His brother lent him the guitar before he left. “It knows the way,” he said. Theo thought that was a ridiculous thing to say about a guitar. Now he isn’t so sure.',
    'In the dark window, he sees his reflection mouthing the chorus. He changes one word. Then another. For the first time all day, the song sounds like his own.',
    'A message from his brother: Forget the audition. Did you get something to eat? Theo laughs, quietly enough not to wake the man across the aisle.',
    'His brother is waiting with two paper bags of chips. “Play me something when we get in?” Theo nods. He has a new song. It isn’t finished. That’s all right.',
  ] },
  { seat: '21', name: 'Arthur', title: 'The man with flowers on his knees', initial: 'A', fragments: [
    'Arthur holds a bunch of yellow flowers upright on his knees. Every few minutes, he straightens the paper around them. He is dressed as though someone is expecting him.',
    'The florist asked if it was a special occasion. “A Thursday,” he said. It was what his wife used to say whenever she brought flowers home for no reason.',
    'They met on this line, when the seats were red and the tickets were card. She missed her stop to finish their conversation. He only found that out years later.',
    'He takes a little notebook from his pocket. Things to tell her: the robin is back; the tap is fixed; our grandson has your laugh. The list keeps getting longer.',
    'For six months, the house has felt too quiet. Today he called the neighbour and asked her for tea on Sunday. He thinks his wife would approve. He knows she would.',
    'At home, Arthur puts the flowers beside her photograph. “A Thursday,” he tells her. Then he opens the curtains, puts the kettle on, and takes out two cups for Sunday.',
  ] },
];

let saved = {};
try { saved = JSON.parse(localStorage.getItem('night-line') || '{}') || {}; } catch { /* Storage is optional. */ }
let seat = Number.isInteger(saved.seat) && saved.seat >= 0 && saved.seat < 3 ? saved.seat : 0;
let station = 0;
let rain = Number.isFinite(saved.rain) ? Math.max(0, Math.min(100, saved.rain)) : 55;
let paused = false;
let elapsed = 0;
let travelled = 0;
let reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (event) => { reducedMotion = event.matches; });
function savePreferences() {
  try { localStorage.setItem('night-line', JSON.stringify({ seat, rain })); } catch { /* Private browsing still gets the full journey. */ }
}

stops.forEach((stop, index) => {
  const button = document.createElement('button');
  button.className = 'station';
  button.textContent = stop.name;
  button.setAttribute('aria-label', `Travel to ${stop.name}`);
  button.addEventListener('click', () => arrive(index));
  $('#route').append(button);
});
function renderStory() {
  const passenger = passengers[seat];
  $('#story-title').textContent = passenger.title;
  $('#passenger-detail').textContent = `Seat ${passenger.seat} · ${passenger.name}’s story`;
  $('#avatar').textContent = passenger.initial;
  $('#story-text').textContent = passenger.fragments[station];
  $('#fragment-count').textContent = `FRAGMENT ${String(station + 1).padStart(2, '0')} / 06`;
  $('#seat-label').textContent = `SEAT ${passenger.seat} · WINDOW`;
  $('#story-note').textContent = station === 5 ? 'A journey ends. A life keeps unfolding.' : 'Every stop, a little more of the story.';
  document.querySelectorAll('[data-seat]').forEach((button, index) => {
    button.classList.toggle('selected', index === seat);
    button.setAttribute('aria-pressed', String(index === seat));
  });
  $('#city-photo').style.backgroundPosition = `${40 + seat * 15}% ${52 + seat * 5}%`;
}
function arrive(index) {
  station = index;
  elapsed = 0;
  const stop = stops[station];
  $('#clock').textContent = stop.time;
  $('#city-photo').classList.toggle('forest', stop.scene !== 'city');
  $('#landscape-label').textContent = stop.caption;
  $('#window-poem').textContent = stop.poem;
  $('#announcement').textContent = `“${stop.announcement}”`;
  $('#stop-counter').innerHTML = `${String(station + 1).padStart(2, '0')} <span>/ 06 STOPS</span>`;
  $('#travel-status').textContent = station === 5 ? 'YOU’VE ARRIVED' : 'BETWEEN STATIONS';
  $('#next-stop').innerHTML = `${station === 5 ? 'Ride again' : 'Next stop'} <svg><use href="#arrow"/></svg>`;
  document.querySelectorAll('.station').forEach((button, i) => {
    button.classList.toggle('active', i === station);
    button.classList.toggle('visited', i < station);
    if (i === station) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  renderStory();
  updateCountdown();
  playChime();
}
document.querySelectorAll('[data-seat]').forEach((button) => button.addEventListener('click', () => {
  seat = Number(button.dataset.seat);
  renderStory();
  savePreferences();
}));
$('#next-stop').addEventListener('click', () => arrive((station + 1) % stops.length));
$('#pause').addEventListener('click', () => {
  paused = !paused;
  $('#pause').setAttribute('aria-pressed', String(paused));
  $('#pause-icon').textContent = paused ? '▷' : 'Ⅱ';
  $('#pause-label').textContent = paused ? 'Continue the journey' : 'Pause a moment';
  document.body.classList.toggle('is-paused', paused);
  updateCountdown();
});
function updateCountdown() {
  const seconds = Math.max(0, Math.ceil(50 - elapsed));
  $('#arrival').textContent = station === 5 ? 'Stay as long as you like' : paused ? 'A little time for yourself' : `Next stop in 0:${String(seconds).padStart(2, '0')}`;
}
$('#rain').value = rain;
function updateRain() {
  rain = Number($('#rain').value);
  $('#rain-description').textContent = rain === 0 ? 'Still' : rain < 30 ? 'Soft' : rain < 75 ? 'Steady' : 'Heavy';
  if (audio) audio.rainGain.gain.setTargetAtTime(rain / 100 * 0.19, audio.context.currentTime, 0.3);
  savePreferences();
}
$('#rain').addEventListener('input', updateRain);
$('#about-button').addEventListener('click', () => $('#about-dialog').showModal());
$('#close-about').addEventListener('click', () => $('#about-dialog').close());
$('#about-dialog').addEventListener('click', (event) => { if (event.target === $('#about-dialog')) { const r = event.target.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) event.target.close(); } });

// All ambience is synthesized locally; audio only starts after the sound button is pressed.
let audio;
let soundEnabled = false;
function createAudio() {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0.65;
  master.connect(context.destination);
  const noise = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const rainFilter = context.createBiquadFilter();
  rainFilter.type = 'lowpass';
  rainFilter.frequency.value = 2400;
  const rainGain = context.createGain();
  rainGain.gain.value = rain / 100 * 0.19;
  source.connect(rainFilter).connect(rainGain).connect(master);
  const trainFilter = context.createBiquadFilter();
  trainFilter.type = 'lowpass';
  trainFilter.frequency.value = 160;
  const trainGain = context.createGain();
  trainGain.gain.value = 0.45;
  source.connect(trainFilter).connect(trainGain).connect(master);
  const hum = context.createOscillator();
  hum.frequency.value = 48;
  const humGain = context.createGain();
  humGain.gain.value = 0.026;
  hum.connect(humGain).connect(master);
  source.start();
  hum.start();
  return { context, master, rainGain };
}
$('#sound-toggle').addEventListener('click', async () => {
  const button = $('#sound-toggle');
  button.disabled = true;
  try {
    audio ||= createAudio();
    if (soundEnabled) await audio.context.suspend();
    else await audio.context.resume();
    soundEnabled = !soundEnabled;
    button.setAttribute('aria-pressed', String(soundEnabled));
    button.querySelector('span').textContent = soundEnabled ? 'Sound on' : 'Sound off';
  } catch {
    button.querySelector('span').textContent = 'Sound unavailable';
  } finally { button.disabled = false; }
});
function playChime() {
  if (!soundEnabled || !audio || audio.context.state !== 'running') return;
  [523.25, 392].forEach((frequency, i) => {
    const osc = audio.context.createOscillator();
    const gain = audio.context.createGain();
    const start = audio.context.currentTime + i * 0.35;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.05, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.4);
    osc.connect(gain).connect(audio.master);
    osc.start(start);
    osc.stop(start + 1.5);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  });
}

const landscape = $('#landscape');
const scenery = landscape.getContext('2d');
const rainCanvas = $('#rain-canvas');
const wet = rainCanvas.getContext('2d');
const glass = $('#condensation');
const fog = glass.getContext('2d');
let width = 1;
let height = 1;
let dpr = 1;
const drops = Array.from({ length: 360 }, () => ({ x: Math.random(), y: Math.random(), radius: 0.5 + Math.random() * 2.3, speed: 0.006 + Math.random() * 0.065, trail: Math.random() }));
const trees = Array.from({ length: 65 }, (_, i) => ({ x: i / 65, h: 0.12 + Math.random() * 0.30, w: 15 + Math.random() * 25 }));
const houses = Array.from({ length: 18 }, (_, i) => ({ x: i / 18, h: 18 + Math.random() * 45, windows: Array.from({ length: 8 }, () => Math.random() > 0.4) }));
function resize() {
  const rect = glass.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return;
  const old = document.createElement('canvas');
  old.width = glass.width;
  old.height = glass.height;
  const wasSized = width > 1 && glass.width > 0 && glass.height > 0;
  if (wasSized) old.getContext('2d').drawImage(glass, 0, 0);
  width = rect.width;
  height = rect.height;
  dpr = Math.min(devicePixelRatio || 1, 2);
  [landscape, rainCanvas, glass].forEach((canvas) => {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  });
  mistWindow();
  if (wasSized) {
    fog.clearRect(0, 0, width, height);
    fog.drawImage(old, 0, 0, width, height);
  }
  drawScenery();
  drawRain(0);
}
function mistWindow() {
  fog.globalCompositeOperation = 'source-over';
  fog.clearRect(0, 0, width, height);
  const mist = fog.createLinearGradient(0, 0, 0, height);
  mist.addColorStop(0, 'rgba(153,181,169,0.10)');
  mist.addColorStop(0.45, 'rgba(153,181,169,0.03)');
  mist.addColorStop(1, 'rgba(153,181,169,0.29)');
  fog.fillStyle = mist;
  fog.fillRect(0, 0, width, height);
}
function wipe(from, to) {
  fog.globalCompositeOperation = 'destination-out';
  fog.lineWidth = 19;
  fog.lineCap = 'round';
  fog.lineJoin = 'round';
  fog.beginPath();
  fog.moveTo(from.x, from.y);
  fog.lineTo(to.x, to.y);
  fog.stroke();
  fog.globalCompositeOperation = 'source-over';
  $('#draw-hint').style.opacity = '0';
}
let pointer = null;
let lastPoint = null;
function point(event) { const rect = glass.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; }
glass.addEventListener('pointerdown', (event) => {
  if (pointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
  pointer = event.pointerId;
  glass.setPointerCapture(pointer);
  lastPoint = point(event);
  wipe(lastPoint, { x: lastPoint.x + 0.1, y: lastPoint.y });
});
glass.addEventListener('pointermove', (event) => {
  if (event.pointerId !== pointer) return;
  const next = point(event);
  wipe(lastPoint, next);
  lastPoint = next;
});
function release(event) { if (event.pointerId === pointer) { pointer = null; lastPoint = null; } }
glass.addEventListener('pointerup', release);
glass.addEventListener('pointercancel', release);
glass.addEventListener('lostpointercapture', release);
$('#clear-glass').addEventListener('click', () => { mistWindow(); $('#draw-hint').style.opacity = ''; });
$('#heart-button').addEventListener('click', () => {
  let previous;
  const scale = Math.min(width * 0.008, 5);
  for (let i = 0; i <= 100; i++) {
    const t = i / 100 * Math.PI * 2;
    const p = { x: width * 0.68 + scale * 16 * Math.sin(t) ** 3, y: height * 0.53 - scale * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) };
    if (previous) wipe(previous, p);
    previous = p;
  }
});

function drawScenery() {
  scenery.clearRect(0, 0, width, height);
  const scene = stops[station].scene;
  if (scene !== 'city') {
    const sky = scenery.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#0a1b22');
    sky.addColorStop(0.60, '#294344');
    sky.addColorStop(1, '#0b1b1a');
    scenery.fillStyle = sky;
    scenery.fillRect(0, 0, width, height);
    const glow = scenery.createRadialGradient(width * 0.72, height * 0.24, 0, width * 0.72, height * 0.24, height * 0.5);
    glow.addColorStop(0, '#9baaa61c');
    glow.addColorStop(1, '#9baaa600');
    scenery.fillStyle = glow;
    scenery.fillRect(0, 0, width, height);
    for (let layer = 0; layer < 3; layer++) {
      scenery.fillStyle = ['#1d3437', '#152d2e', '#102525'][layer];
      scenery.beginPath();
      scenery.moveTo(0, height);
      for (let x = 0; x <= width + 10; x += 10) {
        const y = height * (0.48 + layer * 0.12) + Math.sin(x / (170 - layer * 25) + travelled * 0.009 + layer * 3) * 27 + Math.cos(x / 90 + layer) * 13;
        scenery.lineTo(x, y);
      }
      scenery.lineTo(width, height);
      scenery.fill();
    }
    // A finite, wrapping landscape keeps the journey lightweight on mobile.
    trees.forEach((tree, i) => {
      const x = ((tree.x * (width + 120) - travelled * (i % 2 ? 10 : 17) + seat * 90) % (width + 120) + width + 120) % (width + 120) - 60;
      const base = height * (i % 2 ? 0.84 : 0.95);
      const h = tree.h * height * (scene === 'town' ? 0.5 : 1);
      scenery.fillStyle = i % 2 ? '#0a1d1c' : '#0a1817';
      scenery.fillRect(x - 1.3, base - h, 2.6, h + 20);
      for (let tier = 0; tier < 4; tier++) {
        const top = base - h + tier * h * 0.16;
        const half = tree.w * (0.35 + tier * 0.22);
        scenery.beginPath();
        scenery.moveTo(x, top);
        scenery.lineTo(x + half, top + h * 0.43);
        scenery.lineTo(x - half, top + h * 0.43);
        scenery.fill();
      }
    });
    if (scene === 'town') houses.forEach((house) => {
      const x = ((house.x * (width + 150) - travelled * 7) % (width + 150) + width + 150) % (width + 150) - 75;
      const y = height * 0.72 - house.h;
      scenery.fillStyle = '#142221';
      scenery.fillRect(x, y, 48, house.h);
      scenery.beginPath(); scenery.moveTo(x - 5, y); scenery.lineTo(x + 24, y - 18); scenery.lineTo(x + 53, y); scenery.fill();
      house.windows.forEach((lit, i) => {
        if (!lit) return;
        scenery.fillStyle = '#d2ad6b';
        scenery.shadowBlur = 12; scenery.shadowColor = '#dbb86b';
        scenery.globalAlpha = 0.5;
        scenery.fillRect(x + 8 + i % 4 * 9, y + 10 + Math.floor(i / 4) * 16, 3, 6);
      });
      scenery.shadowBlur = 0; scenery.globalAlpha = 1;
    });
  }
  // Nearer lights and trackside posts move faster than the distant scenery.
  const x = width - (travelled * 62 % (width + 500));
  scenery.fillStyle = '#040d10a0';
  scenery.fillRect(x, 0, 9, height);
  scenery.fillRect(x - 24, height * 0.20, 57, 4);
  scenery.strokeStyle = '#07111590';
  scenery.lineWidth = 1.5;
  scenery.beginPath(); scenery.moveTo(0, height * 0.19); scenery.quadraticCurveTo(width / 2, height * 0.30, width, height * 0.19); scenery.stroke();
  for (let i = 0; i < 10; i++) {
    const lx = ((i * width / 8 - travelled * 40) % (width + 100) + width + 100) % (width + 100);
    const ly = height * 0.82 + Math.sin(i * 23) * 12;
    const glow = scenery.createRadialGradient(lx, ly, 0, lx, ly, 15);
    glow.addColorStop(0, '#f1c08265'); glow.addColorStop(0.25, '#edb87620'); glow.addColorStop(1, '#edb87600');
    scenery.fillStyle = glow; scenery.fillRect(lx - 15, ly - 15, 30, 30);
  }
  scenery.fillStyle = '#07120f66'; scenery.fillRect(0, height * 0.94, width, height * 0.06);
}
function drawRain(dt) {
  wet.clearRect(0, 0, width, height);
  if (rain === 0) return;
  const count = Math.floor(drops.length * rain / 100);
  for (let i = 0; i < count; i++) {
    const drop = drops[i];
    drop.y += dt * drop.speed * (0.4 + rain / 80);
    if (drop.y > 1.08) { drop.y = -0.08; drop.x = Math.random(); }
    const x = drop.x * width + Math.sin(drop.y * 24 + i) * 2;
    const y = drop.y * height;
    const r = drop.radius;
    if (drop.trail > 0.45) {
      const length = r * 9 + drop.speed * 450;
      const trail = wet.createLinearGradient(x, y - length, x, y);
      trail.addColorStop(0, '#b0d0d000'); trail.addColorStop(1, '#b0d0d025');
      wet.strokeStyle = trail; wet.lineWidth = r * 0.8;
      wet.beginPath(); wet.moveTo(x - 1, y - length); wet.quadraticCurveTo(x + 3, y - length / 2, x, y); wet.stroke();
    }
    wet.fillStyle = '#061b2166';
    wet.beginPath(); wet.ellipse(x, y, r, r * 1.45, -0.1, 0, Math.PI * 2); wet.fill();
    wet.strokeStyle = '#c3e1df70'; wet.lineWidth = 0.6;
    wet.beginPath(); wet.ellipse(x, y + 0.3, r * 0.8, r * 1.15, -0.1, 0.2, 2.8); wet.stroke();
    wet.fillStyle = '#e1eceb66'; wet.fillRect(x - r * 0.4, y - r * 0.7, 0.65, r * 0.65);
  }
  wet.strokeStyle = '#a5c7c014'; wet.lineWidth = 0.65;
  for (let i = 0; i < rain * 0.65; i++) {
    const x = (i * 131.7 + travelled * 23) % width;
    const y = (i * 73.2 + travelled * 350) % height;
    wet.beginPath(); wet.moveTo(x, y); wet.lineTo(x - 10, y + 28); wet.stroke();
  }
}
let lastFrame = 0;
let lastDraw = 0;
let lastCountdown = -1;
function frame(now) {
  const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.1) : 0;
  lastFrame = now;
  if (!document.hidden && !paused) {
    if (station < stops.length - 1) {
      elapsed += dt;
      if (elapsed >= 50) arrive(station + 1);
    }
    if (Math.floor(elapsed) !== lastCountdown) { lastCountdown = Math.floor(elapsed); updateCountdown(); }
    if (!reducedMotion && now - lastDraw >= 32) {
      const renderDelta = Math.min((now - lastDraw) / 1000, 0.1);
      lastDraw = now;
      if (station < 5) travelled += renderDelta;
      drawScenery();
      drawRain(renderDelta);
    }
  }
  requestAnimationFrame(frame);
}
// Still frames also update when someone explicitly changes a control.
$('#rain').addEventListener('input', () => drawRain(0));
$('#route').addEventListener('click', () => drawScenery());
$('#next-stop').addEventListener('click', () => drawScenery());
document.addEventListener('visibilitychange', () => {
  lastFrame = 0;
  lastDraw = 0;
  if (audio && soundEnabled) {
    (document.hidden ? audio.context.suspend() : audio.context.resume()).catch(() => {});
  }
});
new ResizeObserver(resize).observe($('#window'));
updateRain();
arrive(0);
resize();
requestAnimationFrame(frame);
