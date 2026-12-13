// Meadow soundscape, synthesized live: wind, birds by day, crickets by night, bees that follow the bloom, and a sneeze.

export function createAudio() {
  let ac = null, master, windGain, windFilter, beeGain, beeLfoGain, cricketGain;
  let muted = false, started = false, birdTimer = 0;
  const st = { wind: 8, bloom: 0, day: 1 };

  function noiseBuffer(sec = 2) {
    const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    return b;
  }

  function start() {
    if (started) { ac?.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    started = true;
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.8;
    const comp = ac.createDynamicsCompressor();
    master.connect(comp).connect(ac.destination);

    // wind: brown-ish noise through a wandering band-pass
    const wn = ac.createBufferSource(); wn.buffer = noiseBuffer(4); wn.loop = true;
    windFilter = ac.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.Q.value = 0.8; windFilter.frequency.value = 500;
    windGain = ac.createGain(); windGain.gain.value = 0;
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.07;
    const lfoAmt = ac.createGain(); lfoAmt.gain.value = 260;
    lfo.connect(lfoAmt).connect(windFilter.frequency); lfo.start();
    wn.connect(windFilter).connect(windGain).connect(master); wn.start();

    // bees: detuned saws, low-passed, with a slow fly-by swell
    beeGain = ac.createGain(); beeGain.gain.value = 0;
    const beeLp = ac.createBiquadFilter(); beeLp.type = 'lowpass'; beeLp.frequency.value = 700;
    for (const f of [196, 199.5, 232]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = ac.createGain(); g.gain.value = 0.2; o.connect(g).connect(beeLp); o.start(); }
    const swell = ac.createGain(); swell.gain.value = 0.5;
    const sl = ac.createOscillator(); sl.frequency.value = 0.13; beeLfoGain = ac.createGain(); beeLfoGain.gain.value = 0.5; sl.connect(beeLfoGain).connect(swell.gain); sl.start();
    beeLp.connect(swell).connect(beeGain).connect(master);

    // crickets: a high tone gated by a fast pulse train
    cricketGain = ac.createGain(); cricketGain.gain.value = 0;
    const co = ac.createOscillator(); co.frequency.value = 4400;
    const gate = ac.createGain(); gate.gain.value = 0.5;
    const pulse = ac.createOscillator(); pulse.type = 'square'; pulse.frequency.value = 28;
    const pulseAmt = ac.createGain(); pulseAmt.gain.value = 0.5;
    const chirp = ac.createOscillator(); chirp.type = 'square'; chirp.frequency.value = 1.6;
    const chirpAmt = ac.createGain(); chirpAmt.gain.value = 0.5;
    const pulseMix = ac.createGain(); pulseMix.gain.value = 0.5;
    pulse.connect(pulseAmt).connect(pulseMix.gain); chirp.connect(chirpAmt).connect(gate.gain);
    co.connect(pulseMix).connect(gate).connect(cricketGain).connect(master);
    pulse.start(); chirp.start(); co.start();

    apply();
    scheduleBird();
  }

  function scheduleBird() {
    clearTimeout(birdTimer);
    birdTimer = setTimeout(() => { if (st.day > 0.5 && !document.hidden) bird(); scheduleBird(); }, 2200 + Math.random() * 5000);
  }

  function bird() {
    if (!ac || muted) return;
    const t0 = ac.currentTime + 0.05, notes = 2 + Math.floor(Math.random() * 5), base = 2200 + Math.random() * 1800;
    const g = ac.createGain(); g.gain.value = 0;
    const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; g.connect(pan).connect(master); } else g.connect(master);
    const o = ac.createOscillator(); o.type = 'sine'; o.connect(g);
    let t = t0;
    for (let i = 0; i < notes; i++) {
      const d = 0.06 + Math.random() * 0.09, f = base * (0.85 + Math.random() * 0.4);
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.35 : 0.75), t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.045, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
      t += d + 0.03 + Math.random() * 0.08;
    }
    o.start(t0); o.stop(t + 0.1);
  }

  function apply() {
    if (!ac) return;
    const now = ac.currentTime;
    const w = Math.min(1, st.wind / 35);
    windGain.gain.setTargetAtTime(0.05 + w * 0.22, now, 1.2);
    windFilter.Q.setTargetAtTime(0.6 + w, now, 1);
    beeGain.gain.setTargetAtTime(st.bloom * st.day * 0.05, now, 1.5);
    cricketGain.gain.setTargetAtTime((1 - st.day) * 0.012, now, 2);
  }

  function sneeze() {
    if (!ac || muted) return;
    const t = ac.currentTime + 0.02;
    // "ah… ah…" : a rising voiced vowel through a formant
    const v = ac.createOscillator(); v.type = 'sawtooth';
    const f1 = ac.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 800; f1.Q.value = 5;
    const vg = ac.createGain(); vg.gain.value = 0;
    v.connect(f1).connect(vg).connect(master);
    v.frequency.setValueAtTime(200, t); v.frequency.linearRampToValueAtTime(300, t + 0.35);
    vg.gain.linearRampToValueAtTime(0.35, t + 0.08); vg.gain.linearRampToValueAtTime(0.0, t + 0.36);
    v.frequency.setValueAtTime(230, t + 0.48); v.frequency.linearRampToValueAtTime(360, t + 0.85);
    vg.gain.linearRampToValueAtTime(0.4, t + 0.56); vg.gain.linearRampToValueAtTime(0.02, t + 0.9);
    v.start(t); v.stop(t + 1.6);
    // "CHOO!" : a hissy burst plus a falling vowel
    const n = ac.createBufferSource(); n.buffer = noiseBuffer(1);
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
    const ng = ac.createGain(); ng.gain.value = 0;
    n.connect(hp).connect(ng).connect(master);
    const tc = t + 1.02;
    ng.gain.setValueAtTime(0, tc); ng.gain.linearRampToValueAtTime(1.2, tc + 0.02); ng.gain.exponentialRampToValueAtTime(0.001, tc + 0.45);
    n.start(tc); n.stop(tc + 0.5);
    const c = ac.createOscillator(); c.type = 'sawtooth';
    const cf = ac.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 500; cf.Q.value = 4;
    const cg = ac.createGain(); cg.gain.value = 0;
    c.connect(cf).connect(cg).connect(master);
    c.frequency.setValueAtTime(420, tc + 0.05); c.frequency.exponentialRampToValueAtTime(150, tc + 0.4);
    cg.gain.setValueAtTime(0, tc + 0.04); cg.gain.linearRampToValueAtTime(0.45, tc + 0.08); cg.gain.exponentialRampToValueAtTime(0.001, tc + 0.45);
    c.start(tc); c.stop(tc + 0.5);
  }

  return {
    start,
    get started() { return started; },
    get muted() { return muted; },
    setMuted(m) { muted = m; if (ac) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.1); },
    set(o) { Object.assign(st, o); apply(); },
    sneeze,
  };
}
