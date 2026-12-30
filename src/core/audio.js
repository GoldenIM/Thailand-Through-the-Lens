// All sound is synthesised: breeze, birds, temple wind-bells, footsteps, shutter, scan.
let ctx, master, drone;
export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  try { ctx = new AudioContext(); } catch { return; }
  master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  const wind = noise(true), lp = ctx.createBiquadFilter(), g = ctx.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 420; g.gain.value = 0.05; wind.connect(lp).connect(g).connect(master); wind.start();
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(); drone = ctx.createGain(); drone.gain.value = 0;
  o.type = o2.type = 'sawtooth'; o.frequency.value = 148; o2.frequency.value = 153; f.type = 'lowpass'; f.frequency.value = 700;
  o.connect(f); o2.connect(f); f.connect(drone).connect(master); o.start(); o2.start();
  const birds = () => { if (Math.random() < 0.7) chirp(); setTimeout(birds, 2500 + Math.random() * 6000); };
  const bells = () => { const n = 1 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) tone(1900 + Math.random() * 1400, 1.8, 0.012, 'sine', i * 0.17); setTimeout(bells, 3500 + Math.random() * 7000); };
  birds(); bells();
}
export const hush = (off) => { if (ctx) off ? ctx.suspend() : ctx.resume(); }; // silent while the page is in the background
function noise(loop) {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = b; s.loop = loop; return s;
}
function tone(f, dur, vol, type = 'sine', delay = 0, f2) {
  if (!ctx) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function burst(freq, dur, vol, delay = 0) {
  if (!ctx) return; const t = ctx.currentTime + delay, s = noise(false), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.02);
}
const chirp = () => { const b = 2300 + Math.random() * 1500; for (let i = 0; i < 2 + Math.random() * 4; i++) tone(b, 0.09, 0.014, 'sine', i * 0.13, b * 1.35); };
export const sfx = {
  shutter() { burst(3200, 0.05, 0.6); burst(1500, 0.08, 0.5, 0.075); },
  step() { burst(300 + Math.random() * 160, 0.07, 0.16); },
  scanTick() { tone(880, 0.08, 0.05, 'triangle'); },
  success() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.9, 0.07, 'sine', i * 0.1)); },
  soft() { tone(520, 0.12, 0.05, 'sine'); },
  drone(v) { if (drone) drone.gain.setTargetAtTime(v, ctx.currentTime, 0.3); },
};
