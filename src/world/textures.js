import * as THREE from 'three';

// Every texture in the game is painted here at load time; there are no image files.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(c, { color = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Height (canvas brightness) -> tangent-space normal map.
function normalFrom(c, strength = 2) {
  const { width: w, height: h } = c;
  const src = c.getContext('2d').getImageData(0, 0, w, h).data;
  const [out, g] = canvas(w, h);
  const img = g.createImageData(w, h);
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * strength;
    const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    img.data[i] = (dx / l * 0.5 + 0.5) * 255;
    img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;
    img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return toTexture(out, { color: false });
}

function speckle(g, w, h, r, n, alpha, light = true) {
  for (let i = 0; i < n; i++) {
    const v = r() < 0.5 || !light ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${r() * alpha})`;
    const s = 1 + r() * 3;
    g.fillRect(r() * w, r() * h, s, s);
  }
}

function flower(g, b, x, y, rad, petals, petal, heart, rot = 0) {
  for (let i = 0; i < petals; i++) {
    const a = rot + (i / petals) * Math.PI * 2;
    const px = x + Math.cos(a) * rad * 0.58, py = y + Math.sin(a) * rad * 0.58;
    for (const [ctx, fill] of [[g, petal], [b, '#ddd']]) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(px, py, rad * 0.44, rad * 0.25, a, 0, 7);
      ctx.fill();
    }
  }
  for (const [ctx, fill] of [[g, heart], [b, '#fff']]) {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(x, y, rad * 0.27, 0, 7); ctx.fill();
  }
}

function wrapped(size, x, y, rad, fn) {
  for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
    if (x + ox > -rad && x + ox < size + rad && y + oy > -rad && y + oy < size + rad) fn(x + ox, y + oy);
  }
}

// Wat Arun: Chinese porcelain and shells set into cream plaster.
export function porcelain(seed = 1, base = '#e9e2d0') {
  const S = 1024, r = rng(seed);
  const [c, g] = canvas(S), [bc, b] = canvas(S);
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  b.fillStyle = '#777'; b.fillRect(0, 0, S, S);
  speckle(g, S, S, r, 9000, 0.05);
  const petals = ['#5f8f76', '#b87a80', '#5c7ba0', '#c9a05a', '#8bb0a5', '#a2685a', '#6f8558'];
  const cell = S / 4;
  for (let i = 0; i < 4; i++) {
    // alternating bands: large rosettes, then small tesserae
    const y0 = i * cell;
    if (i % 2 === 0) {
      for (let k = 0; k < 4; k++) {
        const x = k * cell + cell / 2, y = y0 + cell / 2;
        const col = petals[(k * 3 + i) % petals.length];
        g.strokeStyle = 'rgba(70,95,80,.55)'; g.lineWidth = 5;
        b.strokeStyle = '#ccc'; b.lineWidth = 7;
        for (const ctx of [g, b]) { ctx.beginPath(); ctx.arc(x, y, cell * 0.43, 0, 7); ctx.stroke(); }
        flower(g, b, x, y, cell * 0.36, 8, col, '#f3ecd8', 0.2);
        flower(g, b, x, y, cell * 0.17, 6, '#f5f0e2', '#c99538', 0.4);
        wrapped(S, k * cell, y, 30, (a, d) => flower(g, b, a, d, 26, 4, '#5d8d74', '#e3c165', 0.78));
      }
    } else {
      for (let k = 0; k < 16; k++) for (let j = 0; j < 4; j++) {
        const x = (k + 0.5) * cell / 4, y = y0 + (j + 0.5) * cell / 4;
        const col = (k + j) % 2 ? petals[Math.floor(r() * petals.length)] : '#f4efe1';
        for (const [ctx, f] of [[g, col], [b, '#c8c8c8']]) {
          ctx.fillStyle = f;
          ctx.beginPath();
          ctx.moveTo(x, y - 27); ctx.lineTo(x + 22, y); ctx.lineTo(x, y + 27); ctx.lineTo(x - 22, y);
          ctx.fill();
        }
      }
    }
    for (const [ctx, f] of [[g, '#5f8f80'], [b, '#eee']]) { ctx.fillStyle = f; ctx.fillRect(0, y0 - 5, S, 10); }
  }
  return { map: toTexture(c), normalMap: normalFrom(bc, 2.6) };
}

// Mirror-glass mosaic framed by gilded lattice.
export function glassMosaic(glass, gold = '#e2b04a', seed = 3) {
  const S = 512, N = 8, r = rng(seed), q = S / N;
  const [c, g] = canvas(S), [bc, b] = canvas(S);
  g.fillStyle = gold; g.fillRect(0, 0, S, S);
  b.fillStyle = '#bbb'; b.fillRect(0, 0, S, S);
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (i + 0.5) * q, y = (j + 0.5) * q;
    col.set(glass).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.12);
    for (const [ctx, f] of [[g, col.getStyle()], [b, `hsl(0,0%,${20 + r() * 25}%)`]]) {
      ctx.fillStyle = f;
      ctx.beginPath();
      ctx.moveTo(x, y - q * 0.47); ctx.lineTo(x + q * 0.47, y); ctx.lineTo(x, y + q * 0.47); ctx.lineTo(x - q * 0.47, y);
      ctx.fill();
    }
    flower(g, b, x, y, q * 0.2, 4, '#f6d98a', '#fff3cf');
  }
  return { map: toTexture(c), normalMap: normalFrom(bc, 1.8) };
}

// Gilded surface with repoussé kranok-like scrolls.
export function goldRelief(seed = 5) {
  const S = 512, r = rng(seed);
  const [c, g] = canvas(S), [bc, b] = canvas(S);
  g.fillStyle = '#f0b24a'; g.fillRect(0, 0, S, S);
  b.fillStyle = '#555'; b.fillRect(0, 0, S, S);
  speckle(g, S, S, r, 5000, 0.08);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = (i + 0.5) * 128, y = (j + 0.5) * 128;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + ((i + j) % 2) * 0.78;
      for (const [ctx, f] of [[g, 'rgba(120,70,10,.45)'], [b, '#ddd']]) {
        ctx.strokeStyle = f; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let t = 0; t <= 1; t += 0.06) {
          const rr = 8 + t * 50, aa = a + t * 1.9;
          ctx[t ? 'lineTo' : 'moveTo'](x + Math.cos(aa) * rr, y + Math.sin(aa) * rr);
        }
        ctx.stroke();
      }
    }
    flower(g, b, x, y, 22, 8, '#ffdc86', '#b5742a');
  }
  return { map: toTexture(c), normalMap: normalFrom(bc, 2.2) };
}

export function roofTiles(color, seed = 7) {
  const S = 512, N = 8, q = S / N, r = rng(seed);
  const [c, g] = canvas(S), [bc, b] = canvas(S);
  const col = new THREE.Color();
  for (let j = 0; j <= N + 1; j++) for (let i = -1; i <= N; i++) {
    const x = i * q + (j % 2 ? q / 2 : 0), y = j * q;
    const k = ((i + N) % N) * 31 + (j % N) * 17;
    col.set(color).offsetHSL(0, 0, (rng(k + seed)() - 0.5) * 0.09);
    const path = (ctx) => {
      ctx.beginPath(); ctx.moveTo(x, y - q); ctx.lineTo(x + q, y - q); ctx.lineTo(x + q, y - q * 0.2);
      ctx.quadraticCurveTo(x + q * 0.95, y + q * 0.28, x + q / 2, y + q * 0.45);
      ctx.quadraticCurveTo(x + q * 0.05, y + q * 0.28, x, y - q * 0.2); ctx.fill();
    };
    // painted bottom row last so upper tiles overlap lower ones
    g.globalCompositeOperation = b.globalCompositeOperation = 'destination-over';
    g.fillStyle = col.getStyle(); path(g);
    const lg = b.createLinearGradient(0, y - q, 0, y + q * 0.45);
    lg.addColorStop(0, '#222'); lg.addColorStop(1, '#eee');
    b.fillStyle = lg; path(b);
  }
  g.globalCompositeOperation = 'source-over';
  speckle(g, S, S, r, 3000, 0.12);
  return { map: toTexture(c), normalMap: normalFrom(bc, 2.4) };
}

export function paving(base, joint, cells = 4, seed = 9) {
  const S = 1024, q = S / cells, r = rng(seed);
  const [c, g] = canvas(S), [bc, b] = canvas(S);
  g.fillStyle = joint; g.fillRect(0, 0, S, S); // joints
  b.fillStyle = '#777'; b.fillRect(0, 0, S, S);
  const col = new THREE.Color();
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
    col.set(base).offsetHSL(0, 0, (r() - 0.5) * 0.06);
    g.fillStyle = col.getStyle(); g.fillRect(i * q + 3, j * q + 3, q - 6, q - 6);
    b.fillStyle = '#aaa'; b.fillRect(i * q + 3, j * q + 3, q - 6, q - 6);
  }
  speckle(g, S, S, r, 16000, 0.07);
  return { map: toTexture(c), normalMap: normalFrom(bc, 1.2) };
}

export function plaster(base, seed = 11) {
  const S = 512, r = rng(seed);
  const [c, g] = canvas(S);
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) {
    const x = r() * S, y = r() * S, R = 30 + r() * 90;
    wrapped(S, x, y, R, (a, d) => {
      const lg = g.createRadialGradient(a, d, 0, a, d, R);
      lg.addColorStop(0, `rgba(90,75,50,${r() * 0.05})`); lg.addColorStop(1, 'rgba(90,75,50,0)');
      g.fillStyle = lg; g.fillRect(a - R, d - R, R * 2, R * 2);
    });
  }
  speckle(g, S, S, r, 4000, 0.05);
  return { map: toTexture(c) };
}

export function grass() {
  const S = 512, r = rng(13);
  const [c, g] = canvas(S);
  g.fillStyle = '#54773a'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 16000; i++) {
    g.strokeStyle = `hsla(${85 + r() * 30},${35 + r() * 25}%,${20 + r() * 26}%,.5)`;
    const x = r() * S, y = r() * S;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y - 3 - r() * 7); g.stroke();
  }
  return { map: toTexture(c) };
}

export function waterNormal() {
  const S = 512, [c, g] = canvas(S);
  const img = g.createImageData(S, S), r = rng(21), W = [];
  for (let i = 0; i < 26; i++) W.push([Math.round((r() - 0.5) * 18), Math.round((r() - 0.5) * 18), r() * 6.28, 0.4 + r()]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    for (const [a, b, p, k] of W) v += Math.sin((a * x + b * y) / S * 6.2832 + p) * k;
    const i = (y * S + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 128 + v * 7; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return normalFrom(c, 3);
}

export function ceilingStars() {
  const S = 512, [c, g] = canvas(S), [, b] = canvas(S);
  g.fillStyle = '#7d1d17'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const x = (i + 0.5) * 256, y = (j + 0.5) * 256;
    flower(g, b, x, y, 84, 8, '#e8b94f', '#fff0be');
    flower(g, b, x, y, 44, 8, '#f8dc8c', '#c9502f', 0.4);
  }
  return { map: toTexture(c) };
}

// ---------- mural painting (original compositions in the manner of Thai epic murals) ----------
function paintPalace(g, x, y, s, r) {
  const roof = ['#b5452c', '#2f6b4d', '#2b5786'][Math.floor(r() * 3)];
  g.fillStyle = '#f1e6cc'; g.fillRect(x - 40 * s, y - 44 * s, 80 * s, 44 * s);
  g.fillStyle = '#7a2a1c';
  for (let i = -1; i <= 1; i++) g.fillRect(x + i * 24 * s - 6 * s, y - 34 * s, 12 * s, 34 * s);
  for (let t = 0; t < 3; t++) {
    const w = (58 - t * 14) * s, yy = y - (44 + t * 17) * s;
    g.fillStyle = roof;
    g.beginPath(); g.moveTo(x - w, yy); g.quadraticCurveTo(x - w * 0.4, yy - 6 * s, x, yy - 34 * s);
    g.quadraticCurveTo(x + w * 0.4, yy - 6 * s, x + w, yy); g.fill();
    g.strokeStyle = '#e8b84a'; g.lineWidth = 3 * s; g.stroke();
  }
  g.fillStyle = '#e8b84a';
  g.beginPath(); g.moveTo(x - 8 * s, y - 108 * s); g.lineTo(x, y - 175 * s); g.lineTo(x + 8 * s, y - 108 * s); g.fill();
}

function paintFigure(g, x, y, s, skin, cloth, dir, weapon) {
  g.save(); g.translate(x, y); g.scale(s * dir, s);
  g.lineCap = g.lineJoin = 'round';
  const limb = (pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); };
  limb([[0, -26], [-13, -14], [-17, 0]], 6, cloth); limb([[0, -26], [14, -16], [12, 0]], 6, cloth); // archer's stance
  limb([[0, -46], [-14, -40], [-20, -50]], 4, skin); limb([[0, -46], [15, -47], [24, -52]], 4, skin);
  g.fillStyle = skin; g.beginPath(); g.ellipse(0, -39, 7, 12, 0, 0, 7); g.fill();
  g.fillStyle = cloth; g.beginPath(); g.moveTo(-9, -30); g.lineTo(9, -30); g.lineTo(13, -18); g.lineTo(-13, -18); g.fill();
  g.fillStyle = '#ecc05a'; g.fillRect(-8, -32, 16, 4); g.fillRect(-8, -49, 16, 3);
  g.fillStyle = skin; g.beginPath(); g.arc(1, -56, 6, 0, 7); g.fill();
  g.fillStyle = '#ecc05a'; g.beginPath(); g.moveTo(-7, -59); g.lineTo(0, -80); g.lineTo(8, -59); g.fill();
  if (weapon === 'bow') { g.strokeStyle = '#ecc05a'; g.lineWidth = 2; g.beginPath(); g.arc(18, -50, 20, -1.2, 1.2); g.stroke(); }
  else if (weapon) limb([[24, -52], [30, -78]], 2.5, '#ddd');
  g.restore();
}

export function muralPanel(seed, w = 1024, h = 512) {
  const r = rng(seed * 977 + 5), [c, g] = canvas(w, h);
  const sky = g.createLinearGradient(0, 0, 0, h);
  const tones = [['#1f3a4a', '#c79a5a'], ['#3b2a26', '#c46f3c'], ['#23483f', '#d6b56e'], ['#2c3357', '#d2a273']][seed % 4];
  sky.addColorStop(0, tones[0]); sky.addColorStop(0.6, tones[1]); sky.addColorStop(1, '#8b6a3c');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) { // scrolling clouds
    const x = r() * w, y = r() * h * 0.28, s = 14 + r() * 22;
    g.strokeStyle = 'rgba(250,228,180,.55)'; g.lineWidth = 3;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + k * s * 0.9, y, s * (0.8 - k * 0.15), Math.PI, 0); g.stroke(); }
  }
  for (let l = 0; l < 3; l++) { // layered hills
    const y0 = h * (0.42 + l * 0.13);
    g.fillStyle = ['#4f6b5b', '#5f6f3f', '#7b6335'][l];
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 - Math.abs(Math.sin(x * 0.011 * (l + 1) + seed + l)) * 52 - r() * 6);
    g.lineTo(w, h); g.fill();
  }
  paintPalace(g, w * (0.12 + r() * 0.36), h * (0.6 + r() * 0.08), 1 + r() * 0.5, r);
  if (seed % 3) paintPalace(g, w * (0.62 + r() * 0.28), h * 0.62, 0.7 + r() * 0.5, r);
  for (let i = 0; i < 12; i++) { // trees
    const x = r() * w, y = h * (0.55 + r() * 0.2), s = 12 + r() * 14;
    g.strokeStyle = '#3c2717'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y - s * 2); g.stroke();
    for (let k = 0; k < 16; k++) {
      g.fillStyle = `hsl(${95 + r() * 40},35%,${18 + r() * 20}%)`;
      g.beginPath(); g.arc(x + (r() - 0.5) * s * 2.4, y - s * 2 - r() * s, s * 0.34, 0, 7); g.fill();
    }
  }
  if (seed % 4 === 1) { // river with stylised waves
    g.fillStyle = '#28566b'; g.fillRect(0, h * 0.84, w, h * 0.16);
    g.strokeStyle = '#a9c9c4'; g.lineWidth = 2;
    for (let i = 0; i < 90; i++) { const x = r() * w, y = h * 0.86 + r() * h * 0.13; g.beginPath(); g.arc(x, y, 9, Math.PI, 0); g.stroke(); }
  }
  const skins = ['#2f8f5b', '#f0ead8', '#c79a62', '#3a5fa0', '#a63d32', '#d8b27a'], cloths = ['#a12e25', '#245f8c', '#6e3b84', '#c6803a', '#1f6d55'];
  for (let i = 0; i < 26; i++) { // two armies meeting
    const left = i % 2 === 0, row = Math.floor(i / 9);
    const x = left ? w * (0.05 + r() * 0.42) : w * (0.54 + r() * 0.42);
    paintFigure(g, x, h * (0.72 + row * 0.09) + r() * 12, 0.8 + row * 0.16, skins[Math.floor(r() * skins.length)], cloths[Math.floor(r() * cloths.length)], left ? 1 : -1, ['bow', 'sword', null][i % 3]);
  }
  paintFigure(g, w * 0.4, h * 0.86, 1.9, '#2f8f5b', '#a12e25', 1, 'bow');
  paintFigure(g, w * 0.62, h * 0.87, 2.1, seed % 2 ? '#3a5fa0' : '#f0ead8', '#6e3b84', -1, 'sword');
  g.strokeStyle = '#d5a03c'; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
  g.strokeStyle = '#6d1f18'; g.lineWidth = 4; g.strokeRect(12, 12, w - 24, h - 24);
  speckle(g, w, h, r, 7000, 0.08);
  return toTexture(c, { repeat: false });
}

export function windows() {
  const S = 128, [c, g] = canvas(S), r = rng(31);
  g.fillStyle = '#c3c7ca'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(208,14%,${52 + r() * 16}%)`; g.fillRect(x * 16 + 3, y * 8 + 2, 10, 4); }
  return { map: toTexture(c) };
}
